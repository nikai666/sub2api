export function buildImportProviderName(
  siteName: string | null | undefined,
  keyName: string | null | undefined
): string {
  const normalizedSiteName = (siteName || 'sub2api').trim() || 'sub2api'
  const normalizedKeyName = (keyName || '').trim()

  return normalizedKeyName
    ? `${normalizedSiteName}_${normalizedKeyName}`
    : normalizedSiteName
}
