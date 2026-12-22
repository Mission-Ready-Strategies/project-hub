// Planning/rules.md, or the file "rules" names: the rules every agent reads before it works. The file is
// plain Markdown, so it can be edited by hand or on the Rules page.
//   ## Group
//   ### R1. Title
//   Body
//   From: where it came from
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {config, root} from './config.mjs'
import {HubError, need, text, write} from './files.mjs'

const file = path.join(root, config().rules)
const heading = '# Project rules\n\nEvery agent reads these before it starts, and names the ones that applied in its report. Each rule is a mistake that was already caught once. Keep the list short: when new feedback fits a rule, sharpen that rule instead of adding another.\n'
const raw = () => fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : heading
const hash = body => createHash('sha256').update(body).digest('hex').slice(0, 16)

function parse(body) {
  const first = body.search(/^## /m)
  const intro = first < 0 ? body : body.slice(0, first)
  const rules = []
  for (const part of first < 0 ? [] : body.slice(first).split(/^## /m).slice(1)) {
    const [group, ...rest] = part.split('\n')
    const blocks = rest.join('\n').split(/^### /m)
    for (const block of blocks.slice(1)) {
      const [title, ...lines] = block.split('\n')
      const match = title.match(/^R(\d+)\.\s*(.+)$/)
      if (!match) continue
      const from = lines.findLast(l => l.startsWith('From: '))
      rules.push({number: Number(match[1]), title: match[2].trim(), group: group.trim(), body: lines.filter(l => l !== from).join('\n').trim(), from: from?.slice(6).trim() || ''})
    }
  }
  return {intro, rules}
}
function print({intro, rules}) {
  const groups = [...new Set(rules.map(r => r.group))]
  return intro.trimEnd() + '\n' + groups.map(g => `\n## ${g}\n` + rules.filter(r => r.group === g).sort((a, b) => a.number - b.number)
    .map(r => `\n### R${r.number}. ${r.title}\n\n${r.body}\n${r.from ? `\nFrom: ${r.from}\n` : ''}`).join('')).join('')
}

// Text that does not belong to a rule would be gone after a save.
function stray(body) {
  const kept = new Set(print(parse(body)).split('\n').map(l => l.trim()))
  return body.split('\n').map(l => l.trim()).find(l => l && !kept.has(l))
}

export function rules() {
  const body = raw(), agents = path.join(root, 'AGENTS.md')
  return {...parse(body), revision: hash(body), agents: fs.existsSync(agents) ? fs.readFileSync(agents, 'utf8') : ''}
}

export function saveRule({revision, rule, remove}) {
  const body = raw(), data = parse(body)
  if (revision !== undefined && revision !== hash(body)) throw new HubError(409, 'The rules changed since you opened them. Look again, then repeat that.')
  const lost = stray(body)
  need(!lost, 'Saving here would remove "' + lost?.slice(0, 80) + '" from ' + config().rules + ', because it is not part of a rule. Move it into a rule or above the first group, or change the file by hand.', 409)
  const clean = value => text(value, 4000).replace(/^#+\s/gm, '').replace(/^From: /gm, 'From ')
  const old = data.rules.find(r => r.number === Number(rule?.number))
  if (remove) {
    need(old, 'That rule is not here any more', 404)
    data.rules = data.rules.filter(r => r !== old)
  } else {
    const line = value => clean(value).replace(/\s+/g, ' ')
    const next = {number: old?.number || Math.max(0, ...data.rules.map(r => r.number)) + 1, title: line(rule?.title).replace(/\.$/, ''), group: line(rule?.group) || 'General', body: clean(rule?.body), from: line(rule?.from)}
    need(next.title, 'Give the rule a short title')
    need(next.body, 'Say what the rule asks for')
    data.rules = old ? data.rules.map(r => r === old ? next : r) : [...data.rules, next]
  }
  write(file, print(data))
  return rules()
}
