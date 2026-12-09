export function generateOpenPgpPassword(length = 16): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  const values = new Uint32Array(length)
  window.crypto.getRandomValues(values)

  return Array.from(values, (value) => alphabet[value % alphabet.length]).join('')
}
