import { useModal } from '@/commons/composables/useModal'
import { useSettingsStore } from '@/commons/store'
import { openPgpStorage } from '@/commons/utils/storages/storages'
import { parseMailAccounts } from '@/commons/utils/parseMailAccounts'
import type { MailReplySource } from '@/commons/types/fileViewItem'

import SendKeyModal from '../components/modals/SendKeyModal.vue'
import { findOpenPgpKeysByEmails } from '../utils/findOpenPgpKeysByEmails'

export async function openSendKeyModalAfterImport(
  replyToMessage: MailReplySource,
): Promise<void> {
  const settingsStore = useSettingsStore()
  const accounts = parseMailAccounts(settingsStore.get('Mail.Accounts'))
  const account =
    accounts.find((entry) => entry.AccountID === replyToMessage.accountId) ?? accounts[0]
  const accountEmail = account?.Email ?? ''

  if (accountEmail === '') {
    return
  }

  const localKeys = await openPgpStorage.getLocalKeys()
  const publicKeys = findOpenPgpKeysByEmails(localKeys, [accountEmail], true)
  const ownPublicKey = publicKeys[0]

  if (!ownPublicKey) {
    return
  }

  const modal = useModal()

  try {
    await modal.openModal(SendKeyModal, {
      replyToMessage,
      publicKeyArmor: ownPublicKey.armor(),
      publicKeyUser: ownPublicKey.user,
    })
  } catch {
    // dismissed
  }
}
