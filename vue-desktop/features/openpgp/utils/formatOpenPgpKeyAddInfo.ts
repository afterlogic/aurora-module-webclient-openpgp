import { t } from '@/commons/i18n/i18n'
import type { OpenPgpKeyInfo } from '@/features/openpgp/types/openPgp'
import { openPgpStorage } from '@/commons/utils/storages/storages'

interface NativeOpenPgpKeyWithMeta {
  getAlgorithmInfo?: () => { bits?: number; curve?: string }
}

function isEllipticCurveKey(nativeKey: NativeOpenPgpKeyWithMeta): boolean {
  const curve = nativeKey.getAlgorithmInfo?.().curve

  return typeof curve === 'string' && curve !== ''
}

export function formatOpenPgpKeyAddInfo(key: OpenPgpKeyInfo): string {
  const nativeKey = openPgpStorage.getNativeKey(key) as NativeOpenPgpKeyWithMeta
  const isPublic = key.isPublic()

  if (isEllipticCurveKey(nativeKey)) {
    const curve = nativeKey.getAlgorithmInfo?.().curve ?? ''

    return isPublic
      ? t('OPENPGPWEBCLIENT/INFO_PUBLIC_KEY_ECC_LENGTH', { CURVE: curve })
      : t('OPENPGPWEBCLIENT/INFO_PRIVATE_KEY_ECC_LENGTH', { CURVE: curve })
  }

  const bits = nativeKey.getAlgorithmInfo?.().bits ?? 0

  return isPublic
    ? t('OPENPGPWEBCLIENT/INFO_PUBLIC_KEY_LENGTH', { LENGTH: String(bits) })
    : t('OPENPGPWEBCLIENT/INFO_PRIVATE_KEY_LENGTH', { LENGTH: String(bits) })
}
