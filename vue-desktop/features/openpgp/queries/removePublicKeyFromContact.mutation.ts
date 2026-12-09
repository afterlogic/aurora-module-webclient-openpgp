import { useMutation } from '@tanstack/vue-query'

import { postOpenPgpMethod } from '../utils/openPgpApi'

export interface RemovePublicKeyFromContactParams {
  Email: string
}

export function useRemovePublicKeyFromContactMutation() {
  return useMutation({
    mutationFn: (params: RemovePublicKeyFromContactParams) =>
      postOpenPgpMethod('RemovePublicKeyFromContact', { ...params }),
  })
}
