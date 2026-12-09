export interface OpenPgpEncryptSignOptions {
  encrypt: boolean
  sign: boolean
  data: string
  fromEmail: string
  principalEmails: string[]
  contactUuids?: string[]
  passphrase?: string | null
}

export interface OpenPgpOperationResult {
  result: string | null
  passphrase?: string
  userCanceled?: boolean
  errorMessage?: string
  hasVerifyError?: boolean
  notSigned?: boolean
}

export type { OpenPgpKeyInfo } from '@/commons/utils/storages/OpenPgpStorage'
