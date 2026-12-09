import { computed, ref } from 'vue'

import { queryClient } from '@/api-client'
import { useModal } from '@/commons/composables/useModal'
import { useReportPanel } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'
import { useSettingsStore } from '@/commons/store'
import { isAppModuleConfigured } from '@/commons/utils/appModules'
import { isPgpSupported } from '@/commons/utils/isPgpSupported'
import { getRawSetting, isClientModuleAvailable } from '@/commons/utils/settings'
import { getUserPublicId } from '@/commons/utils/user'
import { openPgpStorage } from '@/commons/utils/storages/storages'
import { patchAppDataSection } from '@/commons/utils/storages/storages'
import { useSettingsTabLifecycle } from '@/features/settings/composables/useSettingsTabLifecycle'
import { parseContactsSettingsFromBootstrap } from '@/features/contacts/utils/parseContactsSettings'

import OpenPgpKeyPasswordModal from '../components/OpenPgpKeyPasswordModal.vue'
import OpenPgpSettingsGenerateKeyModal from '../components/modals/OpenPgpSettingsGenerateKeyModal.vue'
import OpenPgpSettingsImportKeyModal from '../components/modals/OpenPgpSettingsImportKeyModal.vue'
import ShowKeyArmorModal from '../components/modals/ShowKeyArmorModal.vue'
import { fetchOwnContactPublicKey } from '../queries/getOwnContactPublicKey.query'
import { GET_OWN_CONTACT_PUBLIC_KEY_QUERY_KEY } from '../queries/getOwnContactPublicKey.query'
import { fetchPublicKeysFromContacts } from '../queries/getPublicKeysFromContacts.query'
import { useRemovePublicKeyFromContactMutation } from '../queries/removePublicKeyFromContact.mutation'
import { useUpdateOpenPgpSettingsMutation } from '../queries/updateOpenPgpSettings.mutation'
import { useUpdateOwnContactPublicKeyMutation } from '../queries/updateOwnContactPublicKey.mutation'
import type { OpenPgpKeyInfo } from '../types/openPgp'
import { openPgpKeysHaveSameId } from '../utils/getOpenPgpPrimaryKeyId'

const OPENPGP_SETTINGS_TAB_NAME = 'openpgp'

interface DeviceKeyView {
  key: OpenPgpKeyInfo
  user: string
}

interface DevicePublicKeyView extends DeviceKeyView {
  isOwn: boolean
  hasOwnKeyFromTeamContacts: boolean
  isSameKeyFromTeamContacts: boolean
}

function isTeamContactsFeatureAvailable(): boolean {
  if (isClientModuleAvailable('TeamContacts')) {
    return true
  }

  return parseContactsSettingsFromBootstrap().storages.some((storage) => storage.Id === 'team')
}

function getDeviceKeyIdentity(key: OpenPgpKeyInfo): string {
  return `${key.user.toLowerCase()}:${key.isPublic() ? 'public' : 'private'}`
}

function mergeDeviceKeys(
  existingKeys: OpenPgpKeyInfo[],
  incomingKeys: OpenPgpKeyInfo[],
): OpenPgpKeyInfo[] {
  const keysByIdentity = new Map(
    existingKeys.map((key) => [getDeviceKeyIdentity(key), key]),
  )

  for (const key of incomingKeys) {
    keysByIdentity.set(getDeviceKeyIdentity(key), key)
  }

  return [...keysByIdentity.values()]
}

function getAccountEmails(): string[] {
  const raw = getRawSetting('Mail')

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return []
  }

  const accounts = (raw as Record<string, unknown>).Accounts

  if (!Array.isArray(accounts)) {
    return []
  }

  const emails: string[] = []

  for (const entry of accounts) {
    if (!entry || typeof entry !== 'object') {
      continue
    }

    const email = (entry as Record<string, unknown>).Email

    if (typeof email === 'string' && email.trim() !== '') {
      emails.push(email)
    }
  }

  return emails
}

async function invalidateOpenPgpContactQueries(): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: GET_OWN_CONTACT_PUBLIC_KEY_QUERY_KEY }),
    queryClient.invalidateQueries({ queryKey: ['OpenPgpWebclient', 'GetPublicKeysFromContacts'] }),
    queryClient.invalidateQueries({ queryKey: ['OpenPgpWebclient', 'GetPublicKeysByCountactUUIDs'] }),
    queryClient.invalidateQueries({ queryKey: ['Contacts', 'GetContact'] }),
    queryClient.invalidateQueries({ queryKey: ['Contacts', 'GetContacts'] }),
  ])
}

export function useOpenPgpSettingsForm() {
  const settingsStore = useSettingsStore()
  const updateSettingsMutation = useUpdateOpenPgpSettingsMutation()
  const removePublicKeyMutation = useRemovePublicKeyFromContactMutation()
  const updateOwnContactPublicKeyMutation = useUpdateOwnContactPublicKeyMutation()
  const modal = useModal()
  const { showReport, showError } = useReportPanel()

  const enableOpenPgpInMail = ref(settingsStore.openPgpModuleSettings.enableOpenPgpInMail)
  const rememberPassphrase = ref(settingsStore.openPgpModuleSettings.rememberPassphrase)
  const localKeys = ref<OpenPgpKeyInfo[]>([])
  const contactKeys = ref<OpenPgpKeyInfo[]>([])
  const ownKeyFromTeamContacts = ref<OpenPgpKeyInfo | null>(null)

  const isMailAvailable = computed(() => isAppModuleConfigured('mail'))
  const isSaving = computed(() => updateSettingsMutation.isPending.value)
  const accountEmails = computed(() => getAccountEmails())
  const isTeamContactsAvailable = computed(() => isTeamContactsFeatureAvailable())
  const userPublicId = computed(() => getUserPublicId())

  const publicKeysFromThisDevice = computed<DevicePublicKeyView[]>(() => {
    const ownTeamKey = ownKeyFromTeamContacts.value

    return localKeys.value
      .filter((key) => key.isPublic())
      .map((key) => {
        const isOwn =
          isTeamContactsAvailable.value &&
          key.email.toLowerCase() === userPublicId.value.toLowerCase()

        return {
          key,
          user: key.user,
          isOwn,
          hasOwnKeyFromTeamContacts: isOwn && ownTeamKey != null,
          isSameKeyFromTeamContacts:
            isOwn && ownTeamKey != null && openPgpKeysHaveSameId(key, ownTeamKey),
        }
      })
  })

  const privateKeysFromThisDevice = computed<DeviceKeyView[]>(() =>
    localKeys.value
      .filter((key) => !key.isPublic())
      .map((key) => ({ key, user: key.user })),
  )

  const keysFromPersonalContacts = computed<DeviceKeyView[]>(() =>
    contactKeys.value
      .filter((key) => key.isPublic())
      .map((key) => ({ key, user: key.user })),
  )

  async function loadOwnKeyFromTeamContacts(): Promise<void> {
    if (!isTeamContactsAvailable.value) {
      ownKeyFromTeamContacts.value = null
      return
    }

    const armor = await fetchOwnContactPublicKey()

    if (armor === '') {
      ownKeyFromTeamContacts.value = null
      return
    }

    ownKeyFromTeamContacts.value = await openPgpStorage.readArmoredKey(armor)
  }

  async function loadKeys(): Promise<void> {
    openPgpStorage.invalidate()
    localKeys.value = await openPgpStorage.getLocalKeys()

    const contactEntries = await fetchPublicKeysFromContacts()
    contactKeys.value = await openPgpStorage.readArmoredKeysFromEntries(contactEntries)
    await loadOwnKeyFromTeamContacts()
  }

  function revert(): void {
    enableOpenPgpInMail.value = settingsStore.openPgpModuleSettings.enableOpenPgpInMail
    rememberPassphrase.value = settingsStore.openPgpModuleSettings.rememberPassphrase
  }

  function hasUnsavedChanges(): boolean {
    return (
      enableOpenPgpInMail.value !== settingsStore.openPgpModuleSettings.enableOpenPgpInMail ||
      rememberPassphrase.value !== settingsStore.openPgpModuleSettings.rememberPassphrase
    )
  }

  async function onShow(): Promise<void> {
    revert()
    openPgpStorage.configure({
      rememberPassphrase: settingsStore.openPgpModuleSettings.rememberPassphrase,
    })
    await loadKeys()
  }

  async function save(): Promise<void> {
    if (!hasUnsavedChanges()) {
      return
    }

    try {
      await updateSettingsMutation.mutateAsync({
        EnableModule: enableOpenPgpInMail.value,
        RememberPassphrase: rememberPassphrase.value,
      })

      patchAppDataSection('OpenPgpWebclient', {
        EnableModule: enableOpenPgpInMail.value,
        RememberPassphrase: rememberPassphrase.value,
      })

      openPgpStorage.configure({ rememberPassphrase: rememberPassphrase.value })
      showReport(t('COREWEBCLIENT/REPORT_SETTINGS_UPDATE_SUCCESS'))
    } catch {
      // handled by API wrapper
    }
  }

  async function showArmor(key: OpenPgpKeyInfo): Promise<void> {
    if (key.isPublic()) {
      await modal.openModal(ShowKeyArmorModal, {
        armor: key.armor(),
        user: key.user,
        isPrivate: !key.isPublic(),
      })
      return
    }

    try {
      await modal.openModal(OpenPgpKeyPasswordModal, { keyName: key.user })
      await modal.openModal(ShowKeyArmorModal, {
        armor: key.armor(),
        user: key.user,
        isPrivate: !key.isPublic(),
      })
    } catch {
      // dismissed
    }
  }

  async function removeKeyFromThisDevice(key: OpenPgpKeyInfo): Promise<void> {
    try {
      await modal.confirm({
        message: t('OPENPGPWEBCLIENT/CONFIRM_DELETE_KEY', { KEYEMAIL: key.email }),
      })
      await openPgpStorage.removeKey(key)
      await loadKeys()
    } catch {
      // dismissed or failed
    }
  }

  async function removeKeyFromContacts(key: OpenPgpKeyInfo): Promise<void> {
    try {
      await modal.confirm({
        message: t('OPENPGPWEBCLIENT/CONFIRM_DELETE_KEY', { KEYEMAIL: key.email }),
      })
      await removePublicKeyMutation.mutateAsync({ Email: key.email })
      await loadKeys()
    } catch {
      showError(t('OPENPGPWEBCLIENT/ERROR_DELETE_KEY'))
    }
  }

  async function saveOwnKeyToTeamContact(key: OpenPgpKeyInfo): Promise<void> {
    try {
      await updateOwnContactPublicKeyMutation.mutateAsync({
        PublicPgpKey: key.armor(),
      })
      await invalidateOpenPgpContactQueries()
      await loadKeys()
      showReport(
        t('OPENPGPWEBCLIENT/REPORT_KEY_SUCCESSFULLY_IMPORTED_PLURAL', {}, undefined, 1),
      )
    } catch {
      showError(t('OPENPGPWEBCLIENT/ERROR_IMPORT_KEY'))
    }
  }

  async function exportAllPublicKeys(): Promise<void> {
    const armors = [...publicKeysFromThisDevice.value, ...keysFromPersonalContacts.value].map(
      (entry) => entry.key.armor(),
    )

    if (armors.length === 0) {
      return
    }

    await modal.openModal(ShowKeyArmorModal, {
      armor: armors.join('\n'),
      isAllPublicKeys: true,
    })
  }

  async function importKey(): Promise<void> {
    try {
      await modal.openModal(OpenPgpSettingsImportKeyModal).promise
      await loadKeys()
    } catch {
      // dismissed
    }
  }

  async function generateNewKey(): Promise<void> {
    try {
      const generatedKeys = await modal.openModal<OpenPgpKeyInfo[]>(
        OpenPgpSettingsGenerateKeyModal,
        {
          existingKeys: localKeys.value,
          accountEmails: accountEmails.value,
        },
      ).promise

      if (generatedKeys?.length) {
        localKeys.value = mergeDeviceKeys(localKeys.value, generatedKeys)
      }

      await loadKeys()
    } catch {
      // dismissed
    }
  }

  useSettingsTabLifecycle(OPENPGP_SETTINGS_TAB_NAME, {
    hasUnsavedChanges,
    revert,
    onShow: () => {
      void onShow()
    },
  })

  return {
    enableOpenPgpInMail,
    rememberPassphrase,
    publicKeysFromThisDevice,
    privateKeysFromThisDevice,
    keysFromPersonalContacts,
    isMailAvailable,
    isTeamContactsAvailable,
    isSaving,
    save,
    showArmor,
    removeKeyFromThisDevice,
    removeKeyFromContacts,
    saveOwnKeyToTeamContact,
    exportAllPublicKeys,
    importKey,
    generateNewKey,
  }
}

export function isOpenPgpSettingsAvailable(): boolean {
  return isPgpSupported() && isClientModuleAvailable('OpenPgpWebclient')
}
