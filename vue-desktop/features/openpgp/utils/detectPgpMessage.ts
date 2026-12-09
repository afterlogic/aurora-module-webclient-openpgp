export interface PgpMessageDetection {
  secured: boolean
  encrypted: boolean
  signed: boolean
}

export function detectPgpMessage(text: string): PgpMessageDetection {
  const encrypted = text.includes('-----BEGIN PGP MESSAGE-----')
  const signed = text.includes('-----BEGIN PGP SIGNED MESSAGE-----')

  return {
    secured: signed || encrypted,
    encrypted,
    signed,
  }
}
