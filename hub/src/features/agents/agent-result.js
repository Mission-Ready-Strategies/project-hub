// What a finished agent has to say, in one line. The lead's note says it best. Without one it is the first sentence of the
// agent's report that tells what is, not what comes next. Claude's last words are only a step on the way, so they never count.
const headings = /^#.*?#* ?(?:\d+\. )?(?:in one sentence|what was done|what changed|result|verdict)[.:]? +/i
const ahead = /\b(I'll|I’ll|I will|I'm|I’m|now|next|last step|still|waiting|let me|before I|then|I clean|clean(ing)? up|can't be|only left|queue|brief \d+)\b/i
// Commit ids, branches, files and the checks every agent runs mean nothing to who reads this.
const codes = /\b(?:formatting|compil\w+|lint|completed on|merged into|selene|specs?|commit\w*|captures|tree)\b|\b(?=[a-f]*\d)[0-9a-f]{7,40}\b|\b[a-z]+[-_/][\w/.-]*\d\b|\b[\w/-]+\.(?:md|py|luau|json|mjs)\b|[`_—→]/i

export function resultOf(a) {
  if (a.note) return a.note
  if (a.status === 'failed' && a.why) return a.why
  const text = (a.agent === 'chatgpt' || /^#/.test(a.latest) ? a.latest || '' : '').replace(/\*\*/g, '').trim().replace(headings, '')
    .replace(/,? (?:as|in|at|on) `?(?=[a-f]*\d)[0-9a-f]{7,40}\b`?/g, '')
  if (!text || /^[#|]/.test(text)) return null
  const said = text.split(/(?<=[.!?])\s+/).slice(0, 2).map(s => s.replace(/^- /, '')).find(s => s.length > 20 && s.length < 190 && /[.!?]$/.test(s) && !ahead.test(s) && !codes.test(s) && !/[#|]/.test(s))
  return said || null
}
