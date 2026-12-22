// The sample game's screens. The hub talks to them through window.playground.
const icons = {
  coin: '<circle cx="12" cy="12" r="9"/><path d="M14.8 9.2c-.6-.9-1.6-1.3-2.8-1.3-1.6 0-2.8.8-2.8 2s1 1.7 2.8 2 2.8.9 2.8 2.1-1.2 2.1-2.8 2.1c-1.3 0-2.3-.5-2.9-1.4M12 6v1.9M12 16.1v1.9"/>',
  jobs: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2.5h6V4M9 10h6M9 14h6"/>',
  up: '<path d="M12 20V5M5.5 11.5L12 5l6.5 6.5"/>',
  box: '<path d="M3 11h18v9H3zM5 11l2-5h10l2 5M10 14h4"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  done: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  now: '<path d="M9 6l6 6-6 6"/>',
  later: '<circle cx="12" cy="12" r="3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  bell: '<path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15zM10 21h4"/>',
}
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`
const safe = value => String(value).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c])
const money = n => '$' + Math.round(n).toLocaleString('en-US')

const steps = ['Unscrew the base', 'Swap the switch', 'Test the bulb', 'Hand it back']
const jobs = [['Desk lamp', 'Flickers when it is moved', 60], ['Radio', 'Only one speaker works', 95], ['Music box', 'Stops after four notes', 140], ['Toaster', 'Will not stay down', 75], ['Wall clock', 'Loses an hour a day', 110], ['Fan', 'Rattles on high', 85]]
const upgrades = [['Second workbench', 'Two jobs at once', 900], ['Magnifier lamp', 'Small parts are easier to see', 350], ['Parts drawer', 'Common parts are always in stock', 1500], ['Shop sign', 'One more customer a day', 2400], ['Soldering station', 'Opens electronics jobs', 4800], ['Coffee corner', 'Customers wait longer', 650]]
const tips = {none: 0, small: 8, big: 25}

let state = {screen: 'floor', cash: 0, waiting: 0, step: 0, tip: 'none', customer: '', late: false}
const screen = document.getElementById('screen'), toasts = document.getElementById('toasts')

const cash = () => `<div class="cash num">${icon('coin')}${money(state.cash)}</div>`
const menu = (title, body) => `<section class="board plate"><header><h1>${title}</h1>${cash()}<button class="close" data-go="floor" aria-label="Close">${icon('close')}</button></header><div class="cards">${body}</div></section>`
const views = {
  floor: () => `<section class="floor">
    <div class="plate cash num">${icon('coin')}${money(state.cash)}</div>
    <nav class="side">
      <button class="plate tab" data-go="jobs">${icon('jobs')}Jobs${state.waiting ? `<span class="badge num">${state.waiting}</span>` : ''}</button>
      <button class="plate tab" data-go="upgrades">${icon('up')}Upgrades</button>
    </nav>
    <article class="order">
      <header><strong>${safe(state.customer)}'s desk lamp</strong><span class="due${state.late ? ' late' : ''}">${icon('clock')}${state.late ? 'Late' : 'Due today'}</span></header>
      <ol class="steps">${steps.map((s, i) => `<li class="${i < state.step ? 'is-done' : i === state.step ? 'is-now' : ''}">${icon(i < state.step ? 'done' : i === state.step ? 'now' : 'later')}${s}</li>`).join('')}</ol>
    </article>
    <button class="act" data-act>${icon(state.step < 4 ? 'box' : 'done')}${state.step < 4 ? 'Open toolbox' : 'Finish job'}</button>
  </section>`,
  jobs: () => menu('Job board', state.waiting ? jobs.slice(0, state.waiting).map(([name, fault, pay]) => `<article class="card"><h2>${name}</h2><p>${fault}</p><div class="foot"><span class="price num">${money(pay)}</span><button class="take" data-go="floor">Take job</button></div></article>`).join('') : '<p class="empty">No one is waiting. The next customer comes in a moment.</p>'),
  upgrades: () => menu('Upgrades', upgrades.map(([name, what, price]) => `<article class="card"><h2>${name}</h2><p>${what}</p><div class="foot"><span class="price num">${money(price)}</span><button class="take" ${price > state.cash ? 'disabled' : `data-buy="${price}"`}>${price > state.cash ? money(price - state.cash) + ' short' : 'Buy'}</button></div></article>`).join('')),
  done: () => { const pay = state.late ? 45 : 60, tip = tips[state.tip]; return `<section class="result"><article class="slip"><h1>Desk lamp</h1><p>${safe(state.customer)}</p><span class="stamp">Fixed</span>
    <dl><div><dt>${state.late ? 'Repair, late' : 'Repair'}</dt><dd>${money(pay)}</dd></div>${tip ? `<div><dt>Tip</dt><dd>${money(tip)}</dd></div>` : ''}<div><dt>Total</dt><dd>${money(pay + tip)}</dd></div></dl>
    <button class="act" data-go="jobs">${icon('jobs')}Next job</button></article></section>` },
}
function draw() { screen.innerHTML = (views[state.screen] || views.floor)() }
function toast(glyph, words) {
  const item = document.createElement('div')
  item.className = 'toast'
  item.innerHTML = icon(glyph) + safe(words)
  toasts.append(item)
  setTimeout(() => item.remove(), 2800)
}
// Tell the hub when something changes in here, so its controls keep up.
const tell = () => parent !== window && parent.postMessage({source: 'hub-playground', state}, location.origin)
function set(patch) { state = {...state, ...patch}; draw(); tell() }

document.addEventListener('click', e => {
  const button = e.target.closest('button')
  if (!button) return
  if (button.dataset.go) set({screen: button.dataset.go})
  if (button.dataset.buy) set({cash: state.cash - Number(button.dataset.buy)})
  if ('act' in button.dataset) state.step < 4 ? set({step: state.step + 1}) : set({screen: 'done'})
})

window.playground = {
  // The whole state at once, and the background behind it.
  restore({backdrop, ...next}) {
    state = {...state, ...next}
    if (backdrop) document.body.style.background = backdrop.url ? `url("${backdrop.url}") center / cover #142a2f` : backdrop.color
    draw()
  },
  go(id) { state.screen = id; draw() },
  edit(patch) { Object.assign(state, patch); draw() },
  activate(event) { event === 'arrive' ? toast('bell', 'A customer is at the counter') : toast('coin', 'Not enough cash') },
}
draw()

// Opened alone, the page starts from the same numbers the playground does.
if (!new URLSearchParams(location.search).has('v')) {
  const {defaults, backgrounds} = await (await fetch('settings.json')).json()
  const backdrop = backgrounds.find(b => b.id === defaults.background)
  window.playground.restore({...defaults, backdrop: {url: backdrop.image, color: backdrop.color}})
}
