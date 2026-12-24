import {Blocks, Bot, Box, ClipboardList, Eye, Files, Images, LayoutDashboard, MessageSquareText, Milestone, MonitorPlay, MonitorSmartphone, PackageCheck, Ruler, Target, Volume2} from 'lucide-react'
import {moved as ownMoves, pages as ownPages} from '@/own'

export const navigation = [
  ['Work', [
    ['', 'Overview', LayoutDashboard],
    ['agents', 'Agents', Bot],
    ['goals', 'Goals', Target],
    ['milestones', 'Milestones', Milestone],
    ['tracker', 'Tracker', ClipboardList],
    ['planned-builds', 'Builds', PackageCheck],
    ['builds', 'Blender builds', Blocks],
  ]],
  ['Review', [
    ['assets', 'Asset review', Box],
    ['playground', 'UI playground', MonitorPlay],
    ['mockups', 'Mockups', MonitorSmartphone],
    ['store-art', 'Store art', Images],
    ['sounds', 'Sounds', Volume2],
    ['eyes', 'Agent eyes', Eye],
    ['notes', 'Notes', MessageSquareText],
  ]],
  ['Reference', [
    ['rules', 'Rules', Ruler],
    ['documents', 'Documents', Files],
  ]],
]
for (const p of ownPages) {
  const links = navigation.find(([section]) => section === p.section)?.[1] || navigation.at(-1)[1], at = links.findIndex(([id]) => id === p.after)
  links.splice(at < 0 ? links.length : at + 1, 0, [p.id, p.title, p.icon])
}

export const pages = navigation.flatMap(([, links]) => links)

// Old addresses still open: from bookmarks, documents and messages.
const moved = {feedback: 'notes', ...ownMoves}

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
  const link = pages.find(([key]) => key === page) || pages[0]
  return {page: link[0], slug, title: link[1], section: navigation.find(([, links]) => links.includes(link))[0]}
}

// Pages that change what they show without starting over, so their search and place stay.
export const steadyPages = new Set(['mockups'])

// Pages with a stage: the navigation starts closed there to give it the room.
export const stagePages = new Set(['assets', 'playground', 'mockups', ...ownPages.filter(p => p.stage).map(p => p.id)])
