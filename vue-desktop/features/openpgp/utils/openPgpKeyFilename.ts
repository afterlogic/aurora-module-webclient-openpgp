import { t } from '@/commons/i18n/i18n'

function sanitizeKeyUserForFilename(user: string): string {
  return user.replace(/</g, '').replace(/>/g, '')
}

export function getOpenPgpKeyDownloadFilename(user: string, isPrivate: boolean): string {
  const sanitizedUser = sanitizeKeyUserForFilename(user)
  const langKey = isPrivate
    ? 'OPENPGPWEBCLIENT/TEXT_PRIVATE_KEY_FILENAME'
    : 'OPENPGPWEBCLIENT/TEXT_PUBLIC_KEY_FILENAME'

  return `${t(langKey, { USER: sanitizedUser })}.asc`
}

export function getAllPublicKeysDownloadFilename(): string {
  return `${t('OPENPGPWEBCLIENT/TEXT_ALL_PUBLIC_KEYS_FILENAME')}.asc`
}
