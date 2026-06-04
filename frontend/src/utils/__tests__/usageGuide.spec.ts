import { describe, expect, it } from 'vitest'
import {
  buildUsageGuideSeenKey,
  getUsageGuideDefaultKeyName,
  hasSeenUsageGuide,
  markUsageGuideSeen
} from '@/utils/usageGuide'

describe('usageGuide utils', () => {
  it('persists seen state per user and version', () => {
    localStorage.clear()

    expect(buildUsageGuideSeenKey(42)).toBe('usage_guide_seen_42_v1')
    expect(hasSeenUsageGuide(42)).toBe(false)

    markUsageGuideSeen(42)

    expect(hasSeenUsageGuide(42)).toBe(true)
    expect(hasSeenUsageGuide(43)).toBe(false)
  })

  it('returns product-specific default key names', () => {
    expect(getUsageGuideDefaultKeyName('cherry')).toBe('Cherry Studio')
    expect(getUsageGuideDefaultKeyName('ccswitch')).toBe('CC Switch')
  })
})
