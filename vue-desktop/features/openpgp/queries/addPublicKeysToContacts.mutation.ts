import { useMutation } from '@tanstack/vue-query'

import { queryClient } from '@/api-client'
import { getEmailParts } from '@/commons/utils/addressUtils'

import { postOpenPgpMethod } from '../utils/openPgpApi'
import type { ImportKeyListItem } from '../utils/parseImportKeyArmor'
import { GET_OWN_CONTACT_PUBLIC_KEY_QUERY_KEY } from './getOwnContactPublicKey.query'

export async function invalidateOpenPgpContactQueries(): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: GET_OWN_CONTACT_PUBLIC_KEY_QUERY_KEY }),
    queryClient.invalidateQueries({ queryKey: ['OpenPgpWebclient', 'GetPublicKeysFromContacts'] }),
    queryClient.invalidateQueries({ queryKey: ['OpenPgpWebclient', 'GetPublicKeysByCountactUUIDs'] }),
    queryClient.invalidateQueries({ queryKey: ['Contacts', 'GetContact'] }),
    queryClient.invalidateQueries({ queryKey: ['Contacts', 'GetContacts'] }),
  ])
}

export function useAddPublicKeysToContactsMutation() {
  return useMutation({
    mutationFn: async (keys: ImportKeyListItem[]) => {
      const result = await postOpenPgpMethod('AddPublicKeysToContacts', {
        Keys: keys.map(({ email: user, armor }) => {
          const { email, name } = getEmailParts(user)

          return { Email: email, Key: armor, Name: name }
        }),
      })

      if (!Array.isArray(result) || result.length === 0) {
        throw new Error('No contacts were updated')
      }
    },
    onSuccess: invalidateOpenPgpContactQueries,
  })
}
