import { getEmailParts, isCorrectEmail } from '@/commons/utils/addressUtils'
import { useSettingsStore } from '@/commons/store'
import { getUserPublicId } from '@/commons/utils/user'
import { openPgpStorage } from '@/commons/utils/storages/storages'
import { parseMailAccounts } from '@/features/mail/utils/parseMailAccounts'
import type { OpenPgpKeyInfo } from '@/features/openpgp/types/openPgp'

import { fetchPublicKeysFromContacts } from '../queries/getPublicKeysFromContacts.query'
import { formatOpenPgpKeyAddInfo } from './formatOpenPgpKeyAddInfo'
import { findOpenPgpKeysByEmails } from './findOpenPgpKeysByEmails'
import { splitArmoredKeys } from './splitArmoredKeys'

export interface ImportKeyListItem {
  id: string
  armor: string
  email: string
  addInfo: string
  isExternal: boolean
}

export interface SettingsImportKeyListItem extends ImportKeyListItem {
  needToImport: boolean
}

export interface SettingsImportKeyArmorResult {
  keysOwn: SettingsImportKeyListItem[]
  keysPublicExternal: SettingsImportKeyListItem[]
  keysPrivateExternal: ImportKeyListItem[]
  keysAlreadyThere: ImportKeyListItem[]
  keysBroken: ImportKeyListItem[]
}

export interface ContactImportKeyArmorResult {
  keysForContact: ImportKeyListItem[]
  keysNotForContact: ImportKeyListItem[]
  keysBroken: ImportKeyListItem[]
}

function createImportKeyListItem(
  key: OpenPgpKeyInfo,
  isExternal = false,
): ImportKeyListItem {
  return {
    id: `${key.user}_${key.isPublic() ? 'public' : 'private'}`,
    armor: key.armor(),
    email: key.user,
    addInfo: formatOpenPgpKeyAddInfo(key),
    isExternal,
  }
}

export function isOpenPgpOwnEmail(email: string): boolean {
  const normalizedEmail = email.toLowerCase()

  if (normalizedEmail === getUserPublicId().toLowerCase()) {
    return true
  }

  const settingsStore = useSettingsStore()
  const accounts = parseMailAccounts(settingsStore.get('Mail.Accounts'))

  return accounts.some((account) => {
    const parts = getEmailParts(account.Email)

    return parts.email.toLowerCase() === normalizedEmail
  })
}

export async function parseArmoredKeys(armorText: string): Promise<OpenPgpKeyInfo[]> {
  const splitKeys = splitArmoredKeys(armorText)
  const keys: OpenPgpKeyInfo[] = []

  for (const splitKey of splitKeys) {
    const key = await openPgpStorage.readArmoredKey(splitKey.armor)

    if (key) {
      keys.push(key)
    }
  }

  return keys
}

export async function parseContactImportKeyArmor(
  armorText: string,
  contactEmail: string,
): Promise<ContactImportKeyArmorResult> {
  const keys = await parseArmoredKeys(armorText)
  const keysForContact: ImportKeyListItem[] = []
  const keysNotForContact: ImportKeyListItem[] = []
  const keysBroken: ImportKeyListItem[] = []

  for (const key of keys) {
    const hasNoEmail = !isCorrectEmail(key.email)
    const item = createImportKeyListItem(key)

    if (hasNoEmail) {
      keysBroken.push(item)
      continue
    }

    if (key.isPublic() && (key.email === contactEmail || contactEmail === '')) {
      keysForContact.push(item)
      continue
    }

    keysNotForContact.push(item)
  }

  return {
    keysForContact,
    keysNotForContact,
    keysBroken,
  }
}

export async function parseSettingsImportKeyArmor(
  armorText: string,
): Promise<SettingsImportKeyArmorResult> {
  const keys = await parseArmoredKeys(armorText)
  const localKeys = await openPgpStorage.getLocalKeys()
  let contactKeys: OpenPgpKeyInfo[] | undefined

  const keysOwn: SettingsImportKeyListItem[] = []
  const keysPublicExternal: SettingsImportKeyListItem[] = []
  const keysPrivateExternal: ImportKeyListItem[] = []
  const keysAlreadyThere: ImportKeyListItem[] = []
  const keysBroken: ImportKeyListItem[] = []

  for (const key of keys) {
    const hasNoEmail = !isCorrectEmail(key.email)
    const isOwnKey = isOpenPgpOwnEmail(key.email)

    if (hasNoEmail) {
      keysBroken.push(createImportKeyListItem(key, !isOwnKey))
      continue
    }

    const isExternalPublic = !isOwnKey && key.isPublic()
    if (isExternalPublic && contactKeys === undefined) {
      const entries = await fetchPublicKeysFromContacts()
      contactKeys = await openPgpStorage.readArmoredKeysFromEntries(entries)
    }

    const storedKeys = isExternalPublic ? (contactKeys ?? []) : localKeys
    if (findOpenPgpKeysByEmails(storedKeys, [key.email], key.isPublic()).length > 0) {
      keysAlreadyThere.push(createImportKeyListItem(key, !isOwnKey))
      continue
    }

    if (isOwnKey) {
      keysOwn.push({
        ...createImportKeyListItem(key, false),
        needToImport: true,
      })
      continue
    }

    if (key.isPublic()) {
      keysPublicExternal.push({
        ...createImportKeyListItem(key, true),
        needToImport: true,
      })
    } else {
      keysPrivateExternal.push(createImportKeyListItem(key, true))
    }
  }

  return {
    keysOwn,
    keysPublicExternal,
    keysPrivateExternal,
    keysAlreadyThere,
    keysBroken,
  }
}
