import { computed, type Ref } from 'vue'
import { useRouter } from 'vue-router'

import { useModal } from '@/commons/composables/useModal'
import { showReport } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'
import { isAppModuleConfigured } from '@/commons/utils/appModules'
import {
  composeMessageWithAttachments,
  composeMessageWithData,
} from '@/features/mail-compose/utils/composePublicApi'
import type { ComposeRouteData } from '@/features/mail-compose/types/composeRouteData'
import type { MailMessageFull } from '@/features/mail/utils/mailMessageFull'

import { saveKeyAsTempFile } from '../queries/saveKeyAsTempFile.mutation'
import {
  getAllPublicKeysDownloadFilename,
  getOpenPgpKeyDownloadFilename,
} from '../utils/openPgpKeyFilename'

interface UseOpenPgpKeyArmorActionsOptions {
  armor: Ref<string>
  user: Ref<string>
  isPrivate: Ref<boolean>
  isAllPublicKeys: Ref<boolean>
  armorPreRef?: Ref<HTMLElement | null>
  onClose: () => void
}

export function useOpenPgpKeyArmorActions(options: UseOpenPgpKeyArmorActionsOptions) {
  const router = useRouter()
  const modal = useModal()

  const allowSendEmails = computed(() => isAppModuleConfigured('mail'))

  const downloadFilename = computed(() => {
    if (options.isAllPublicKeys.value) {
      return getAllPublicKeysDownloadFilename()
    }

    return getOpenPgpKeyDownloadFilename(options.user.value, options.isPrivate.value)
  })

  const downloadHref = computed(() => {
    if (options.armor.value === '' || typeof Blob === 'undefined') {
      return '#'
    }

    const blob = new Blob([options.armor.value], { type: 'text/plain' })

    return URL.createObjectURL(blob)
  })

  const canDownload = computed(() => downloadHref.value !== '#')

  function selectArmor(): void {
    const armorElement = options.armorPreRef?.value

    if (!armorElement || !window.getSelection || !document.createRange) {
      return
    }

    const range = document.createRange()
    range.selectNodeContents(armorElement)

    const selection = window.getSelection()

    if (!selection) {
      return
    }

    selection.removeAllRanges()
    selection.addRange(range)

    if (document.queryCommandSupported('copy')) {
      document.execCommand('copy')
      showReport(t('OPENPGPWEBCLIENT/REPORT_KEY_IN_CLIPBOARD'))
    }
  }

  async function sendArmor(): Promise<void> {
    if (!allowSendEmails.value || options.armor.value === '' || downloadFilename.value === '') {
      return
    }

    const send = async (): Promise<void> => {
      const uploadedFile = await saveKeyAsTempFile({
        Content: options.armor.value,
        FileName: downloadFilename.value,
      })

      const opened = await composeMessageWithAttachments(router, [uploadedFile])

      if (opened) {
        options.onClose()
      }
    }

    if (options.isPrivate.value) {
      try {
        await modal.confirm({
          message: t('OPENPGPWEBCLIENT/CONFIRM_SEND_PRIVATE_KEY'),
        })
        await send()
      } catch {
        // dismissed
      }

      return
    }

    await send()
  }

  async function sendArmorAsReply(
    replyToMessage: MailMessageFull,
    armor: string,
    user: string,
  ): Promise<void> {
    if (!allowSendEmails.value || armor === '' || user === '') {
      return
    }

    const uploadedFile = await saveKeyAsTempFile({
      Content: armor,
      FileName: getOpenPgpKeyDownloadFilename(user, false),
    })

    const data: ComposeRouteData = {
      attachments: [uploadedFile],
      replyToMessage,
    }

    await composeMessageWithData(router, data)
  }

  return {
    allowSendEmails,
    downloadFilename,
    downloadHref,
    canDownload,
    selectArmor,
    sendArmor,
    sendArmorAsReply,
  }
}
