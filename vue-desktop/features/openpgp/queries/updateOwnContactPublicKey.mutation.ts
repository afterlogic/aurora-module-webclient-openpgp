import { useMutation } from '@tanstack/vue-query'

import { postOpenPgpMethod } from '../utils/openPgpApi'

export interface UpdateOwnContactPublicKeyParams {
  PublicPgpKey: string
}

export function useUpdateOwnContactPublicKeyMutation() {
  return useMutation({
    mutationFn: (params: UpdateOwnContactPublicKeyParams) =>
      postOpenPgpMethod('UpdateOwnContactPublicKey', { ...params }),
  })
}
