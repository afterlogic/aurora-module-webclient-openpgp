import type { DesktopModule } from '@/commons/desktopModules'
import { registerOpenPgpIntegrations } from '@/features/openpgp/registerOpenPgpIntegrations'

export default {
  registerMain: registerOpenPgpIntegrations,
} satisfies DesktopModule
