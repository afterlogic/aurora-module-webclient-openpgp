import { useQuery } from '@tanstack/vue-query'

import { queryClient } from '@/api-client'

export interface PublicKeyArmorEntry {
  Email?: string
  PublicPgpKey?: string
}

export function parsePublicKeyArmorEntries(result: unknown): PublicKeyArmorEntry[] {
  return Array.isArray(result) ? (result as PublicKeyArmorEntry[]) : []
}

export function useGetPublicKeysFromContactsQuery(enabled = true) {
  return useQuery({
    queryKey: ['OpenPgpWebclient', 'GetPublicKeysFromContacts', {}] as const,
    enabled,
    select: parsePublicKeyArmorEntries,
  })
}

export async function fetchPublicKeysFromContacts(): Promise<PublicKeyArmorEntry[]> {
  const result = await queryClient.fetchQuery({
    queryKey: ['OpenPgpWebclient', 'GetPublicKeysFromContacts', {}],
  })

  return parsePublicKeyArmorEntries(result)
}
