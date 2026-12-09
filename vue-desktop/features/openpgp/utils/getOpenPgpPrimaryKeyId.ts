import type { OpenPgpKeyInfo } from '../types/openPgp'

interface NativeOpenPgpKeyWithIds {
  primaryKey?: { getKeyId?: () => { toHex: () => string } }
  getKeyIds?: () => Array<{ toHex: () => string }>
}

export function getOpenPgpPrimaryKeyId(key: OpenPgpKeyInfo): string {
  const nativeKey = key.pgpKey as NativeOpenPgpKeyWithIds
  const primaryKeyId = nativeKey.primaryKey?.getKeyId?.()

  if (primaryKeyId) {
    return primaryKeyId.toHex().toLowerCase()
  }

  const keyIds = nativeKey.getKeyIds?.() ?? []

  return keyIds[0]?.toHex().toLowerCase() ?? ''
}

export function openPgpKeysHaveSameId(first: OpenPgpKeyInfo, second: OpenPgpKeyInfo): boolean {
  const firstId = getOpenPgpPrimaryKeyId(first)
  const secondId = getOpenPgpPrimaryKeyId(second)

  return firstId !== '' && firstId === secondId
}
