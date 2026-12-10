<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'

import { useModalInstance } from '@/commons/composables/useModalInstance'
import { showError, showReport } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'
import { openPgpStorage } from '@/commons/utils/storages/storages'
import type { MailMessageFull } from '@/features/mail/utils/mailMessageFull'

import { useAddPublicKeysToContactsMutation } from '../../queries/addPublicKeysToContacts.mutation'
import {
  parseSettingsImportKeyArmor,
  type SettingsImportKeyListItem,
} from '../../utils/parseImportKeyArmor'

const props = withDefaults(
  defineProps<{
    armor?: string
    onImported?: (importedArmor: string) => void | Promise<void>
    replyToMessage?: MailMessageFull
  }>(),
  {
    armor: '',
  },
)

const { resolve, reject, registerEnterHandler } = useModalInstance()
const addPublicKeysToContacts = useAddPublicKeysToContactsMutation()

const keyArmor = ref(props.armor)
const keyArmorFocused = ref(true)
const keysChecked = ref(false)
const keysOwn = ref<SettingsImportKeyListItem[]>([])
const keysPublicExternal = ref<SettingsImportKeyListItem[]>([])
const keysPrivateExternal = ref<SettingsImportKeyListItem[]>([])
const keysAlreadyThere = ref<SettingsImportKeyListItem[]>([])
const keysBroken = ref<SettingsImportKeyListItem[]>([])
const isImporting = ref(false)

const visibleImportKeysButton = computed(
  () =>
    keysOwn.value.some((entry) => entry.needToImport) ||
    keysPublicExternal.value.some((entry) => entry.needToImport),
)

async function checkArmor(): Promise<void> {
  if (keyArmor.value.trim() === '') {
    keyArmorFocused.value = true
    return
  }

  let parsed
  try {
    parsed = await parseSettingsImportKeyArmor(keyArmor.value)
  } catch {
    showError(t('OPENPGPWEBCLIENT/ERROR_IMPORT_KEY'))
    return
  }

  keysOwn.value = parsed.keysOwn
  keysPublicExternal.value = parsed.keysPublicExternal
  keysPrivateExternal.value = parsed.keysPrivateExternal as SettingsImportKeyListItem[]
  keysAlreadyThere.value = parsed.keysAlreadyThere as SettingsImportKeyListItem[]
  keysBroken.value = parsed.keysBroken as SettingsImportKeyListItem[]
  keysChecked.value =
    keysOwn.value.length > 0 ||
    keysPublicExternal.value.length > 0 ||
    keysPrivateExternal.value.length > 0 ||
    keysAlreadyThere.value.length > 0 ||
    keysBroken.value.length > 0

  if (!keysChecked.value) {
    showError(t('OPENPGPWEBCLIENT/ERROR_IMPORT_NO_KEY_FOUND'))
  }
}

async function importKey(): Promise<void> {
  const ownKeys = keysOwn.value.filter((entry) => entry.needToImport)
  const externalKeys = keysPublicExternal.value.filter((entry) => entry.needToImport)
  const selectedKeys = [...ownKeys, ...externalKeys]

  if (selectedKeys.length === 0) {
    showError(t('OPENPGPWEBCLIENT/ERROR_IMPORT_NO_KEY_SELECTED'))
    return
  }

  if (isImporting.value) {
    return
  }

  isImporting.value = true

  try {
    if (externalKeys.length > 0) {
      await addPublicKeysToContacts.mutateAsync(externalKeys)
    }

    if (ownKeys.length > 0) {
      await openPgpStorage.importArmoredKeys(ownKeys.map((entry) => entry.armor).join('\n'))
    }

    showReport(
      t(
        'OPENPGPWEBCLIENT/REPORT_KEY_SUCCESSFULLY_IMPORTED_PLURAL',
        {},
        undefined,
        selectedKeys.length,
      ),
    )

    const importedArmor = selectedKeys[0]?.armor ?? ''

    if (props.onImported) {
      await props.onImported(importedArmor)
    }

    resolve(importedArmor)
  } catch {
    showError(t('OPENPGPWEBCLIENT/ERROR_IMPORT_KEY'))
  } finally {
    isImporting.value = false
  }
}

function cancel(): void {
  reject(new Error('cancelled'))
}

onMounted(async () => {
  registerEnterHandler(() => {
    if (!keysChecked.value) {
      void checkArmor()
      return
    }

    if (visibleImportKeysButton.value) {
      void importKey()
    }
  })

  if (keyArmor.value.trim() !== '') {
    await nextTick()
    await checkArmor()
  }
})
</script>

<template>
  <span class="popup_heading">{{ t('OPENPGPWEBCLIENT/HEADING_IMPORT_KEY') }}</span>
  <div class="fields">
    <div v-show="!keysChecked" class="row">
      <textarea
        v-model="keyArmor"
        class="input import_pgp_key_area"
        :autofocus="keyArmorFocused"
      />
    </div>

    <div v-show="keysChecked" class="row import_pgp_key_area">
      <div class="scroll-inner">
        <div
          v-if="keysOwn.length === 0 && keysPublicExternal.length === 0"
          class="headline"
        >
          {{ t('OPENPGPWEBCLIENT/INFO_TEXT_CONTAINS_NO_KEYS_TO_IMPORT') }}
        </div>

        <div v-if="keysOwn.length > 0" class="headline">
          {{ t('OPENPGPWEBCLIENT/INFO_TEXT_CONTAINS_OWN_KEYS_FOR_IMPORT') }}
        </div>
        <div v-for="key in keysOwn" :key="key.id" class="key_item">
          <label class="custom_checkbox" :class="{ checked: key.needToImport }">
            <span class="icon" />
            <input v-model="key.needToImport" type="checkbox" />
          </label>
          <label>
            <span class="key_email">{{ key.email }}</span>
            <span>{{ key.addInfo }}</span>
            <span v-if="key.isExternal">(external)</span>
          </label>
        </div>

        <div v-if="keysPublicExternal.length > 0" class="headline">
          {{ t('OPENPGPWEBCLIENT/INFO_TEXT_CONTAINS_EXTERNAL_KEYS_FOR_IMPORT') }}
        </div>
        <div v-for="key in keysPublicExternal" :key="`external-${key.id}`" class="key_item">
          <label class="custom_checkbox" :class="{ checked: key.needToImport }">
            <span class="icon" />
            <input v-model="key.needToImport" type="checkbox" />
          </label>
          <label>
            <span class="key_email">{{ key.email }}</span>
            <span>{{ key.addInfo }}</span>
            <span v-if="key.isExternal">(external)</span>
          </label>
        </div>

        <div v-if="keysPrivateExternal.length > 0" class="headline">
          {{ t('OPENPGPWEBCLIENT/INFO_TEXT_CONTAINS_KEYS_EXTERNAL_PRIVATE') }}
        </div>
        <div
          v-for="key in keysPrivateExternal"
          :key="`private-external-${key.id}`"
          class="key_item disabled"
        >
          <label>
            <span class="key_email">{{ key.email }}</span>
            <span>{{ key.addInfo }}</span>
            <span v-if="key.isExternal">(external)</span>
          </label>
        </div>

        <div v-if="keysAlreadyThere.length > 0" class="headline">
          {{ t('OPENPGPWEBCLIENT/INFO_TEXT_CONTAINS_KEYS_ALREADY_IN_SYSTEM') }}
        </div>
        <div
          v-for="key in keysAlreadyThere"
          :key="`already-${key.id}`"
          class="key_item disabled"
        >
          <label>
            <span class="key_email">{{ key.email }}</span>
            <span>{{ key.addInfo }}</span>
            <span v-if="key.isExternal">(external)</span>
          </label>
        </div>

        <div v-if="keysBroken.length > 0" class="headline">
          {{ t('OPENPGPWEBCLIENT/INFO_TEXT_CONTAINS_KEYS_WITH_NO_EMAIL') }}
        </div>
        <div
          v-for="key in keysBroken"
          :key="`broken-${key.id}`"
          class="key_item disabled"
        >
          <label style="color: red;">
            <span class="key_email">{{ key.email }}</span>
            <span>{{ key.addInfo }}</span>
            <span v-if="key.isExternal">(external)</span>
          </label>
        </div>
      </div>
    </div>

    <div class="buttons">
      <span v-if="!keysChecked" class="button" @click="checkArmor()">
        {{ t('OPENPGPWEBCLIENT/ACTION_CHECK') }}
      </span>
      <span
        v-if="visibleImportKeysButton"
        class="button"
        :class="{ disabled: isImporting }"
        @click="importKey()"
      >
        {{ t('OPENPGPWEBCLIENT/ACTION_IMPORT_KEYS') }}
      </span>
      <span class="button secondary_button" @click="cancel">
        {{ t('COREWEBCLIENT/ACTION_CANCEL') }}
      </span>
    </div>
  </div>
</template>

<script lang="ts">
export default {
  name: 'OpenPgpSettingsImportKeyModal',
}
</script>
