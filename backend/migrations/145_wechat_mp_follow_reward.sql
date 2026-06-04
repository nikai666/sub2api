ALTER TABLE users
    ADD COLUMN IF NOT EXISTS wechat_mp_openid VARCHAR(128),
    ADD COLUMN IF NOT EXISTS wechat_mp_unionid VARCHAR(128),
    ADD COLUMN IF NOT EXISTS wechat_mp_nickname VARCHAR(255),
    ADD COLUMN IF NOT EXISTS wechat_mp_subscribed_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS wechat_mp_rewarded_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_wechat_mp_openid
    ON users (wechat_mp_openid)
    WHERE wechat_mp_openid IS NOT NULL AND deleted_at IS NULL;
