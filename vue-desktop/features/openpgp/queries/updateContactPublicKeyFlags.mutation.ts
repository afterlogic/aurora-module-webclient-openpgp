import { useMutation } from '@tanstack/vue-query'

import { postOpenPgpMethod } from '../utils/openPgpApi'

export interface UpdateContactPublicKeyFlagsParams {
  UUID: string
  PgpEncryptMessages: boolean
  PgpSignMessages: boolean
}

export function useUpdateContactPublicKeyFlagsMutation() {
  return useMutation({
    mutationFn: (params: UpdateContactPublicKeyFlagsParams) =>
      postOpenPgpMethod('UpdateContactPublicKeyFlags', { ...params }),
  })
}
