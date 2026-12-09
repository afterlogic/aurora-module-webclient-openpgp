<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { useModalInstance } from '@/commons/composables/useModalInstance'
import { t } from '@/commons/i18n/i18n'

import { useOpenPgpKeyArmorActions } from '../../composables/useOpenPgpKeyArmorActions'

const props = withDefaults(
  defineProps<{
    armor: string
    user?: string
    isPrivate?: boolean
    isAllPublicKeys?: boolean
  }>(),
  {
    user: '',
    isPrivate: false,
    isAllPublicKeys: false,
  },
)

const { resolve, registerEnterHandler } = useModalInstance()

const armor = computed(() => props.armor)
const user = computed(() => props.user ?? '')
const isPrivate = computed(() => props.isPrivate ?? false)
const isAllPublicKeys = computed(() => props.isAllPublicKeys ?? false)
const armorPreRef = ref<HTMLElement | null>(null)

const heading = computed(() => {
  if (isAllPublicKeys.value) {
    return t('OPENPGPWEBCLIENT/HEADING_VIEW_ALL_PUBLIC_KEYS')
  }

  const keyUser = user.value

  if (keyUser === '') {
    return t('OPENPGPWEBCLIENT/HEADING_IMPORT_KEY')
  }

  return isPrivate.value
    ? t('OPENPGPWEBCLIENT/HEADING_VIEW_PRIVATE_KEY', { USER: keyUser })
    : t('OPENPGPWEBCLIENT/HEADING_VIEW_PUBLIC_KEY', { USER: keyUser })
})

const htmlArmor = computed(() => props.armor.replace(/\r/g, ''))

function close(): void {
  resolve()
}

const {
  allowSendEmails,
  downloadFilename,
  downloadHref,
  canDownload,
  selectArmor,
  sendArmor,
} = useOpenPgpKeyArmorActions({
  armor,
  user,
  isPrivate,
  isAllPublicKeys,
  armorPreRef,
  onClose: close,
})

onMounted(() => {
  registerEnterHandler(close)
})
</script>

<template>
  <span class="popup_heading">{{ heading }}</span>
  <div class="fields">
    <div class="row view_pgp_key_area">
      <div class="scroll-inner">
        <pre ref="armorPreRef">{{ htmlArmor }}</pre>
      </div>
    </div>
    <div class="buttons">
      <span
        v-if="allowSendEmails"
        class="button"
        @click="sendArmor()"
      >
        {{ t('COREWEBCLIENT/ACTION_SEND') }}
      </span>
      <a
        v-if="canDownload"
        class="button"
        :href="downloadHref"
        :download="downloadFilename"
      >
        {{ t('OPENPGPWEBCLIENT/ACTION_DOWNLOAD') }}
      </a>
      <span class="button" @click="selectArmor()">
        {{ t('COREWEBCLIENT/ACTION_SELECT') }}
      </span>
      <span class="button secondary_button" @click="close">
        {{ t('COREWEBCLIENT/ACTION_CLOSE') }}
      </span>
    </div>
  </div>
</template>

<script lang="ts">
export default {
  name: 'ShowKeyArmorModal',
}
</script>
