import { describe, expect, it } from 'vitest'
import { buildImportProviderName } from '@/utils/importProviderName'

describe('importProviderName utils', () => {
  it('combines the site name and key name for client imports', () => {
    expect(buildImportProviderName('VeryGoodAI', 'Cherry Studio')).toBe(
      'VeryGoodAI_Cherry Studio'
    )
  })

  it('falls back to the site name when the key name is empty', () => {
    expect(buildImportProviderName('VeryGoodAI', '   ')).toBe('VeryGoodAI')
  })

  it('falls back to sub2api when the site name is empty', () => {
    expect(buildImportProviderName('', 'Main Key')).toBe('sub2api_Main Key')
  })
})
