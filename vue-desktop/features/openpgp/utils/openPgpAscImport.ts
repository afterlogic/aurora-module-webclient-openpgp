import { useModal } from '@/commons/composables/useModal'
import type { FileViewItem } from '@/commons/types/fileViewItem'
import type { MailMessageFull } from '@/features/mail/utils/mailMessageFull'

import OpenPgpSettingsImportKeyModal from '../components/modals/OpenPgpSettingsImportKeyModal.vue'
import { openSendKeyModalAfterImport } from '../composables/useOpenPgpSendKeyAfterImport'
import { isPgpSupported } from '../utils/isPgpSupported'

export function canImportOpenPgpAscFile(
  file: Pick<FileViewItem, 'extension' | 'content'>,
): boolean {
  return (
    isPgpSupported() &&
    file.extension.toLowerCase() === 'asc' &&
    typeof file.content === 'string' &&
    file.content.trim() !== ''
  )
}

export async function openOpenPgpAscImportModal(options: {
  armor: string
  replyToMessage?: MailMessageFull
}): Promise<void> {
  const modal = useModal()

  try {
    await modal.openModal(
      OpenPgpSettingsImportKeyModal,
      {
        armor: options.armor,
        onImported: options.replyToMessage
          ? async () => {
              await openSendKeyModalAfterImport(options.replyToMessage!)
            }
          : undefined,
        replyToMessage: options.replyToMessage,
      },
      {
        rootClass: 'popup openpgp_popup import_key_popup',
        closeOnBackdropClick: true,
        closeOnEscape: true,
      },
    )
  } catch {
    // dismissed
  }
}

export async function executeOpenPgpAscFileImport(file: FileViewItem): Promise<void> {
  if (!canImportOpenPgpAscFile(file)) {
    return
  }

  await openOpenPgpAscImportModal({
    armor: file.content ?? '',
    replyToMessage: file.replyToMessage,
  })
}
