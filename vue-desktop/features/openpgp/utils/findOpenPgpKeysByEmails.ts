import type { OpenPgpKeyInfo } from '../types/openPgp'

export function findOpenPgpKeysByEmails(
  keys: OpenPgpKeyInfo[],
  emails: string[],
  isPublic: boolean,
): OpenPgpKeyInfo[] {
  const normalizedEmails = emails.map((email) => email.toLowerCase())
  const matched: OpenPgpKeyInfo[] = []

  for (const key of keys) {
    const isKeyPublic = key.isPublic()

    if (isPublic !== isKeyPublic) {
      continue
    }

    if (normalizedEmails.includes(key.email.toLowerCase())) {
      matched.push(key)
    }
  }

  return matched
}
