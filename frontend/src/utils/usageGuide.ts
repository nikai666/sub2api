export type UsageGuideMode = 'cherry' | 'ccswitch'

export const USAGE_GUIDE_VERSION = 'v1'

export function buildUsageGuideSeenKey(userId: number | string): string {
  return `usage_guide_seen_${userId}_${USAGE_GUIDE_VERSION}`
}

export function hasSeenUsageGuide(userId: number | string, storage: Storage = localStorage): boolean {
  return storage.getItem(buildUsageGuideSeenKey(userId)) === '1'
}

export function markUsageGuideSeen(userId: number | string, storage: Storage = localStorage): void {
  storage.setItem(buildUsageGuideSeenKey(userId), '1')
}

export function getUsageGuideDefaultKeyName(mode: UsageGuideMode): string {
  return mode === 'cherry' ? 'Cherry Studio' : 'CC Switch'
}
