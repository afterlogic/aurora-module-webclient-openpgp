import { useQuery } from '@tanstack/vue-query'

import { queryClient } from '@/api-client'

export function parseOwnContactPublicKeyArmor(result: unknown): string {
  return typeof result === 'string' ? result : ''
}

export const GET_OWN_CONTACT_PUBLIC_KEY_QUERY_KEY = [
  'OpenPgpWebclient',
  'GetOwnContactPublicKey',
  {},
] as const

export function useGetOwnContactPublicKeyQuery(enabled = true) {
  return useQuery({
    queryKey: GET_OWN_CONTACT_PUBLIC_KEY_QUERY_KEY,
    enabled,
    select: parseOwnContactPublicKeyArmor,
  })
}

export async function fetchOwnContactPublicKey(): Promise<string> {
  const result = await queryClient.fetchQuery({
    queryKey: GET_OWN_CONTACT_PUBLIC_KEY_QUERY_KEY,
  })

  return parseOwnContactPublicKeyArmor(result)
}
