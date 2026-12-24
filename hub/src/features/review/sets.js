// One screen drawn at four sizes, a model with its copy for far away, a before and an after:
// things that are judged together stand together, as one set.
const views = [
  ['phone', 'Phone'], ['small-phone', 'Small phone', 'Small'], ['smallest-phone', 'Small phone', 'Small'], ['smallest', 'Small phone', 'Small'], ['tiny', 'Small phone', 'Small'],
  ['tablet', 'Tablet'], ['computer', 'Computer'], ['desktop', 'Computer'], ['after', 'After'], ['before', 'Before'], ['far', 'From afar'],
]
const ending = new RegExp('(?:^|[-/])(' + views.map(v => v[0]).toSorted((a, b) => b.length - a.length).join('|') + ')$')
// "Away game, small phone" is "Away game" once its sizes stand together.
const plain = name => name.replace(/[, ]+(small phone|smallest phone|phone|tiny|smallest|tablet|computer|desktop|after|before)$/i, '')

// `idOf` says what a thing is called, without the ending of its file.
export function setsOf(list, idOf = item => item.id) {
  const sets = new Map()
  for (const item of list) {
    const id = idOf(item), end = id.match(ending)?.[1], key = end ? id.slice(0, -end.length).replace(/[-/]$/, '') : id
    if (!sets.has(key)) sets.set(key, {key, members: []})
    sets.get(key).members.push({item, place: end ? views.findIndex(v => v[0] === end) : -1})
  }
  return [...sets.values()].map(({key, members}) => {
    const sorted = members.toSorted((a, b) => a.place - b.place), afar = sorted.some(m => views[m.place]?.[0] === 'far')
    const parts = sorted.map(({item, place}) => ({item, label: place < 0 ? afar ? 'Close up' : 'Whole' : views[place][1], short: views[place]?.[2]}))
    const sized = sorted.length > 1 && sorted[0].place >= 0
    return {key, parts, items: parts.map(p => p.item), main: parts[0].item, name: sized ? plain(parts[0].item.name) : parts[0].item.name}
  })
}
