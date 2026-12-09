import { useMutation } from '@tanstack/vue-query'

import { postOpenPgpMethod } from '../utils/openPgpApi'

export interface UpdateOpenPgpSettingsParameters extends Record<string, unknown> {
  EnableModule: boolean
  RememberPassphrase: boolean
}

export function useUpdateOpenPgpSettingsMutation() {
  return useMutation({
    mutationFn: async (parameters: UpdateOpenPgpSettingsParameters) => {
      return postOpenPgpMethod('UpdateSettings', parameters)
    },
  })
}
