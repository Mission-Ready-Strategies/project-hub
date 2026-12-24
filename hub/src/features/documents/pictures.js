// Links in a document are written relative to the folder it lies in. These turn them into paths from the top of the
// project, and those into addresses.
export const home = 'Planning/Documents'
// The folders whose pictures the server gives out as they lie there.
export const pictured = ['Planning/Documents/', 'Planning/research/', 'Planning/reviews/']

export function isPicturePath(file) {
  return typeof file === 'string' && /\.(?:jpe?g|png|webp)$/i.test(file)
    && !/[\\:\x00-\x1f]/.test(file)
    && file.split('/').every(part => part && part !== '..')
}

// Nothing for an address of the web, and for one that leaves the project.
export function pathFrom(folder, url) {
  if (!url || /^[a-z][\w+.-]*:|^[/#]/i.test(url)) return
  let file
  try { file = decodeURIComponent(url.replace(/[?#].*$/, '')) } catch { return }
  const parts = folder ? folder.split('/') : []
  for (const part of file.split('/')) {
    if (part === '..') { if (!parts.length) return; parts.pop() } else if (part && part !== '.') parts.push(part)
  }
  return parts.join('/')
}

const mocked = 'Planning/mockups/'
export const mockupName = file => file?.startsWith(mocked) ? file.slice(mocked.length).split('/').map(encodeURIComponent).join('/') : ''
export function pictureUrl(src, folder = home) {
  const file = pathFrom(folder, src)
  if (!isPicturePath(file)) return
  if (mockupName(file)) return '/mockup-files/' + mockupName(file)
  if (pictured.some(place => file.startsWith(place))) return '/api/document-image?file=' + encodeURIComponent(file)
}
