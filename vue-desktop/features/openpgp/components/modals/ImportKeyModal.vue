<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'

import { useModalInstance } from '@/commons/composables/useModalInstance'
import { showError, showReport } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'
import { ModalDismissedError } from '@/commons/store/modal.types'
import { useAddPublicKeyToContactMutation } from '@/features/openpgp/queries/addPublicKeyToContact.mutation'
import { useUpdateOwnContactPublicKeyMutation } from '@/features/openpgp/queries/updateOwnContactPublicKey.mutation'
import type { ImportKeyListItem } from '@/features/openpgp/utils/parseImportKeyArmor'
import { parseContactImportKeyArmor } from '@/features/openpgp/utils/parseImportKeyArmor'

const props = defineProps<{
  contactEmail: string
  contactUUID: string
  armor?: string
  isOwnContact?: boolean
}>()

const { resolve, reject, registerEnterHandler } = useModalInstance()
const addPublicKeyMutation = useAddPublicKeyToContactMutation()
const updateOwnContactPublicKeyMutation = useUpdateOwnContactPublicKeyMutation()

const keyArmor = ref(props.armor ?? '')
const keyArmorFocused = ref(true)
const keysChecked = ref(false)
const keysForContact = ref<ImportKeyListItem[]>([])
const keysNotForContact = ref<ImportKeyListItem[]>([])
const keysBroken = ref<ImportKeyListItem[]>([])
const selectedKeyForContact = ref('')
const isImporting = ref(false)

const visibleImportKeysButton = computed(() => keysForContact.value.length > 0)

const disabledForContactHeading = computed(() =>
  t('OPENPGPWEBCLIENT/INFO_TEXT_CONTAINS_NOT_PUBLIC_KEYS_OR_WITHOUT_EMAIL', {
    EMAIL: props.contactEmail,
  }),
)

async function checkArmor(): Promise<void> {
  if (keyArmor.value.trim() === '') {
    keyArmorFocused.value = true
    return
  }

  const parsed = await parseContactImportKeyArmor(keyArmor.value, props.contactEmail)

  keysForContact.value = parsed.keysForContact
  keysNotForContact.value = parsed.keysNotForContact
  keysBroken.value = parsed.keysBroken
  keysChecked.value = parsed.keysForContact.length > 0 || parsed.keysNotForContact.length > 0 || parsed.keysBroken.length > 0

  if (
    parsed.keysForContact.length === 0 &&
    parsed.keysNotForContact.length === 0 &&
    parsed.keysBroken.length === 0
  ) {
    showError(t('OPENPGPWEBCLIENT/ERROR_IMPORT_NO_KEY_FOUND'))
    return
  }

  selectedKeyForContact.value = parsed.keysForContact[0]?.id ?? ''
}

async function importKey(): Promise<void> {
  const selected = keysForContact.value.find((entry) => entry.id === selectedKeyForContact.value)

  if (!selected) {
    showError(t('OPENPGPWEBCLIENT/ERROR_IMPORT_NO_KEY_SELECTED'))
    return
  }

  if (isImporting.value) {
    return
  }

  isImporting.value = true

  try {
    if (props.contactUUID !== '') {
      await addPublicKeyMutation.mutateAsync({
        UUID: props.contactUUID,
        Key: selected.armor,
      })
    } else if (props.isOwnContact) {
      await updateOwnContactPublicKeyMutation.mutateAsync({
        PublicPgpKey: selected.armor,
      })
    }

    if (props.contactUUID !== '' || props.isOwnContact) {
      showReport(
        t(
          'OPENPGPWEBCLIENT/REPORT_KEY_SUCCESSFULLY_IMPORTED_PLURAL',
          {},
          undefined,
          1,
        ),
      )
    }

    resolve(selected.armor)
  } catch {
    showError(t('OPENPGPWEBCLIENT/ERROR_IMPORT_KEY'))
  } finally {
    isImporting.value = false
  }
}

function cancel(): void {
  reject(new ModalDismissedError())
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
    <div
      v-show="!keysChecked"
      class="row"
    >
      <textarea
        v-model="keyArmor"
        class="input import_pgp_key_area"
        :autofocus="keyArmorFocused"
      />
    </div>

    <div
      v-show="keysChecked"
      class="row import_pgp_key_area"
    >
      <div class="scroll-inner">
        <div
          v-if="keysForContact.length > 0"
          class="headline"
        >
          {{ t('OPENPGPWEBCLIENT/INFO_TEXT_CONTAINS_PUBLIC_KEYS_WITH_EMAIL') }}
        </div>
        <div
          v-for="key in keysForContact"
          :key="key.id"
          class="key_item"
        >
          <label
            class="custom_radio"
            :class="{ checked: selectedKeyForContact === key.id }"
            :style="keysForContact.length === 1 ? { visibility: 'hidden' } : undefined"
          >
            <span class="icon" />
            <input
              v-model="selectedKeyForContact"
              type="radio"
              name="key_for_contact"
              :value="key.id"
            />
          </label>
          <label :for="`key_for_contact_${key.id}`">
            <span class="key_email">{{ key.email }}</span>
            <span>{{ key.addInfo }}</span>
            <span v-if="key.isExternal">(external)</span>
          </label>
        </div>

        <div
          v-if="keysNotForContact.length > 0"
          class="headline"
        >
          {{ disabledForContactHeading }}
        </div>
        <div
          v-for="key in keysNotForContact"
          :key="`not-${key.id}`"
          class="key_item disabled"
        >
          <label>
            <span class="key_email">{{ key.email }}</span>
            <span>{{ key.addInfo }}</span>
            <span v-if="key.isExternal">(external)</span>
          </label>
        </div>

        <div
          v-if="keysBroken.length > 0"
          class="headline"
        >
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
      <span
        v-if="!keysChecked"
        class="button"
        @click="checkArmor()"
      >
        {{ t('OPENPGPWEBCLIENT/ACTION_CHECK') }}
      </span>
      <span
        v-if="visibleImportKeysButton"
        class="button"
        @click="importKey()"
      >
        {{ t('OPENPGPWEBCLIENT/ACTION_IMPORT_KEYS') }}
      </span>
      <span
        class="button secondary_button"
        @click="cancel()"
      >
        {{ t('COREWEBCLIENT/ACTION_CANCEL') }}
      </span>
    </div>
  </div>
</template>

<script lang="ts">
export default {
  name: 'ImportKeyModal',
}
</script>
