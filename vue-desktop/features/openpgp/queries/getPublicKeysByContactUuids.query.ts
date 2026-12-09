import { useQuery } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'

import { queryClient } from '@/api-client'

import {
  type PublicKeyArmorEntry,
  parsePublicKeyArmorEntries,
} from './getPublicKeysFromContacts.query'

export function useGetPublicKeysByContactUuidsQuery(contactUuids: Ref<string[]>) {
  return useQuery({
    queryKey: computed(() => [
      'OpenPgpWebclient',
      'GetPublicKeysByCountactUUIDs',
      { ContactUUIDs: contactUuids.value },
    ]),
    enabled: computed(() => contactUuids.value.length > 0),
    select: parsePublicKeyArmorEntries,
  })
}

export async function fetchPublicKeysByContactUuids(
  contactUuids: string[],
): Promise<PublicKeyArmorEntry[]> {
  if (contactUuids.length === 0) {
    return []
  }

  const result = await queryClient.fetchQuery({
    queryKey: [
      'OpenPgpWebclient',
      'GetPublicKeysByCountactUUIDs',
      { ContactUUIDs: contactUuids },
    ],
  })

  return parsePublicKeyArmorEntries(result)
}
