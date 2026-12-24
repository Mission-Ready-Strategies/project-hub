// What only this project has. Everything else in hub/src is the same in every project
// that uses the hub, so a fix there can be copied over. Colors and letters are beside
// this file in palette.css, and server/own is the same thing for the server.
//
// `pages` and `moved` have to be here. Everything below them is optional.
//
//   main            the pages of every day, first in the menu and under the thumb on a
//                   phone: ['', 'agents', 'goals', 'tracker'], three to five of them
//   titles          other names for shared pages: {tracker: 'Backlog'}
//   short           a shorter name for the bar on a phone: {'planned-builds': 'Builds'}
//   words           other words the search finds a page with: {map: 'places streets'}
//   statuses        a status only your pages use: {Moving: [Activity, 'text-positive']}
//   documentGroups  headings for many documents: [['Plans', ['roadmap', 'budget']]]
//   documentsFirst  what stands on top there: {'start/README': ['The project', 'What it is']}
//   movedDocuments  documents with a new name: {'old-plan': 'plan'}
//   useNeeds        a hook that gets what needs the owner, {needs, pieces}, and gives it
//                   back with something of your own in it
//   useWaits        a hook that counts what waits on your own pages: {map: 3}
//   OverviewTop     a line above the Overview, for something that is wrong
//   OverviewPart    a part of the Overview, such as your numbers
//   GoalProof       what stands under a goal, such as the number it is about: ({goal})

// A page: {id: 'map', title: 'Map', icon: Map, section: 'Review', after: 'mockups',
//   screen: MapPage, stage: true}. `after` is the page it follows in the menu;
//   `stage` starts the menu closed, for a page that needs the room. A page with the id
//   of a shared one takes its place.
// Name a new id in server/own/index.mjs too, so the address opens.
export const pages = []

// Addresses that moved: {'old-page': 'documents/plan'}.
export const moved = {}
