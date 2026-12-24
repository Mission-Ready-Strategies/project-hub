import * as mine from '@/own'

// Where each document stands on the Documents page. A project with many names its groups in hub/src/own:
//   export const documentGroups = [['Plans', ['roadmap', 'budget']], ['More', []], ['Old', ['first-idea'], true]]
// `true` starts one folded. A document that is not named stands under "More", so a new one is never lost.
export function grouped(documents) {
  const {documentGroups = []} = mine, groups = documentGroups.some(([title]) => title === 'More') ? documentGroups : [...documentGroups, ['More', []]]
  const named = new Set(groups.flatMap(([, ids]) => ids))
  return groups.map(([title, ids, old]) => ({title, old, documents: title === 'More' ? documents.filter(d => !named.has(d.id)) : ids.map(id => documents.find(d => d.id === id)).filter(Boolean)})).filter(g => g.documents.length)
}
