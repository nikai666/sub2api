package service

import (
	"bytes"
	"context"
	"crypto/sha1"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"encoding/xml"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/url"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	dbent "github.com/Wei-Shaw/sub2api/ent"
	infraerrors "github.com/Wei-Shaw/sub2api/internal/pkg/errors"
)

const (
	wechatMPRewardScenePrefix = "sub2api_reward_"
	wechatMPAccessTokenURL    = "https://api.weixin.qq.com/cgi-bin/token"
	wechatMPQRCodeCreateURL   = "https://api.weixin.qq.com/cgi-bin/qrcode/create"
	wechatMPShowQRCodeURL     = "https://mp.weixin.qq.com/cgi-bin/showqrcode"
	wechatMPUserInfoURL       = "https://api.weixin.qq.com/cgi-bin/user/info"
)

// WeChatMPFollowRewardService handles official-account follow rewards.
type WeChatMPFollowRewardService struct {
	entClient            *dbent.Client
	configService        *PaymentConfigService
	authCacheInvalidator APIKeyAuthCacheInvalidator
	billingCacheService  *BillingCacheService
	httpClient           *http.Client

	tokenMu sync.Mutex
	token   cachedWeChatMPAccessToken
}

type cachedWeChatMPAccessToken struct {
	appID     string
	token     string
	expiresAt time.Time
}

type weChatMPUserInfo struct {
	Subscribe int    `json:"subscribe"`
	OpenID    string `json:"openid"`
	Nickname  string `json:"nickname"`
	UnionID   string `json:"unionid"`
	ErrCode   int    `json:"errcode"`
	ErrMsg    string `json:"errmsg"`
}

// NewWeChatMPFollowRewardService creates a WeChat official-account reward service.
func NewWeChatMPFollowRewardService(entClient *dbent.Client, configService *PaymentConfigService, authCacheInvalidator APIKeyAuthCacheInvalidator, billingCacheService *BillingCacheService) *WeChatMPFollowRewardService {
	return &WeChatMPFollowRewardService{
		entClient:            entClient,
		configService:        configService,
		authCacheInvalidator: authCacheInvalidator,
		billingCacheService:  billingCacheService,
		httpClient:           &http.Client{Timeout: 10 * time.Second},
	}
}

// WeChatMPFollowRewardStatus is returned to the frontend for the current user.
type WeChatMPFollowRewardStatus struct {
	Enabled    bool     `json:"enabled"`
	Amount     float64  `json:"amount"`
	Subscribed bool     `json:"subscribed"`
	Rewarded   bool     `json:"rewarded"`
	OpenID     string   `json:"openid,omitempty"`
	Nickname   string   `json:"nickname,omitempty"`
	RewardedAt *int64   `json:"rewarded_at,omitempty"`
	Missing    []string `json:"missing,omitempty"`
}

// WeChatMPFollowRewardQRCode contains the generated scene QR code.
type WeChatMPFollowRewardQRCode struct {
	QRCodeURL       string `json:"qr_code_url"`
	Scene           string `json:"scene"`
	ExpiresIn       int    `json:"expires_in"`
	ExpiresAt       int64  `json:"expires_at"`
	Ticket           string `json:"ticket,omitempty"`
	FallbackImageURL string `json:"fallback_image_url,omitempty"`
}

// IsWeChatMPFollowRewardReady returns true when WeChat APIs can be called.
func IsWeChatMPFollowRewardReady(cfg *PaymentConfig) bool {
	return cfg != nil &&
		cfg.WeChatMPFollowRewardEnabled &&
		cfg.WeChatMPFollowRewardAmount > 0 &&
		strings.TrimSpace(cfg.WeChatMPAppID) != "" &&
		strings.TrimSpace(cfg.WeChatMPAppSecret) != ""
}

// IsWeChatMPFollowRewardVisible returns true when the recharge page should show the entry.
func IsWeChatMPFollowRewardVisible(cfg *PaymentConfig) bool {
	return cfg != nil &&
		cfg.WeChatMPFollowRewardEnabled &&
		cfg.WeChatMPFollowRewardAmount > 0
}

// MissingWeChatMPFollowRewardConfig lists missing config fields for admin/user diagnostics.
func MissingWeChatMPFollowRewardConfig(cfg *PaymentConfig) []string {
	missing := make([]string, 0, 3)
	if cfg == nil || cfg.WeChatMPFollowRewardAmount <= 0 {
		missing = append(missing, "amount")
	}
	if cfg == nil || strings.TrimSpace(cfg.WeChatMPAppID) == "" {
		missing = append(missing, "app_id")
	}
	if cfg == nil || strings.TrimSpace(cfg.WeChatMPAppSecret) == "" {
		missing = append(missing, "app_secret")
	}
	return missing
}

// GetStatus returns current user's reward status.
func (s *WeChatMPFollowRewardService) GetStatus(ctx context.Context, userID int64) (*WeChatMPFollowRewardStatus, error) {
	cfg, err := s.getConfig(ctx)
	if err != nil {
		return nil, err
	}
	status, err := s.getStoredStatus(ctx, cfg, userID)
	if err != nil {
		return nil, err
	}
	if status.Enabled && !status.Rewarded && status.OpenID != "" && IsWeChatMPFollowRewardReady(cfg) {
		if remote, remoteErr := s.fetchUserInfo(ctx, cfg, status.OpenID); remoteErr == nil && remote.Subscribe == 1 && !status.Subscribed {
			// Existing followers are marked as subscribed without reward. The reward
			// is only granted by ClaimFollowReward after a user starts the flow.
			if err := s.bindAndMaybeReward(ctx, cfg, userID, status.OpenID, remote.UnionID, remote.Nickname, false); err != nil {
				return nil, err
			}
			status.Subscribed = true
			if remote.Nickname != "" {
				status.Nickname = remote.Nickname
			}
		}
	}
	return status, nil
}

func (s *WeChatMPFollowRewardService) getStoredStatus(ctx context.Context, cfg *PaymentConfig, userID int64) (*WeChatMPFollowRewardStatus, error) {
	status := &WeChatMPFollowRewardStatus{
		Enabled: IsWeChatMPFollowRewardVisible(cfg),
		Amount:  cfg.WeChatMPFollowRewardAmount,
		Missing: MissingWeChatMPFollowRewardConfig(cfg),
	}
	if s.entClient == nil || userID <= 0 {
		return status, nil
	}

	rows, err := s.entClient.QueryContext(ctx, `
SELECT wechat_mp_openid,
       wechat_mp_nickname,
       wechat_mp_subscribed_at IS NOT NULL,
       wechat_mp_rewarded_at IS NOT NULL,
       wechat_mp_rewarded_at
FROM users
WHERE id = $1 AND deleted_at IS NULL
LIMIT 1`, userID)
	if err != nil {
		return nil, fmt.Errorf("get wechat mp reward status: %w", err)
	}
	defer func() { _ = rows.Close() }()
	if !rows.Next() {
		return nil, ErrUserNotFound
	}

	var openID, nickname sql.NullString
	var rewardedAt sql.NullTime
	if err := rows.Scan(&openID, &nickname, &status.Subscribed, &status.Rewarded, &rewardedAt); err != nil {
		return nil, fmt.Errorf("scan wechat mp reward status: %w", err)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("read wechat mp reward status: %w", err)
	}
	if openID.Valid {
		status.OpenID = openID.String
	}
	if nickname.Valid {
		status.Nickname = nickname.String
	}
	if rewardedAt.Valid {
		unix := rewardedAt.Time.Unix()
		status.RewardedAt = &unix
	}
	if status.OpenID == "" {
		if openID, err := s.findBoundWeChatOpenID(ctx, userID, cfg.WeChatMPAppID); err != nil {
			return nil, err
		} else {
			status.OpenID = openID
		}
	}
	return status, nil
}

// CreateQRCode generates a temporary QR code tied to the current user.
func (s *WeChatMPFollowRewardService) CreateQRCode(ctx context.Context, userID int64) (*WeChatMPFollowRewardQRCode, error) {
	cfg, err := s.getConfig(ctx)
	if err != nil {
		return nil, err
	}
	if !IsWeChatMPFollowRewardReady(cfg) {
		return nil, infraerrors.BadRequest("WECHAT_MP_FOLLOW_REWARD_NOT_CONFIGURED", "wechat official account follow reward is not fully configured")
	}
	status, err := s.getStoredStatus(ctx, cfg, userID)
	if err != nil {
		return nil, err
	}
	if status.Rewarded {
		return nil, infraerrors.BadRequest("WECHAT_MP_FOLLOW_REWARD_ALREADY_CLAIMED", "wechat follow reward has already been claimed")
	}
	if status.Subscribed {
		return nil, infraerrors.BadRequest("WECHAT_MP_FOLLOW_REWARD_ALREADY_FOLLOWED", "wechat official account has already been followed")
	}
	if strings.TrimSpace(status.OpenID) == "" {
		return nil, infraerrors.BadRequest("WECHAT_MP_OPENID_NOT_BOUND", "please sign in or bind with WeChat official account before claiming this reward")
	}

	accessToken, err := s.getAccessToken(ctx, cfg)
	if err != nil {
		return nil, err
	}
	scene := wechatMPRewardScenePrefix + strconv.FormatInt(userID, 10)
	reqBody := map[string]any{
		"expire_seconds": 604800,
		"action_name":    "QR_STR_SCENE",
		"action_info": map[string]any{
			"scene": map[string]string{"scene_str": scene},
		},
	}
	raw, err := s.postJSON(ctx, wechatMPQRCodeCreateURL+"?access_token="+url.QueryEscape(accessToken), reqBody)
	if err != nil {
		return nil, fmt.Errorf("create wechat mp qrcode: %w", err)
	}
	var resp struct {
		Ticket        string `json:"ticket"`
		ExpireSeconds int    `json:"expire_seconds"`
		URL           string `json:"url"`
		ErrCode       int    `json:"errcode"`
		ErrMsg        string `json:"errmsg"`
	}
	if err := json.Unmarshal(raw, &resp); err != nil {
		return nil, fmt.Errorf("parse wechat mp qrcode response: %w", err)
	}
	if resp.ErrCode != 0 {
		return nil, infraerrors.ServiceUnavailable("WECHAT_MP_QRCODE_CREATE_FAILED", fmt.Sprintf("wechat qrcode create failed: %s", resp.ErrMsg))
	}
	if resp.Ticket == "" {
		return nil, infraerrors.ServiceUnavailable("WECHAT_MP_QRCODE_CREATE_FAILED", "wechat qrcode create returned empty ticket")
	}
	expiresIn := resp.ExpireSeconds
	if expiresIn <= 0 {
		expiresIn = 604800
	}
	qrURL := wechatMPShowQRCodeURL + "?ticket=" + url.QueryEscape(resp.Ticket)
	return &WeChatMPFollowRewardQRCode{
		QRCodeURL: qrURL,
		Scene:     scene,
		ExpiresIn: expiresIn,
		ExpiresAt: time.Now().Add(time.Duration(expiresIn) * time.Second).Unix(),
		Ticket:    resp.Ticket,
	}, nil
}

// ClaimFollowReward checks the bound WeChat openid and grants the reward after a new follow.
func (s *WeChatMPFollowRewardService) ClaimFollowReward(ctx context.Context, userID int64) (*WeChatMPFollowRewardStatus, error) {
	cfg, err := s.getConfig(ctx)
	if err != nil {
		return nil, err
	}
	if !IsWeChatMPFollowRewardReady(cfg) {
		return nil, infraerrors.BadRequest("WECHAT_MP_FOLLOW_REWARD_NOT_CONFIGURED", "wechat official account follow reward is not fully configured")
	}
	status, err := s.getStoredStatus(ctx, cfg, userID)
	if err != nil {
		return nil, err
	}
	if status.Rewarded || status.Subscribed {
		return status, nil
	}
	openID := strings.TrimSpace(status.OpenID)
	if openID == "" {
		return nil, infraerrors.BadRequest("WECHAT_MP_OPENID_NOT_BOUND", "please sign in or bind with WeChat official account before claiming this reward")
	}
	userInfo, err := s.fetchUserInfo(ctx, cfg, openID)
	if err != nil {
		return nil, err
	}
	if userInfo.Subscribe != 1 {
		return status, nil
	}
	if err := s.bindAndMaybeReward(ctx, cfg, userID, openID, userInfo.UnionID, userInfo.Nickname, true); err != nil {
		return nil, err
	}
	return s.getStoredStatus(ctx, cfg, userID)
}

func (s *WeChatMPFollowRewardService) findBoundWeChatOpenID(ctx context.Context, userID int64, appID string) (string, error) {
	if s.entClient == nil || userID <= 0 {
		return "", nil
	}
	appID = strings.TrimSpace(appID)
	rows, err := s.entClient.QueryContext(ctx, `
SELECT channel.channel_subject
FROM auth_identity_channels AS channel
JOIN auth_identities AS identity ON identity.id = channel.identity_id
WHERE identity.user_id = $1
  AND identity.provider_type = 'wechat'
  AND identity.provider_key IN ('wechat-main', 'wechat')
  AND channel.provider_type = 'wechat'
  AND channel.provider_key IN ('wechat-main', 'wechat')
  AND channel.channel = 'oa'
  AND ($2 = '' OR channel.channel_app_id = $2)
ORDER BY CASE WHEN channel.channel_app_id = $2 THEN 0 ELSE 1 END, channel.updated_at DESC
LIMIT 1`, userID, appID)
	if err != nil {
		return "", fmt.Errorf("find bound wechat openid: %w", err)
	}
	defer func() { _ = rows.Close() }()
	if !rows.Next() {
		return "", rows.Err()
	}
	var openID string
	if err := rows.Scan(&openID); err != nil {
		return "", fmt.Errorf("scan bound wechat openid: %w", err)
	}
	return strings.TrimSpace(openID), rows.Err()
}

// VerifyCallback validates the GET callback handshake from WeChat.
func (s *WeChatMPFollowRewardService) VerifyCallback(ctx context.Context, signature, timestamp, nonce, echostr string) (string, error) {
	cfg, err := s.getConfig(ctx)
	if err != nil {
		return "", err
	}
	if strings.TrimSpace(cfg.WeChatMPToken) == "" {
		return "", infraerrors.BadRequest("WECHAT_MP_TOKEN_NOT_CONFIGURED", "wechat mp token is not configured")
	}
	if !verifyWeChatMPSignature(cfg.WeChatMPToken, signature, timestamp, nonce) {
		return "", infraerrors.Forbidden("WECHAT_MP_SIGNATURE_INVALID", "wechat mp signature is invalid")
	}
	return echostr, nil
}

// HandleCallback handles subscribe/scan events from WeChat.
func (s *WeChatMPFollowRewardService) HandleCallback(ctx context.Context, signature, timestamp, nonce string, body []byte) error {
	cfg, err := s.getConfig(ctx)
	if err != nil {
		return err
	}
	if strings.TrimSpace(cfg.WeChatMPToken) == "" {
		return infraerrors.BadRequest("WECHAT_MP_TOKEN_NOT_CONFIGURED", "wechat mp token is not configured")
	}
	if !verifyWeChatMPSignature(cfg.WeChatMPToken, signature, timestamp, nonce) {
		return infraerrors.Forbidden("WECHAT_MP_SIGNATURE_INVALID", "wechat mp signature is invalid")
	}

	var event weChatMPEventMessage
	if err := xml.Unmarshal(body, &event); err != nil {
		return infraerrors.BadRequest("WECHAT_MP_CALLBACK_INVALID", "wechat mp callback xml is invalid")
	}
	if strings.ToLower(event.MsgType) != "event" {
		return nil
	}
	eventName := strings.ToLower(event.Event)
	if eventName != "subscribe" && eventName != "scan" {
		return nil
	}
	userID := parseWeChatMPRewardUserID(event.EventKey)
	if userID <= 0 {
		return nil
	}
	if !IsWeChatMPFollowRewardReady(cfg) {
		slog.Warn("wechat mp follow reward callback ignored because config is incomplete", "user_id", userID)
		return nil
	}

	nickname, unionID := s.fetchUserInfoBestEffort(ctx, cfg, event.FromUserName)
	if err := s.bindAndMaybeReward(ctx, cfg, userID, event.FromUserName, unionID, nickname, eventName == "subscribe"); err != nil {
		return err
	}
	return nil
}

type weChatMPEventMessage struct {
	ToUserName   string `xml:"ToUserName"`
	FromUserName string `xml:"FromUserName"`
	CreateTime   int64  `xml:"CreateTime"`
	MsgType      string `xml:"MsgType"`
	Event        string `xml:"Event"`
	EventKey     string `xml:"EventKey"`
	Ticket       string `xml:"Ticket"`
}

func (s *WeChatMPFollowRewardService) bindAndMaybeReward(ctx context.Context, cfg *PaymentConfig, userID int64, openID, unionID, nickname string, shouldReward bool) error {
	openID = strings.TrimSpace(openID)
	if openID == "" {
		return nil
	}
	tx, err := s.entClient.Tx(ctx)
	if err != nil {
		return fmt.Errorf("begin wechat mp reward transaction: %w", err)
	}
	defer func() { _ = tx.Rollback() }()
	txCtx := dbent.NewTxContext(ctx, tx)
	client := tx.Client()

	existingUserID, existingSubscribed, existingRewarded, err := s.findUserByOpenID(txCtx, client, openID)
	if err != nil {
		return err
	}
	if existingUserID > 0 && existingUserID != userID {
		slog.Warn("wechat mp openid already bound to another user", "openid", maskOpenID(openID), "bound_user_id", existingUserID, "scene_user_id", userID)
		return nil
	}
	if existingRewarded {
		return nil
	}

	if err := s.bindOpenID(txCtx, client, userID, openID, unionID, nickname); err != nil {
		return err
	}
	rewarded := false
	if shouldReward && !existingSubscribed {
		rewarded, err = s.applyReward(txCtx, client, userID, cfg.WeChatMPFollowRewardAmount, openID, nickname)
		if err != nil {
			return err
		}
	}
	if err := tx.Commit(); err != nil {
		return fmt.Errorf("commit wechat mp reward transaction: %w", err)
	}
	if rewarded {
		s.invalidateRewardCaches(ctx, userID)
	}
	return nil
}

func (s *WeChatMPFollowRewardService) findUserByOpenID(ctx context.Context, client *dbent.Client, openID string) (int64, bool, bool, error) {
	rows, err := client.QueryContext(ctx, `
SELECT id, wechat_mp_subscribed_at IS NOT NULL, wechat_mp_rewarded_at IS NOT NULL
FROM users
WHERE wechat_mp_openid = $1 AND deleted_at IS NULL
LIMIT 1`, openID)
	if err != nil {
		return 0, false, false, fmt.Errorf("find wechat mp openid: %w", err)
	}
	defer func() { _ = rows.Close() }()
	if !rows.Next() {
		return 0, false, false, rows.Err()
	}
	var userID int64
	var subscribed bool
	var rewarded bool
	if err := rows.Scan(&userID, &subscribed, &rewarded); err != nil {
		return 0, false, false, fmt.Errorf("scan wechat mp openid user: %w", err)
	}
	return userID, subscribed, rewarded, rows.Err()
}

func (s *WeChatMPFollowRewardService) bindOpenID(ctx context.Context, client *dbent.Client, userID int64, openID, unionID, nickname string) error {
	res, err := client.ExecContext(ctx, `
UPDATE users
SET wechat_mp_openid = $1,
    wechat_mp_unionid = NULLIF($2, ''),
    wechat_mp_nickname = NULLIF($3, ''),
    wechat_mp_subscribed_at = COALESCE(wechat_mp_subscribed_at, NOW()),
    updated_at = NOW()
WHERE id = $4 AND deleted_at IS NULL`, openID, strings.TrimSpace(unionID), strings.TrimSpace(nickname), userID)
	if err != nil {
		return fmt.Errorf("bind wechat mp openid: %w", err)
	}
	affected, _ := res.RowsAffected()
	if affected == 0 {
		return ErrUserNotFound
	}
	return nil
}

func (s *WeChatMPFollowRewardService) applyReward(ctx context.Context, client *dbent.Client, userID int64, amount float64, openID, nickname string) (bool, error) {
	if amount <= 0 {
		return false, nil
	}
	res, err := client.ExecContext(ctx, `
UPDATE users
SET balance = balance + $1,
    total_recharged = total_recharged + $1,
    wechat_mp_rewarded_at = NOW(),
    updated_at = NOW()
WHERE id = $2 AND deleted_at IS NULL AND wechat_mp_rewarded_at IS NULL`, amount, userID)
	if err != nil {
		return false, fmt.Errorf("apply wechat mp reward balance: %w", err)
	}
	affected, _ := res.RowsAffected()
	if affected == 0 {
		return false, nil
	}
	code := "WXMP-" + strconv.FormatInt(userID, 36) + "-" + strconv.FormatInt(time.Now().UnixNano(), 36)
	if len(code) > 32 {
		code = code[:32]
	}
	notes := fmt.Sprintf("WeChat official account follow reward: amount=%.2f, openid=%s", amount, maskOpenID(openID))
	if strings.TrimSpace(nickname) != "" {
		notes += ", nickname=" + strings.TrimSpace(nickname)
	}
	_, err = client.ExecContext(ctx, `
INSERT INTO redeem_codes (code, type, value, status, used_by, used_at, notes, validity_days, created_at)
VALUES ($1, $2, $3, $4, $5, NOW(), $6, 0, NOW())`,
		code, RedeemTypeBalance, amount, StatusUsed, userID, notes)
	if err != nil {
		return false, fmt.Errorf("record wechat mp reward ledger: %w", err)
	}
	return true, nil
}

func (s *WeChatMPFollowRewardService) invalidateRewardCaches(ctx context.Context, userID int64) {
	if s.authCacheInvalidator != nil {
		s.authCacheInvalidator.InvalidateAuthCacheByUserID(ctx, userID)
	}
	if s.billingCacheService != nil {
		go func() {
			cacheCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
			defer cancel()
			if err := s.billingCacheService.InvalidateUserBalance(cacheCtx, userID); err != nil {
				slog.Warn("invalidate wechat mp reward balance cache failed", "user_id", userID, "error", err)
			}
		}()
	}
}

func (s *WeChatMPFollowRewardService) getConfig(ctx context.Context) (*PaymentConfig, error) {
	if s.configService == nil {
		return nil, infraerrors.ServiceUnavailable("PAYMENT_CONFIG_UNAVAILABLE", "payment config service is unavailable")
	}
	cfg, err := s.configService.GetPaymentConfig(ctx)
	if err != nil {
		return nil, fmt.Errorf("get payment config: %w", err)
	}
	return cfg, nil
}

func (s *WeChatMPFollowRewardService) getAccessToken(ctx context.Context, cfg *PaymentConfig) (string, error) {
	appID := strings.TrimSpace(cfg.WeChatMPAppID)
	appSecret := strings.TrimSpace(cfg.WeChatMPAppSecret)
	if appID == "" || appSecret == "" {
		return "", infraerrors.BadRequest("WECHAT_MP_APP_NOT_CONFIGURED", "wechat mp app id or app secret is not configured")
	}

	s.tokenMu.Lock()
	if s.token.appID == appID && s.token.token != "" && time.Now().Before(s.token.expiresAt.Add(-60*time.Second)) {
		token := s.token.token
		s.tokenMu.Unlock()
		return token, nil
	}
	s.tokenMu.Unlock()

	reqURL := wechatMPAccessTokenURL +
		"?grant_type=client_credential&appid=" + url.QueryEscape(appID) +
		"&secret=" + url.QueryEscape(appSecret)
	raw, err := s.get(ctx, reqURL)
	if err != nil {
		return "", fmt.Errorf("get wechat mp access token: %w", err)
	}
	var resp struct {
		AccessToken string `json:"access_token"`
		ExpiresIn   int    `json:"expires_in"`
		ErrCode     int    `json:"errcode"`
		ErrMsg      string `json:"errmsg"`
	}
	if err := json.Unmarshal(raw, &resp); err != nil {
		return "", fmt.Errorf("parse wechat mp access token response: %w", err)
	}
	if resp.ErrCode != 0 {
		return "", infraerrors.ServiceUnavailable("WECHAT_MP_ACCESS_TOKEN_FAILED", fmt.Sprintf("wechat access token failed: %s", resp.ErrMsg))
	}
	if resp.AccessToken == "" {
		return "", infraerrors.ServiceUnavailable("WECHAT_MP_ACCESS_TOKEN_FAILED", "wechat access token response is empty")
	}
	expiresIn := resp.ExpiresIn
	if expiresIn <= 0 {
		expiresIn = 7200
	}
	s.tokenMu.Lock()
	s.token = cachedWeChatMPAccessToken{
		appID:     appID,
		token:     resp.AccessToken,
		expiresAt: time.Now().Add(time.Duration(expiresIn) * time.Second),
	}
	s.tokenMu.Unlock()
	return resp.AccessToken, nil
}

func (s *WeChatMPFollowRewardService) fetchUserInfoBestEffort(ctx context.Context, cfg *PaymentConfig, openID string) (string, string) {
	resp, err := s.fetchUserInfo(ctx, cfg, openID)
	if err != nil {
		slog.Warn("wechat mp userinfo skipped", "error", err)
		return "", ""
	}
	return strings.TrimSpace(resp.Nickname), strings.TrimSpace(resp.UnionID)
}

func (s *WeChatMPFollowRewardService) fetchUserInfo(ctx context.Context, cfg *PaymentConfig, openID string) (*weChatMPUserInfo, error) {
	accessToken, err := s.getAccessToken(ctx, cfg)
	if err != nil {
		return nil, err
	}
	reqURL := wechatMPUserInfoURL +
		"?access_token=" + url.QueryEscape(accessToken) +
		"&openid=" + url.QueryEscape(openID) +
		"&lang=zh_CN"
	raw, err := s.get(ctx, reqURL)
	if err != nil {
		return nil, fmt.Errorf("request wechat mp userinfo: %w", err)
	}
	var resp weChatMPUserInfo
	if err := json.Unmarshal(raw, &resp); err != nil {
		return nil, fmt.Errorf("parse wechat mp userinfo: %w", err)
	}
	if resp.ErrCode != 0 {
		return nil, infraerrors.ServiceUnavailable("WECHAT_MP_USERINFO_FAILED", fmt.Sprintf("wechat userinfo failed: %s", resp.ErrMsg))
	}
	resp.OpenID = strings.TrimSpace(resp.OpenID)
	resp.Nickname = strings.TrimSpace(resp.Nickname)
	resp.UnionID = strings.TrimSpace(resp.UnionID)
	return &resp, nil
}

func (s *WeChatMPFollowRewardService) get(ctx context.Context, reqURL string) ([]byte, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, reqURL, nil)
	if err != nil {
		return nil, err
	}
	return s.do(req)
}

func (s *WeChatMPFollowRewardService) postJSON(ctx context.Context, reqURL string, payload any) ([]byte, error) {
	raw, err := json.Marshal(payload)
	if err != nil {
		return nil, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, reqURL, bytes.NewReader(raw))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	return s.do(req)
}

func (s *WeChatMPFollowRewardService) do(req *http.Request) ([]byte, error) {
	client := s.httpClient
	if client == nil {
		client = http.DefaultClient
	}
	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer func() { _ = resp.Body.Close() }()
	body, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if err != nil {
		return nil, err
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return nil, fmt.Errorf("unexpected status %d: %s", resp.StatusCode, string(body))
	}
	return body, nil
}

func verifyWeChatMPSignature(token, signature, timestamp, nonce string) bool {
	values := []string{token, timestamp, nonce}
	sort.Strings(values)
	sum := sha1.Sum([]byte(strings.Join(values, "")))
	return strings.EqualFold(hex.EncodeToString(sum[:]), strings.TrimSpace(signature))
}

func parseWeChatMPRewardUserID(eventKey string) int64 {
	scene := strings.TrimSpace(eventKey)
	scene = strings.TrimPrefix(scene, "qrscene_")
	if !strings.HasPrefix(scene, wechatMPRewardScenePrefix) {
		return 0
	}
	raw := strings.TrimPrefix(scene, wechatMPRewardScenePrefix)
	userID, err := strconv.ParseInt(raw, 10, 64)
	if err != nil {
		return 0
	}
	return userID
}

func maskOpenID(openID string) string {
	openID = strings.TrimSpace(openID)
	if len(openID) <= 8 {
		return openID
	}
	return openID[:4] + "***" + openID[len(openID)-4:]
}
