import * as mine from '@/own'

// What stands first, and what each of them is for. The document that is the start of the plans comes after them.
export const {documentsFirst: first = {}} = mine

// Documents that went to another shelf or got another name. Old links still lead to them.
export const {movedDocuments: moved = {}} = mine

// Where each document stands on the Documents page. A project with many names its groups in hub/src/own:
//   export const documentGroups = [['Plans', ['roadmap', 'budget']], ['More', []], ['Old', ['first-idea'], true]]
// `true` starts one folded. A document that is not named stands under "More", so a new one is never lost.
export function grouped(documents) {
  const {documentGroups = []} = mine, groups = documentGroups.some(([title]) => title === 'More') ? documentGroups : [...documentGroups, ['More', []]]
  const named = new Set(groups.flatMap(([, ids]) => ids))
  return groups.map(([title, ids, old]) => ({title, old, documents: title === 'More' ? documents.filter(d => !named.has(d.id)) : ids.map(id => documents.find(d => d.id === id)).filter(Boolean)})).filter(g => g.documents.length)
}
