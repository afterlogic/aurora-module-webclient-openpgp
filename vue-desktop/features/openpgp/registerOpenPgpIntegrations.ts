import { registerOpenPgpFileViewImport } from './utils/fileViewImportRegistry'

let openPgpIntegrationsRegistered = false

export function registerOpenPgpIntegrations(): void {
  if (openPgpIntegrationsRegistered) {
    return
  }

  registerOpenPgpFileViewImport()

  openPgpIntegrationsRegistered = true
}
