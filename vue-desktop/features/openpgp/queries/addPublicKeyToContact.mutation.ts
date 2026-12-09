import { useMutation } from '@tanstack/vue-query'

import { postOpenPgpMethod } from '../utils/openPgpApi'

export interface AddPublicKeyToContactParams {
  UUID: string
  Key: string
}

export function useAddPublicKeyToContactMutation() {
  return useMutation({
    mutationFn: (params: AddPublicKeyToContactParams) =>
      postOpenPgpMethod('AddPublicKeyToContactWithUUID', { ...params }),
  })
}
