<script setup lang="ts">
import { onMounted, ref, useId } from 'vue'

import { useModalInstance } from '@/commons/composables/useModalInstance'
import { t } from '@/commons/i18n/i18n'

const props = defineProps<{
  keyName: string
}>()

const { resolve, reject, registerEnterHandler } = useModalInstance()
const password = ref('')
const passwordInputId = useId()
const passwordInputRef = ref<HTMLInputElement | null>(null)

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

function submit(): void {
  syncPasswordFromDom()

  if (getEffectivePassword() === '') {
    return
  }

  resolve(getEffectivePassword())
}

function cancel(): void {
  reject(new Error('cancelled'))
}

onMounted(() => {
  registerEnterHandler(submit)
})
</script>

<template>
  <span class="popup_heading">{{ t('OPENPGPWEBCLIENT/HEADING_VERIFY_PASSWORD') }}</span>
  <div class="fields">
    <div class="fieldset">
      <div class="row hint">
        <span class="value">
          {{ t('OPENPGPWEBCLIENT/LABEL_ENTER_YOUR_PASSWORD', { KEY: props.keyName }) }}
        </span>
      </div>
      <div class="row">
        <label :for="passwordInputId" class="label pgp_password">
          {{ t('OPENPGPWEBCLIENT/LABEL_KEY_PASSWORD') }}
        </label>
        <input
          :id="passwordInputId"
          ref="passwordInputRef"
          v-model="password"
          class="value input"
          type="password"
          autocomplete="new-password"
          spellcheck="false"
          maxlength="255"
          @change="syncPasswordFromDom"
          @keydown.enter.prevent="submit"
        />
      </div>
    </div>
    <div class="buttons">
      <span class="button" @click="submit">
        {{ t('COREWEBCLIENT/ACTION_OK') }}
      </span>
      <span class="button secondary_button" @click="cancel">
        {{ t('COREWEBCLIENT/ACTION_CANCEL') }}
      </span>
    </div>
  </div>
</template>

<script lang="ts">
export default {
  name: 'OpenPgpKeyPasswordModal',
}
</script>

<style scoped>
.pgp_password {
  text-align: right;
}
</style>
