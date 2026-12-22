// The pages only this project has. Everything else in hub/src is the same in every
// project that uses the hub, so a fix there can be copied over. Colors are beside
// this file in palette.css, and server/own is the same thing for the server.
//
// A page: {id: 'map', title: 'Map', icon: Map, section: 'Review', after: 'mockups',
//   screen: MapPage, stage: true}. `after` is the page it follows in the menu;
//   `stage` starts the menu closed, for a page that needs the room.
// Name its id in server/own/index.mjs too, so the address opens.
export const pages = []

// Addresses that moved: {'old-page': 'documents/plan'}.
export const moved = {}
