const join = list => list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list.at(-1)

// Whether a place answered: {name, waiting, silent}. That an answer is old is said by the line above every page.
export const answerOf = (name, {data, error}) => ({name, waiting: !data && !error, silent: !data && !!error})

// "No answer from the agents and Blender. The Hub keeps trying." Nothing when they all answer.
export function silence(places) {
  const names = places.filter(p => p.silent).map(p => p.name)
  return names.length ? `No answer from ${join(names)}. The Hub keeps trying.` : ''
}
