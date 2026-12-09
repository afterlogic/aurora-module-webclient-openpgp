import { markRaw } from 'vue'

import { registerSettingsTab } from '@/features/settings/utils/settingsTabsRegistry'

import OpenPgpSettingsForm from './components/settings/OpenPgpSettingsForm.vue'
import { isOpenPgpSettingsAvailable } from './composables/useOpenPgpSettingsForm'

export function registerOpenPgpSettingsTabs(): void {
  if (!isOpenPgpSettingsAvailable()) {
    return
  }

  registerSettingsTab({
    name: 'openpgp',
    titleKey: 'OPENPGPWEBCLIENT/LABEL_SETTINGS_TAB',
    component: markRaw(OpenPgpSettingsForm),
  })
}
