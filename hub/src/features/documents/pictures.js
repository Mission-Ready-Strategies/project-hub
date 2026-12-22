// Both Markdown destinations and the server's query parameter are relative to Documents.
export function isPicturePath(file) {
  return typeof file === 'string' && /\.(?:jpe?g|png|webp)$/i.test(file)
    && !/[\\:\x00-\x1f]/.test(file)
    && file.split('/').every(part => part && part !== '..')
}

export function pictureUrl(src) {
  if (!src) return
  let file
  try { file = decodeURIComponent(src) } catch { return }
  if (isPicturePath(file)) return '/api/document-image?path=' + encodeURIComponent(file)
}
