export type ArmoredKeyType = 'PUBLIC' | 'PRIVATE'

export interface SplitArmoredKey {
  type: ArmoredKeyType
  armor: string
}

const ARMOR_BLOCK_REGEX =
  /[-]{3,6}BEGIN[\s]PGP[\s](PRIVATE|PUBLIC)[\s]KEY[\s]BLOCK[-]{3,6}[\s\S]+?[-]{3,6}END[\s]PGP[\s](PRIVATE|PUBLIC)[\s]KEY[\s]BLOCK[-]{3,6}/gi

export function splitArmoredKeys(armorText: string): SplitArmoredKey[] {
  const trimmed = armorText.trim()
  const result: SplitArmoredKey[] = []

  if (trimmed === '') {
    return result
  }

  let match: RegExpExecArray | null = null
  let limit = 30

  ARMOR_BLOCK_REGEX.lastIndex = 0

  do {
    match = ARMOR_BLOCK_REGEX.exec(trimmed)

    if (!match || limit < 0) {
      break
    }

    const keyType = match[1]
    const endType = match[2]
    const block = match[0]

    if (block && keyType && endType && keyType === endType) {
      if (keyType === 'PRIVATE' || keyType === 'PUBLIC') {
        result.push({ type: keyType, armor: block })
      }
    }

    limit -= 1
  } while (match)

  return result
}
