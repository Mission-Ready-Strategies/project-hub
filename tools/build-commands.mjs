// What "node tools/hub.mjs build ..." can do: the planned builds, in the order they go out.
export const buildHelp = `  build list                                the builds in the order they go out: what is left, the steps and what was left out
  build add "Desk lamp + Job board"         put a build in line, named after what is in it; at most three wait
  build rename <build> "name"
  build move <build> --before <build>|end   its place in line: only when the lead asks for it, like the next two
  build merge <build> --into <build>        make two waiting builds one (--name "new name"; --why when a list is locked)
  build unmerge <build>                     two builds again, until something in it changes
  build item <build> "name"                 put one piece in its list, never a whole goal; on a locked list say --why "reason"
  build item <build>/<item> ...             change --name, --who us, --who you --link <what to open>, --tracker <id>,<id>|none,
                                            --milestone <id>|none, --alone yes|no (checked alone first) or --before <item>|end
  build item <build>/<item> --to <build>    move it to another build that waits; --why after its review or on a locked list
  build stage <build>/<item> <stage>        not-started|building|review|in-build|ready, own-check when it is checked alone
                                            first, or blocked --why "what blocks it"
  build check <build> "name"                add a step before the first place it goes, or with --step live before the second;
                                            one for the owner: --who you with --for or --link
  build check <build>/<check> waiting --for "text"     the owner can't do it yet, and what it waits for
  build check <build>/<check> ready --link <what>      the owner can do it now: the id of a piece in review, a page or an address
  build check <build>/<check> done|open|remove         tick the owner's own steps only when they did them
  build check <build>/<check> rename "name"
  build drop <build>/<item> --goes "where"  take it out; after its review or on a locked list say --why "reason"
  build drop <build> "name" --goes "where"  note something that was left out from the start
  build line <build>/<item> add --section additions|changes|fixes "text"    a line of the update message
  build line <build> add --section test|known "text"                        what to test, or a known issue
  build line <build>[/<item>] change <number> "text" [--section ..]         or: remove <number>
  build message <build> --on test|live      print the update message, for testers or for everyone; the hub never posts it
  build publish <build> --on test|live --version 1.4.0 [--date 2026-01-31]  it went out. On test it takes in the build that
                                            was there; --apart keeps the two apart, only when the owner says so
  build reopen <build>                      its last step did not happen after all
  Only the owner locks or unlocks a list, on the page.`

const api = '/api/planned-builds'
const list = value => value === undefined ? undefined : value === 'none' ? [] : value.split(/[\s,]+/).filter(Boolean)
const orNone = value => value === 'none' ? '' : value
const orEnd = value => value === 'end' ? '' : value.split('/').at(-1)
const given = fields => Object.values(fields).some(value => value !== undefined)

function printed({list: builds, names}) {
  const out = [], say = line => out.push(line), on = (name, {version, at}) => `on ${name} ${at}, version ${version}`
  const lines = ({lines}) => lines.forEach((l, n) => say(`    line ${n + 1}, ${l.section}: ${l.text}`))
  for (const b of builds) {
    if (b.step === 'merged') { say(`${b.id}  ${b.name}: merged into ${b.intoName || 'a build that was deleted'}`); continue }
    const where = [b.number === 1 ? '1, goes out next' : b.number || '', ['planning', 'building'].includes(b.step) && b.step, b.test && on(names.test, b.test), b.live && on(names.live, b.live), b.date && (b.late ? 'LATE, was due ' : 'target ') + b.date, b.lock && 'list locked']
    say(`${b.id}  ${b.name} (${where.filter(Boolean).join(', ')}): ${b.counted.n} of ${b.total} ${b.counted.word}${b.over ? `; ${b.total} items, more than the usual ${b.over}` : ''}${b.scope ? `; ${b.scope.planned} planned, ${b.scope.added} added later, ${b.scope.out} taken out` : ''}`)
    for (const i of b.items) {
      say(`  ${b.id}/${i.id}  ${i.name} (${i.stage}${i.blocked && ': ' + i.blocked}, ${i.turn === 'you' ? "the owner's turn: " + i.link : 'our turn'}${i.alone ? ', checked alone first' : ''})${i.late ? ', added later: ' + i.late.why : ''}`)
      for (const t of i.tracker) say(`    ${t.id} ${t.title ? t.title + ' (' + t.status + ')' : 'is not in the tracker any more'}`)
      lines(i)
      if (i.differs) say(i.differs === 'done' ? '    the tracker says it is done, but this is not in the build yet' : '    this is ready, but the tracker does not say it is done')
    }
    lines(b)
    for (const [name, checks] of [[names.test, b.checks], [names.live, b.liveChecks]]) {
      if (checks.length) say(`  before it goes to ${name}:`)
      for (const c of checks) say(`  [${c.done ? 'x' : ' '}] ${b.id}/${c.id}  ${c.name}${c.auto ? ' (ticks itself)' : ''}${c.who !== 'you' ? '' : c.done ? " (the owner's)" : c.turn === 'you' ? " (the owner's, ready: " + c.link + ')' : " (the owner's, waiting: " + c.waits + ')'}`)
    }
    if (b.along.length) say(`  goes to ${names.live} with it: ${b.along.map(a => a.name).join(', ')}`)
    for (const o of b.out) say(`  not in this build: ${o.name}, instead: ${o.goes}${o.why ? ', why: ' + o.why : ''}`)
  }
  return out.join('\n') || 'No builds yet.'
}

// `ask` talks to the hub, `call` does too and answers --json by itself, `must` stops with a message when something is missing.
export function buildCommands({ask, call, say, must, options, rest}) {
  // A build by its id, or by one it had before.
  const buildIn = (all, id) => must(all.find(b => b.id === id && b.step !== 'merged') || all.find(b => b.was?.includes(id)), 'There is no build ' + id)
  async function change(target, kind, body) {
    const [build, id] = target.split('/'), {revision, list: all} = await ask(api)
    // The id of a step says which of the two lists it is in.
    if (kind === 'checks' && id && buildIn(all, build).liveChecks.some(c => c.id === id)) kind = 'liveChecks'
    return ask(api, {revision, build, list: kind, id, ...body})
  }
  const whole = how => async () => { await change(must(rest[0], `Usage: build ${how} <build>`), undefined, {action: how}) }
  function itemFields() {
    must(['yes', 'no', undefined].includes(options.alone), 'Say yes or no after --alone')
    return {alone: options.alone && options.alone === 'yes', name: options.name, who: options.who, link: options.link, stage: options.stage, tracker: list(options.tracker), milestone: orNone(options.milestone)}
  }
  return {
    async list() { say(printed(await call(api))) },
    async add() { say('Added ' + (await change('', undefined, {action: 'add', name: must(rest[0], 'Usage: build add "Desk lamp + Job board"'), date: options.date})).id) },
    async rename() { const [id, name] = rest; must(name, 'Usage: build rename <build> "name"'); await change(id, undefined, {action: 'set', name}); say('Saved.') },
    async move() { const {before} = options; must(rest[0] && before, 'Usage: build move <build> --before <build>|end'); await change(rest[0], undefined, {action: 'move', before: orEnd(before)}); say('Saved.') },
    async merge() {
      must(rest[0] && options.into, 'Usage: build merge <build> --into <build> [--name "new name"]')
      const {id, list: all} = await change(rest[0], undefined, {action: 'merge', to: options.into, name: options.name, reason: options.why})
      say(`Merged into ${id}, now called ${buildIn(all, id).name}. "build unmerge ${rest[0]}" takes it back until something in it changes.`)
    },
    async unmerge() { await whole('unmerge')(); say('Two builds again.') },
    async item() {
      const [target, name] = rest, fields = itemFields()
      must(name || target?.includes('/'), 'Usage: build item <build> "name", or build item <build>/<item> --who us')
      must(!name || !target.includes('/'), 'That item is in the list already. Its new name goes after --name: build item ' + target + ' --name "' + name + '"')
      if (options.to) { await change(target, 'items', {action: 'drop', to: options.to, reason: options.why}); return say('Moved to ' + options.to + '.') }
      if (name) return say(`Added ${target}/${(await change(target, 'items', {...fields, action: 'add', name, blocked: options.blocked, reason: options.why})).id}`)
      must(given(fields) || options.before, 'Say what to change, such as --who us')
      if (given(fields)) await change(target, 'items', {action: 'set', ...fields})
      if (options.before) await change(target, 'items', {action: 'move', before: orEnd(options.before)})
      say('Saved.')
    },
    async stage() {
      const [target, stage] = rest
      must(stage && target.includes('/'), 'Usage: build stage <build>/<item> building')
      await change(target, 'items', {action: 'set', stage, blocked: stage === 'blocked' ? options.why : undefined})
      say(target + ' is ' + stage + '.')
    },
    async check() {
      const [target, word, named] = rest
      must(word, 'Usage: build check <build> "name", or build check <build>/<check> done')
      if (!target.includes('/')) return say(`Added ${target}/${(await change(target, options.step === 'live' ? 'liveChecks' : 'checks', {action: 'add', name: word, who: options.who, waits: options.for, link: options.link})).id}`)
      const how = {
        done: () => ({done: true}), open: () => ({done: false}), rename: () => ({name: must(named, 'Say the new name')}), remove: () => ({action: 'remove'}),
        ready: () => ({who: 'you', link: must(options.link, 'Say what the owner opens: --link <id, page or address>')}), waiting: () => ({who: 'you', waits: must(options.for, 'Say what it waits for: --for "its pictures"')}),
      }[word]
      await change(target, 'checks', {action: 'set', ...must(how, 'Say done, open, ready, waiting, rename or remove after it')()})
      say('Saved.')
    },
    async drop() {
      const [target, name] = rest, {goes, why: reason} = options
      must(name || target?.includes('/'), 'Usage: build drop <build>/<item> --goes "the build after"')
      must(!name || !target.includes('/'), 'Say either the item, or the build and the name of something that was never in its list')
      if (name) await change(target, 'out', {action: 'add', name, goes: must(goes, 'Say where it goes instead: --goes "the build after"'), tracker: list(options.tracker)})
      else await change(target, 'items', {action: 'drop', goes, reason})
      say('Not in this build.')
    },
    async line() {
      const [target, verb, first, second] = rest, how = 'Usage: build line <build>/<item> add --section fixes "text", or change|remove <number>'
      must(target && ['add', 'change', 'remove'].includes(verb), how)
      const [id, of = ''] = target.split('/'), {revision, list: all} = await ask(api), build = buildIn(all, id)
      const owner = must(of ? build.items.find(i => i.id === of) : build, 'There is no item ' + target)
      const send = body => ask(api, {revision, build: id, list: 'lines', of, section: options.section, ...body})
      let out
      if (verb === 'add') out = await send({action: 'add', text: must(first, how), section: must(options.section, how)})
      else {
        const line = must(owner.lines[first - 1], 'There is no line ' + first + ' there. "build list" shows the numbers.')
        must(verb === 'remove' || second || options.section, how)
        out = await send({id: line.id, ...(verb === 'remove' ? {action: 'remove'} : {action: 'set', text: second})})
      }
      say('Saved.')
      for (const l of buildIn(out.list, id).messages[build.test ? 'live' : 'test'].lines) if (l.of === of && !l.from) for (const w of l.warnings) say(`  ${l.text}: ${w}`)
    },
    async message() {
      const how = 'Usage: build message <build> --on test|live', on = must(['test', 'live'].includes(options.on) && options.on, how)
      say(must(buildIn((await call(api)).list, must(rest[0], how)).messages[on].text, 'Nothing is in the message yet: a line joins once its item is in the build.'))
    },
    async reopen() { await whole('reopen')(); say('Its last step is taken back.') },
    async publish() {
      const how = 'Usage: build publish <build> --on test|live --version 1.4.0', id = must(rest[0], how), on = must(options.on, how), version = must(options.version, how)
      const {names} = await change(id, undefined, {action: 'publish', on, version, at: options.date, ...(options.apart && {apart: true})})
      say(`${id} is on ${names[on]} as version ${version}.`)
    },
  }
}
