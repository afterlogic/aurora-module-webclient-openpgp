<script setup lang="ts">
import { useModal } from '@/commons/composables/useModal'
import { showError } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'
import { openPgpStorage } from '@/commons/utils/storages/storages'
import ShowKeyArmorModal from '@/features/openpgp/components/modals/ShowKeyArmorModal.vue'
import { useRemovePublicKeyFromContactMutation } from '@/features/openpgp/queries/removePublicKeyFromContact.mutation'

const props = defineProps<{
  publicPgpKey: string
  contactEmail: string
  contactUuid: string
  showDelete: boolean
  removeFromServer?: boolean
}>()

const emit = defineEmits<{
  removed: []
}>()

const modal = useModal()
const removePublicKeyMutation = useRemovePublicKeyFromContactMutation()

async function showArmor(): Promise<void> {
  const keyInfo = await openPgpStorage.readArmoredKey(props.publicPgpKey)

  if (!keyInfo) {
    return
  }

  await modal.openModal(
    ShowKeyArmorModal,
    { armor: keyInfo.armor(), user: keyInfo.user },
    {
      rootClass: 'popup',
      closeOnBackdropClick: true,
      closeOnEscape: true,
    },
  )
}

async function removeKey(): Promise<void> {
  const keyInfo = await openPgpStorage.readArmoredKey(props.publicPgpKey)

  if (!keyInfo) {
    return
  }

  try {
    await modal.confirm({
      message: t('OPENPGPWEBCLIENT/CONFIRM_DELETE_KEY', { KEYEMAIL: keyInfo.email }),
    })
  } catch {
    return
  }

  try {
    if (props.removeFromServer !== false) {
      await removePublicKeyMutation.mutateAsync({ Email: keyInfo.email })
    }
    emit('removed')
  } catch {
    showError(t('OPENPGPWEBCLIENT/ERROR_DELETE_KEY'))
  }
}
</script>

<template>
  <span class="pgp_key_controls">
    <span
      class="button view"
      v-tooltip="'OPENPGPWEBCLIENT/ACTION_VIEW_KEY'"
      @click="showArmor()"
    />
    <span
      v-if="showDelete"
      class="button delete"
      v-tooltip="'OPENPGPWEBCLIENT/ACTION_DELETE_KEY'"
      @click="removeKey()"
    />
  </span>
</template>

<script lang="ts">
export default {
  name: 'ContactPgpKeyControls',
}
</script>
