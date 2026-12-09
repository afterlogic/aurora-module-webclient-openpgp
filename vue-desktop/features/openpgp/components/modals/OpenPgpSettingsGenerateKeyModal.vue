<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { useModalInstance } from '@/commons/composables/useModalInstance'
import { showError, showReport } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'
import { getUserPublicId } from '@/commons/utils/user'
import { openPgpStorage } from '@/commons/utils/storages/storages'
import type { OpenPgpKeyInfo } from '@/features/openpgp/types/openPgp'

const props = defineProps<{
  existingKeys: OpenPgpKeyInfo[]
  accountEmails?: string[]
}>()

const { resolve, reject, registerEnterHandler } = useModalInstance()

const password = ref('')
const passwordInputRef = ref<HTMLInputElement | null>(null)
const selectedEmail = ref('')
const selectedKeyLength = ref(2048)
const isGenerating = ref(false)

function getEffectivePassword(): string {
  const domValue = passwordInputRef.value?.value ?? ''

  return (password.value.trim() !== '' ? password.value : domValue).trim()
}

function syncPasswordFromDom(): void {
  const domValue = passwordInputRef.value?.value ?? ''

  if (domValue !== password.value) {
    password.value = domValue
  }
}

const keyLengthOptions = [2048, 4096]

const availableEmails = computed(() => {
  const existingEmails = new Set(
    props.existingKeys.map((key) => key.email.toLowerCase()),
  )
  const emails = props.accountEmails?.length
    ? props.accountEmails
    : [getUserPublicId()]

  return emails.filter((email) => !existingEmails.has(email.toLowerCase()))
})

const keysExistText = computed(() => {
  if (availableEmails.value.length > 0) {
    return ''
  }

  return t('OPENPGPWEBCLIENT/INFO_KEYS_EXIST_PLURAL', undefined, undefined, props.accountEmails?.length ?? 1)
})

const canGenerate = computed(
  () =>
    availableEmails.value.length > 0 &&
    selectedEmail.value !== '' &&
    !isGenerating.value,
)

onMounted(() => {
  if (availableEmails.value.length === 1) {
    selectedEmail.value = availableEmails.value[0] ?? ''
  }
})

async function generate(): Promise<void> {
  syncPasswordFromDom()

  if (!canGenerate.value) {
    return
  }

  isGenerating.value = true

  try {
    const generatedKeys = await openPgpStorage.generateKey(
      selectedEmail.value,
      getEffectivePassword(),
      selectedKeyLength.value,
    )
    showReport(t('OPENPGPWEBCLIENT/REPORT_KEY_SUCCESSFULLY_GENERATED'))
    resolve(generatedKeys)
  } catch {
    showError(t('OPENPGPWEBCLIENT/ERROR_GENERATE_KEY'))
  } finally {
    isGenerating.value = false
  }
}

function cancel(): void {
  reject(new Error('cancelled'))
}

registerEnterHandler(() => {
  void generate()
})
</script>

<template>
  <span class="popup_heading">{{ t('OPENPGPWEBCLIENT/HEADING_GENERATE_NEW_KEY') }}</span>
  <div class="fields">
    <div v-if="keysExistText" class="row hint">
      <span class="value">{{ keysExistText }}</span>
    </div>
    <template v-else>
      <div class="row">
        <span class="label">{{ t('COREWEBCLIENT/LABEL_EMAIL') }}</span>
        <span class="value">
          <select v-model="selectedEmail" class="input">
            <option value="">{{ t('MAILWEBCLIENT/LABEL_FOLDER_NOT_SELECTED') }}</option>
            <option v-for="email in availableEmails" :key="email" :value="email">
              {{ email }}
            </option>
          </select>
        </span>
      </div>
      <div class="row">
        <span class="label">{{ t('OPENPGPWEBCLIENT/LABEL_KEY_LENGTH') }}</span>
        <span class="value">
          <select v-model="selectedKeyLength" class="input">
            <option v-for="length in keyLengthOptions" :key="length" :value="length">
              {{ length }}
            </option>
          </select>
        </span>
      </div>
      <div class="row">
        <span class="label">{{ t('COREWEBCLIENT/LABEL_PASSWORD') }}</span>
        <span class="value">
          <input
            ref="passwordInputRef"
            v-model="password"
            class="input"
            type="password"
            autocomplete="new-password"
            @change="syncPasswordFromDom"
          />
        </span>
      </div>
    </template>
    <div class="buttons">
      <span
        v-if="!isGenerating && availableEmails.length > 0"
        class="button"
        :class="{ disabled: !canGenerate }"
        @click="generate()"
      >
        <span>{{ t('OPENPGPWEBCLIENT/ACTION_GENERATE_NEW_KEY') }}</span>
      </span>
      <span v-else-if="isGenerating" class="button">
        <span>{{ t('OPENPGPWEBCLIENT/ACTION_GENERATE_IN_PROGRESS') }}</span>
      </span>
      <span class="button secondary_button" @click="cancel">
        <span>{{ t('COREWEBCLIENT/ACTION_CANCEL') }}</span>
      </span>
    </div>
  </div>
</template>
