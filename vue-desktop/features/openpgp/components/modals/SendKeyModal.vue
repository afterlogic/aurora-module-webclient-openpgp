<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'

import { useModalInstance } from '@/commons/composables/useModalInstance'
import { t } from '@/commons/i18n/i18n'
import { composeMessageWithData } from '@/features/mail-compose/utils/composePublicApi'
import type { MailMessageFull } from '@/features/mail/utils/mailMessageFull'

import { saveKeyAsTempFile } from '../../queries/saveKeyAsTempFile.mutation'
import { getOpenPgpKeyDownloadFilename } from '../../utils/openPgpKeyFilename'

const props = defineProps<{
  replyToMessage: MailMessageFull
  publicKeyArmor: string
  publicKeyUser: string
}>()

const router = useRouter()
const { resolve, reject } = useModalInstance()

const senderEmail = computed(() => {
  const from = props.replyToMessage.from[0]

  return from?.email ?? ''
})

const sendKeyText = computed(() =>
  t('OPENPGPWEBCLIENT/INFO_SEND_KEY', { EMAIL: senderEmail.value }),
)

async function sendKey(): Promise<void> {
  const uploadedFile = await saveKeyAsTempFile({
    Content: props.publicKeyArmor,
    FileName: getOpenPgpKeyDownloadFilename(props.publicKeyUser, false),
  })

  await composeMessageWithData(router, {
    attachments: [uploadedFile],
    replyToMessage: props.replyToMessage,
  })

  resolve()
}

function cancel(): void {
  reject(new Error('cancelled'))
}
</script>

<template>
  <span class="popup_heading">{{ t('OPENPGPWEBCLIENT/HEADING_SEND_KEY') }}</span>
  <div class="fields">
    <div class="row hint" style="margin-bottom: 16px;">
      <span class="value">{{ sendKeyText }}</span>
    </div>
    <div class="buttons">
      <span class="button button-raised" @click="sendKey()">
        {{ t('COREWEBCLIENT/ACTION_SEND') }}
      </span>
      <span class="button button-raised secondary_button" @click="cancel">
        {{ t('COREWEBCLIENT/ACTION_CANCEL') }}
      </span>
    </div>
  </div>
</template>

<script lang="ts">
export default {
  name: 'SendKeyModal',
}
</script>
