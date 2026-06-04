export interface CherryStudioImportDeeplinkInput {
  baseUrl: string
  providerName: string
  providerId: string
  apiKey: string
}

export interface CherryStudioImportPayload {
  id: string
  name: string
  type: 'new-api'
  baseUrl: string
  apiKey: string
}

export function normalizeCherryStudioBaseUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '')
  return trimmed.replace(/\/v1$/i, '')
}

function encodeUtf8Base64(value: string): string {
  if (typeof TextEncoder !== 'undefined') {
    const bytes = new TextEncoder().encode(value)
    let binary = ''
    bytes.forEach((byte) => {
      binary += String.fromCharCode(byte)
    })
    return btoa(binary)
  }

  return btoa(unescape(encodeURIComponent(value)))
}

export function buildCherryStudioImportPayload(
  input: CherryStudioImportDeeplinkInput
): CherryStudioImportPayload {
  return {
    id: input.providerId,
    name: input.providerName,
    type: 'new-api',
    baseUrl: normalizeCherryStudioBaseUrl(input.baseUrl),
    apiKey: input.apiKey
  }
}

export function buildCherryStudioImportDeeplink(input: CherryStudioImportDeeplinkInput): string {
  const payload = buildCherryStudioImportPayload(input)
  const data = encodeUtf8Base64(JSON.stringify(payload))
  const params = new URLSearchParams({ v: '1', data })

  return `cherrystudio://providers/api-keys?${params.toString()}`
}
