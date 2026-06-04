import { describe, expect, it } from 'vitest'
import {
  buildCherryStudioImportDeeplink,
  normalizeCherryStudioBaseUrl
} from '@/utils/cherryStudioImport'

function decodeUtf8Base64(value: string): string {
  const binary = atob(value)
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

describe('cherryStudioImport utils', () => {
  it('generates a Cherry Studio provider import deeplink with UTF-8 safe payload', () => {
    const deeplink = buildCherryStudioImportDeeplink({
      baseUrl: 'https://api.example.com/v1',
      providerName: '很好 AI',
      providerId: 'sub2api',
      apiKey: 'sk-test'
    })

    expect(deeplink.startsWith('cherrystudio://providers/api-keys?')).toBe(true)

    const params = new URLSearchParams(deeplink.split('?')[1])
    expect(params.get('v')).toBe('1')

    const payload = JSON.parse(decodeUtf8Base64(params.get('data') || ''))
    expect(payload).toEqual({
      id: 'sub2api',
      name: '很好 AI',
      type: 'new-api',
      baseUrl: 'https://api.example.com',
      apiKey: 'sk-test'
    })
  })

  it('removes a trailing /v1 from the API base URL only at the end', () => {
    expect(normalizeCherryStudioBaseUrl('https://api.example.com/v1')).toBe(
      'https://api.example.com'
    )
    expect(normalizeCherryStudioBaseUrl('https://api.example.com/v1/')).toBe(
      'https://api.example.com'
    )
    expect(normalizeCherryStudioBaseUrl('https://api.example.com/v1beta')).toBe(
      'https://api.example.com/v1beta'
    )
  })
})
