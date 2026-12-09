import { useModal } from '@/commons/composables/useModal'
import ImportKeyModal from '@/features/openpgp/components/modals/ImportKeyModal.vue'

interface OpenImportContactKeyModalParams {
  contactEmail: string
  contactUUID: string
  armor?: string
  isOwnContact?: boolean
}

export function useImportContactKeyModal() {
  const modal = useModal()

  async function openImportContactKeyModal(
    params: OpenImportContactKeyModalParams,
  ): Promise<string | null> {
    try {
      const { promise } = modal.openModal<string>(
        ImportKeyModal,
        {
          contactEmail: params.contactEmail,
          contactUUID: params.contactUUID,
          armor: params.armor ?? '',
          isOwnContact: params.isOwnContact ?? false,
        },
        {
          rootClass: 'popup',
          closeOnBackdropClick: false,
          closeOnEscape: true,
        },
      )

      return (await promise) ?? null
    } catch {
      return null
    }
  }

  return {
    openImportContactKeyModal,
  }
}
