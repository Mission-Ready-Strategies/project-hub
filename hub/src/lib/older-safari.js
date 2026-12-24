// What the pages use and an iPhone before iOS 17.4 does not have. The Hub starts from iOS 16.4 on.
Map.groupBy ??= (list, keyOf) => {
  const groups = new Map()
  let at = 0
  for (const one of list) { const key = keyOf(one, at++), group = groups.get(key); group ? group.push(one) : groups.set(key, [one]) }
  return groups
}
Set.prototype.intersection ??= function (other) { return new Set([...this].filter(one => other.has(one))) }
Element.prototype.checkVisibility ??= function () { return this.getClientRects().length > 0 && getComputedStyle(this).visibility === 'visible' }
