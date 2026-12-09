import { useMutation } from '@tanstack/vue-query'

import type { ComposeUploadedFile } from '@/features/mail-compose/types/uploadedFile'

import { postOpenPgpMethod } from '../utils/openPgpApi'

export interface SaveKeyAsTempFileParameters extends Record<string, unknown> {
  Content: string
  FileName: string
}

function parseSaveKeyAsTempFileResult(result: unknown): ComposeUploadedFile | null {
  if (!result || typeof result !== 'object') {
    return null
  }

  const tempName = (result as ComposeUploadedFile).TempName

  if (typeof tempName !== 'string' || tempName === '') {
    return null
  }

  return result as ComposeUploadedFile
}

export async function saveKeyAsTempFile(
  parameters: SaveKeyAsTempFileParameters,
): Promise<ComposeUploadedFile> {
  const result = await postOpenPgpMethod('SaveKeyAsTempFile', parameters)
  const parsed = parseSaveKeyAsTempFileResult(result)

  if (!parsed) {
    throw new Error('OpenPgpWebclient SaveKeyAsTempFile returned invalid data')
  }

  return parsed
}

export function useSaveKeyAsTempFileMutation() {
  return useMutation({
    mutationFn: (parameters: SaveKeyAsTempFileParameters) => saveKeyAsTempFile(parameters),
  })
}
