import type { DesktopModule } from '@/commons/desktopModules'
import { registerOpenPgpSettingsTabs } from '@/features/openpgp/registerSettingsTabs'
import { registerOpenPgpIntegrations } from '@/features/openpgp/registerOpenPgpIntegrations'

export default {
  settingsTabs: { order: 80, register: registerOpenPgpSettingsTabs },
  registerMain: registerOpenPgpIntegrations,
} satisfies DesktopModule
