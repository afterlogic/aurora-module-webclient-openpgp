function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function formatPgpArmoredTextHtml(text: string): string {
  return `<pre>${escapeHtml(text)}</pre>`
}
