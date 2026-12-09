import { queryClient } from '@/api-client'
import { openPgpStorage } from '@/commons/utils/storages/storages'

import { fetchPublicKeysByContactUuids } from '../queries/getPublicKeysByContactUuids.query'
import { fetchPublicKeysFromContacts } from '../queries/getPublicKeysFromContacts.query'
import type { OpenPgpEncryptSignOptions, OpenPgpKeyInfo, OpenPgpOperationResult } from '../types/openPgp'
import { findOpenPgpKeysByEmails } from '../utils/findOpenPgpKeysByEmails'
import { findOpenPgpKeyById } from '../utils/findOpenPgpKeyById'
import { generateOpenPgpPassword } from '../utils/generateOpenPgpPassword'

interface NativeOpenPgpKey {
  armor: () => string
  primaryKey: {
    isDecrypted: () => boolean
  }
  decrypt: (passphrase: string) => Promise<void>
}

async function decryptNativeKey(
  nativeKey: NativeOpenPgpKey,
  passphrase: string,
): Promise<boolean> {
  if (nativeKey.primaryKey.isDecrypted() && passphrase === '') {
    return true
  }

  try {
    await nativeKey.decrypt(passphrase)

    return nativeKey.primaryKey.isDecrypted()
  } catch {
    return false
  }
}

async function readDecryptedData(
  data: string | ReadableStream<Uint8Array>,
): Promise<string> {
  if (typeof data === 'string') {
    return data
  }

  const openpgp = await import('openpgp')

  return openpgp.stream.readToEnd(data)
}

async function decryptData(
  data: string,
  privateKeys: OpenPgpKeyInfo[],
  publicKeys: OpenPgpKeyInfo[],
  passphrase = '',
): Promise<OpenPgpOperationResult> {
  const openpgp = await import('openpgp')

  try {
    const message = await openpgp.message.readArmored(data)
    const options: Record<string, unknown> = {
      message,
      publicKeys: publicKeys.map((key) => openPgpStorage.getNativeKey(key)),
    }

    if (privateKeys.length === 0) {
      return { result: null, errorMessage: 'Private key not found' }
    }

    const privateKey = privateKeys[0]!
    const resolved = await openPgpStorage.resolvePassphrase(privateKey, passphrase || null)

    if (resolved.userCanceled) {
      return { result: null, userCanceled: true }
    }

    const nativePrivateKey = await openPgpStorage.cloneNativeKey(privateKey)

    if (!nativePrivateKey) {
      return { result: null, errorMessage: 'Private key not found' }
    }

    const decrypted = await decryptNativeKey(
      nativePrivateKey as unknown as NativeOpenPgpKey,
      resolved.passphrase ?? '',
    )

    if (!decrypted) {
      return { result: null, errorMessage: 'Unable to decrypt private key' }
    }

    options.privateKeys = nativePrivateKey

    const decryptedMessage = await openpgp.decrypt(options)
    const result = await readDecryptedData(decryptedMessage.data)

    let hasVerifyError = false
    let notSigned = false

    if (decryptedMessage.signatures.length > 0) {
      const validityResults = await Promise.all(
        decryptedMessage.signatures.map((signature) => signature.verified),
      )
      const validCount = validityResults.filter((validity) => validity === true).length

      if (validCount === 0) {
        hasVerifyError = true
      }
    } else {
      notSigned = true
    }

    return {
      result,
      passphrase: resolved.passphrase ?? undefined,
      hasVerifyError,
      notSigned,
    }
  } catch (error) {
    return {
      result: null,
      errorMessage: error instanceof Error ? error.message : 'Decryption failed',
    }
  }
}

async function verifyData(
  data: string,
  fromEmail: string,
): Promise<OpenPgpOperationResult> {
  const openpgp = await import('openpgp')

  try {
    const message = await openpgp.cleartext.readArmored(data)
    const keys = await openPgpStorage.getLocalKeys()
    const contactKeys = await openPgpStorage.readArmoredKeysFromEntries(
      await fetchPublicKeysFromContacts(),
    )
    const publicKeys = findOpenPgpKeysByEmails(
      [...keys, ...contactKeys],
      [fromEmail],
      true,
    )

    if (publicKeys.length === 0) {
      return { result: null, errorMessage: 'Public key not found' }
    }

    const verified = await openpgp.verify({
      message,
      publicKeys: publicKeys.map((key) => openPgpStorage.getNativeKey(key)),
    })

    const validityResults = await Promise.all(
      verified.signatures.map((signature) => signature.verified),
    )
    const hasValidSignature = validityResults.some((validity) => validity === true)

    if (!hasValidSignature) {
      return { result: null, errorMessage: 'Cannot read message' }
    }

    return { result: message.getText() }
  } catch (error) {
    return {
      result: null,
      errorMessage: error instanceof Error ? error.message : 'Verification failed',
    }
  }
}

async function encryptData(
  data: string,
  publicKeys: OpenPgpKeyInfo[],
  privateKeys: OpenPgpKeyInfo[] = [],
  passphrase = '',
): Promise<OpenPgpOperationResult> {
  const openpgp = await import('openpgp')
  const options: Record<string, unknown> = {
    message: openpgp.message.fromText(data),
    publicKeys: publicKeys.map((key) => openPgpStorage.getNativeKey(key)),
  }

  if (privateKeys.length > 0) {
    const privateKey = privateKeys[0]!

    const nativePrivateKey = await openPgpStorage.cloneNativeKey(privateKey)

    if (!nativePrivateKey) {
      return { result: null, errorMessage: 'Private key not found' }
    }

    const decrypted = await decryptNativeKey(
      nativePrivateKey as unknown as NativeOpenPgpKey,
      passphrase,
    )

    if (!decrypted) {
      return { result: null, errorMessage: 'Unable to decrypt private key' }
    }

    options.privateKeys = [nativePrivateKey]
  }

  try {
    const encrypted = await openpgp.encrypt(options)

    return { result: encrypted.data as string }
  } catch (error) {
    return {
      result: null,
      errorMessage: error instanceof Error ? error.message : 'Encryption failed',
    }
  }
}

async function encryptDataWithPassword(
  data: string,
  password: string,
): Promise<OpenPgpOperationResult & { password?: string }> {
  const openpgp = await import('openpgp')

  try {
    const encrypted = await openpgp.encrypt({
      message: openpgp.message.fromText(data),
      passwords: [password],
    })

    return { result: encrypted.data as string, password }
  } catch (error) {
    return {
      result: null,
      errorMessage: error instanceof Error ? error.message : 'Encryption failed',
    }
  }
}

export function useOpenPgp() {
  async function getKeys(): Promise<OpenPgpKeyInfo[]> {
    const localKeys = await openPgpStorage.getLocalKeys()
    const contactKeys = await openPgpStorage.readArmoredKeysFromEntries(
      await fetchPublicKeysFromContacts(),
    )

    return [...localKeys, ...contactKeys]
  }

  function invalidateKeys(): void {
    openPgpStorage.invalidate()
    void queryClient.invalidateQueries({
      queryKey: ['OpenPgpWebclient', 'GetPublicKeysFromContacts'],
    })
    void queryClient.invalidateQueries({
      queryKey: ['OpenPgpWebclient', 'GetPublicKeysByCountactUUIDs'],
    })
  }

  async function getPublicKeysForEmails(
    principalEmails: string[],
    contactUuids: string[],
  ): Promise<OpenPgpKeyInfo[]> {
    const keys = await getKeys()
    const fromContacts = await openPgpStorage.readArmoredKeysFromEntries(
      await fetchPublicKeysByContactUuids(contactUuids),
    )
    const contactEmails = new Set(fromContacts.map((key) => key.email.toLowerCase()))
    const missingEmails = principalEmails.filter((email) => !contactEmails.has(email.toLowerCase()))
    const fromLocal = findOpenPgpKeysByEmails(keys, missingEmails, true)

    return [...fromContacts, ...fromLocal]
  }

  async function signData(
    data: string,
    fromEmail: string,
    passphrase = '',
  ): Promise<OpenPgpOperationResult> {
    const keys = await getKeys()
    const privateKeys = findOpenPgpKeysByEmails(keys, [fromEmail], false)

    if (privateKeys.length === 0) {
      return { result: null, errorMessage: 'Private key not found' }
    }

    const privateKey = privateKeys[0]!
    const resolved = await openPgpStorage.resolvePassphrase(privateKey, passphrase)

    if (resolved.userCanceled) {
      return { result: null, userCanceled: true }
    }

    const nativePrivateKey = await openPgpStorage.cloneNativeKey(privateKey)

    if (!nativePrivateKey) {
      return { result: null, errorMessage: 'Private key not found' }
    }

    const decrypted = await decryptNativeKey(
      nativePrivateKey as unknown as NativeOpenPgpKey,
      resolved.passphrase ?? '',
    )

    if (!decrypted) {
      return { result: null, errorMessage: 'Unable to decrypt private key' }
    }

    const openpgp = await import('openpgp')

    try {
      const signed = await openpgp.sign({
        message: openpgp.cleartext.fromText(data),
        privateKeys: nativePrivateKey,
      })

      return { result: signed.data as string, passphrase: resolved.passphrase ?? undefined }
    } catch (error) {
      return {
        result: null,
        errorMessage: error instanceof Error ? error.message : 'Signing failed',
      }
    }
  }

  async function getPrivateKeyPassword(fromEmail: string): Promise<string | null> {
    const keys = await getKeys()
    const privateKeys = findOpenPgpKeysByEmails(keys, [fromEmail], false)

    if (privateKeys.length === 0) {
      return null
    }

    const resolved = await openPgpStorage.resolvePassphrase(privateKeys[0]!)

    if (resolved.userCanceled || !resolved.passphrase) {
      return null
    }

    const nativePrivateKey = await openPgpStorage.cloneNativeKey(privateKeys[0]!)

    if (!nativePrivateKey) {
      return null
    }

    const decrypted = await decryptNativeKey(
      nativePrivateKey as unknown as NativeOpenPgpKey,
      resolved.passphrase,
    )

    return decrypted ? resolved.passphrase : null
  }

  async function encryptSign(options: OpenPgpEncryptSignOptions): Promise<OpenPgpOperationResult> {
    const {
      encrypt,
      sign,
      data,
      fromEmail,
      principalEmails,
      contactUuids = [],
      passphrase: providedPassphrase,
    } = options

    if (encrypt) {
      const keys = await getKeys()
      const userPublicKeys = findOpenPgpKeysByEmails(keys, [fromEmail], true)
      const emailsForEncrypt =
        userPublicKeys.length > 0
          ? [...new Set([...principalEmails, fromEmail])]
          : principalEmails
      const publicKeys = await getPublicKeysForEmails(emailsForEncrypt, contactUuids)

      if (publicKeys.length === 0) {
        return { result: null, errorMessage: 'Public keys not found for recipients' }
      }

      if (sign) {
        const privateKeys = findOpenPgpKeysByEmails(keys, [fromEmail], false)

        if (privateKeys.length === 0) {
          return { result: null, errorMessage: 'Private key not found' }
        }

        const resolved = await openPgpStorage.resolvePassphrase(
          privateKeys[0]!,
          providedPassphrase ?? null,
        )

        if (resolved.userCanceled) {
          return { result: null, userCanceled: true }
        }

        return encryptData(
          data,
          publicKeys,
          privateKeys,
          resolved.passphrase ?? '',
        )
      }

      return encryptData(data, publicKeys)
    }

    if (sign) {
      return signData(data, fromEmail, providedPassphrase ?? '')
    }

    return { result: data }
  }

  async function hasPrivateKey(fromEmail: string): Promise<boolean> {
    const keys = await getKeys()

    return findOpenPgpKeysByEmails(keys, [fromEmail], false).length > 0
  }

  async function encryptSelfDestructData(options: {
    data: string
    fromEmail: string
    recipientEmail: string
    contactUuid?: string
    isPasswordBased: boolean
    sign: boolean
    passphrase?: string | null
  }): Promise<OpenPgpOperationResult & { password?: string }> {
    const {
      data,
      fromEmail,
      recipientEmail,
      contactUuid = '',
      isPasswordBased,
      sign,
      passphrase: providedPassphrase,
    } = options

    if (isPasswordBased) {
      const password = generateOpenPgpPassword()

      return encryptDataWithPassword(data, password)
    }

    const keys = await getKeys()
    const userPublicKeys = findOpenPgpKeysByEmails(keys, [fromEmail], true)
    const emailsForEncrypt =
      userPublicKeys.length > 0
        ? [recipientEmail, fromEmail]
        : [recipientEmail]
    const publicKeys = await getPublicKeysForEmails(
      emailsForEncrypt,
      contactUuid ? [contactUuid] : [],
    )

    if (publicKeys.length === 0) {
      return { result: null, errorMessage: 'Public keys not found for recipients' }
    }

    if (!sign) {
      return encryptData(data, publicKeys)
    }

    const privateKeys = findOpenPgpKeysByEmails(keys, [fromEmail], false)

    if (privateKeys.length === 0) {
      return { result: null, errorMessage: 'Private key not found' }
    }

    const resolved = await openPgpStorage.resolvePassphrase(
      privateKeys[0]!,
      providedPassphrase ?? null,
    )

    if (resolved.userCanceled) {
      return { result: null, userCanceled: true }
    }

    return encryptData(data, publicKeys, privateKeys, resolved.passphrase ?? '')
  }

  async function encryptMessageForRecipient(options: {
    body: string
    recipientEmail: string
    contactUuid?: string
    fromEmail: string
    sign: boolean
    passphrase?: string | null
  }): Promise<OpenPgpOperationResult> {
    return encryptSign({
      encrypt: true,
      sign: options.sign,
      data: options.body,
      fromEmail: options.fromEmail,
      principalEmails: [options.recipientEmail],
      contactUuids: options.contactUuid ? [options.contactUuid] : [],
      passphrase: options.passphrase,
    })
  }

  async function getEncryptionKeyFromArmoredMessage(
    armoredMessage: string,
  ): Promise<OpenPgpKeyInfo | null> {
    const openpgp = await import('openpgp')

    try {
      const message = await openpgp.message.readArmored(armoredMessage)
      const encryptionKeyIds = message.getEncryptionKeyIds()
      const keys = await getKeys()

      for (const keyId of encryptionKeyIds) {
        const key = findOpenPgpKeyById(keys, keyId.toHex(), false)

        if (key) {
          return key
        }
      }

      return null
    } catch {
      return null
    }
  }

  async function decryptAndVerifyMessage(options: {
    data: string
    encryptionKey: OpenPgpKeyInfo
    fromEmail: string
    passphrase?: string | null
  }): Promise<OpenPgpOperationResult> {
    const keys = await getKeys()
    const senderPublicKeys = findOpenPgpKeysByEmails(keys, [options.fromEmail], true)
    const publicKeys =
      senderPublicKeys.length > 1
        ? [senderPublicKeys[0]!]
        : senderPublicKeys.length > 0
          ? senderPublicKeys
          : keys.filter((key) => key.isPublic())

    return decryptData(
      options.data,
      [options.encryptionKey],
      publicKeys,
      options.passphrase ?? '',
    )
  }

  async function verifySignedMessage(
    data: string,
    fromEmail: string,
  ): Promise<OpenPgpOperationResult> {
    return verifyData(data, fromEmail)
  }

  return {
    invalidateKeys,
    getPrivateKeyPassword,
    encryptSign,
    hasPrivateKey,
    encryptSelfDestructData,
    encryptMessageForRecipient,
    getEncryptionKeyFromArmoredMessage,
    decryptAndVerifyMessage,
    verifySignedMessage,
  }
}
