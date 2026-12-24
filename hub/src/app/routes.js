import {Blocks, Bot, Box, ClipboardList, Eye, Files, Images, LayoutDashboard, MessageSquareText, Milestone, MonitorPlay, MonitorSmartphone, PackageCheck, Ruler, Target, Volume2} from 'lucide-react'
import * as own from '@/own'

const {moved: ownMoves, pages: ownPages, titles = {}, words: ownWords = {}, main: ownMain, short = {}} = own

export const navigation = [
  ['Work', [
    ['', 'Overview', LayoutDashboard],
    ['agents', 'Agents', Bot],
    ['goals', 'Goals', Target],
    ['milestones', 'Milestones', Milestone],
    ['planned-builds', 'Builds', PackageCheck],
    ['tracker', 'Tracker', ClipboardList],
    ['builds', 'Blender builds', Blocks],
  ]],
  ['Review', [
    ['assets', 'Asset review', Box],
    ['playground', 'UI playground', MonitorPlay],
    ['store-art', 'Store art', Images],
    ['sounds', 'Sounds', Volume2],
    ['eyes', 'Agent eyes', Eye],
    ['mockups', 'Mockups', MonitorSmartphone],
    ['notes', 'Notes', MessageSquareText],
  ]],
  ['Reference', [
    ['rules', 'Rules', Ruler],
    ['documents', 'Documents', Files],
  ]],
]
for (const p of ownPages) {
  // A project's own page takes the place of the shared one with the same address.
  const shared = navigation.flatMap(([, links]) => links).find(([id]) => id === p.id)
  if (shared) { shared.splice(1, 2, p.title, p.icon); continue }
  const links = navigation.find(([section]) => section === p.section)?.[1] || navigation.at(-1)[1], at = links.findIndex(([id]) => id === p.after)
  links.splice(at < 0 ? links.length : at + 1, 0, [p.id, p.title, p.icon])
}

export const pages = navigation.flatMap(([, links]) => links)
// What a project calls a page that holds more there than elsewhere.
for (const link of pages) link[1] = titles[link[0]] || link[1]

const linkOf = id => pages.find(([key]) => key === id)
// The few pages someone opens every day. They stand first in the menu, and under the thumb on a phone.
export const main = (ownMain || ['', 'agents', 'goals', 'tracker']).map(linkOf).filter(Boolean)
// The rest, by what it is about.
export const rest = navigation.map(([group, links]) => [group, links.filter(l => !main.includes(l))]).filter(([, links]) => links.length)
// What the narrow bar on a phone calls a page with a long name.
export {short}

// Other words people look for a page with.
export const words = {
  '': 'home start today status', agents: 'who is working running queue briefs claude chatgpt', goals: 'plan milestones progress', milestones: 'plan goals progress steps',
  tracker: 'tasks work items to do list bugs ideas', builds: 'blender line queue', 'planned-builds': 'next version release publish update message discord post', assets: 'models approve pictures', playground: 'screens interface try', mockups: 'designs drawings screens',
  'store-art': 'icon thumbnails pictures ads', sounds: 'music songs audio', eyes: 'screenshots what agents see', notes: 'comments marks', rules: 'how we work', documents: 'files plans research design reports checks readme rules', ...ownWords,
}

// Old addresses still open: from bookmarks, documents and messages.
const moved = {feedback: 'notes', ...ownMoves}

// Whether an address is one of the hub's own pages.
export function isPage(path) {
  const page = path.slice(1).split('/')[0]
  return !!linkOf(page) || page in moved
}

export function currentRoute() {
  let path = location.pathname.slice(1)
  const part = location.hash && moved[path + location.hash]
  const to = part || !pages.some(([key]) => key === path) && moved[path]
  if (to) {
    history.replaceState(null, '', '/' + to + location.search + (part ? '' : location.hash))
    path = to
  }
  const [page = '', ...rest] = path.split('/')
  const slug = rest.length && rest[0] ? decodeURIComponent(rest.join('/')) : undefined
  const link = linkOf(page) || pages[0]
  return {page: link[0], daily: main.includes(link), slug, title: link[1], section: navigation.find(([, links]) => links.includes(link))[0]}
}

// Pages with a stage: the navigation starts closed there to give it the room.
export const stagePages = new Set(['assets', 'playground', 'mockups', ...ownPages.filter(p => p.stage).map(p => p.id)])
