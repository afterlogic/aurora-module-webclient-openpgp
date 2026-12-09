import type { OpenPgpKeyInfo } from '../types/openPgp'

interface NativeOpenPgpKeyWithIds {
  getKeyIds?: () => Array<{ toHex: () => string }>
}

export function findOpenPgpKeyById(
  keys: OpenPgpKeyInfo[],
  keyIdHex: string,
  isPublic: boolean,
): OpenPgpKeyInfo | null {
  const normalizedId = keyIdHex.toLowerCase()

  for (const key of keys) {
    if (key.isPublic() !== isPublic) {
      continue
    }

    const nativeKey = key.pgpKey as NativeOpenPgpKeyWithIds
    const keyIds = nativeKey.getKeyIds?.() ?? []

    if (keyIds.some((keyId) => keyId.toHex().toLowerCase() === normalizedId)) {
      return key
    }
  }

  return null
}
