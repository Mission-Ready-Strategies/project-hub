import {Blocks, Bot, Box, ClipboardList, Files, LayoutDashboard, MessageSquareText, Milestone, MonitorPlay, MonitorSmartphone, Ruler, Target} from 'lucide-react'

export const navigation = [
  ['Work', [
    ['', 'Overview', LayoutDashboard],
    ['agents', 'Agents', Bot],
    ['builds', 'Blender builds', Blocks],
    ['tracker', 'Tracker', ClipboardList],
    ['milestones', 'Milestones', Milestone],
    ['goals', 'Goals', Target],
  ]],
  ['Review', [
    ['assets', 'Asset review', Box],
    ['playground', 'UI playground', MonitorPlay],
    ['mockups', 'Mockups', MonitorSmartphone],
    ['feedback', 'Feedback', MessageSquareText],
  ]],
  ['Reference', [
    ['rules', 'Rules', Ruler],
    ['documents', 'Documents', Files],
  ]],
]

export const pages = navigation.flatMap(([, links]) => links)

export function currentRoute() {
  const [page = '', ...rest] = location.pathname.slice(1).split('/')
  const slug = rest.length && rest[0] ? decodeURIComponent(rest.join('/')) : undefined
  const link = pages.find(([key]) => key === page) || pages[0]
  return {page: link[0], slug, title: link[1], section: navigation.find(([, links]) => links.includes(link))[0]}
}

// Pages with a stage: the navigation starts closed there to give it the room.
export const stagePages = new Set(['assets', 'playground', 'mockups'])
