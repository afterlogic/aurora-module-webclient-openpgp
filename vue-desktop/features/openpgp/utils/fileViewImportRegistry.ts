import { t } from '@/commons/i18n/i18n'
import { registerFileViewImportHandler } from '@/commons/utils/fileViewImportRegistry'

import {
  canImportOpenPgpAscFile,
  executeOpenPgpAscFileImport,
} from './openPgpAscImport'

export function registerOpenPgpFileViewImport(): void {
  registerFileViewImportHandler({
    id: 'openpgp-asc',
    matches: canImportOpenPgpAscFile,
    getLabel: () => t('OPENPGPWEBCLIENT/ACTION_FILE_IMPORT_KEY'),
    execute: (file) => executeOpenPgpAscFileImport(file),
  })
}
