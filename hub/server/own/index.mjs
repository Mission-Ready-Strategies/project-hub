// What this project adds to the hub's server. Everything else in hub/ is the same
// in every project that uses the hub, so a fix there can be copied over. Put your
// own code in this folder and in hub/src/own, and leave the rest alone.
//
// Each of these is optional:
//
//   start       what has to begin once the hub is up: () => {}
//   pages       names of pages of your own, such as ['map'] for /map
//   get, post   addresses that answer: {'/api/map': query => ({...})}
//   file        a file on disk for an address of your own: address => path or null
//   subjects    more things to review: () => [{id, name, type: 'page', files, url, picture}]
//   agents      runs your own scripts wrote down: () => [{id, name, who, agent, status, ...}]
//   line        a Blender line of your own: {state(), act(body)}
//   sounds      sounds that are not files in the sounds folder: {list(), play(id)}
//   unkept      addresses whose answers no browser may keep, such as ['/api/sales']
//   marked      says something more about the agents before the page gets them: list => list
//   shelves     documents from other folders, only to read: {ready(), idOf(file), state()}.
//               state() gives {shelves: [{id, title}], items: [{file, shelf, title, notes: []}],
//               sources: [], problems: []}. server/documents.mjs puts them on the page
//   playground  a kit that keeps its settings another way: {ready(), files(), state(), file(path)}
//
// The shape each one gives back is the one of the hub's own: server/builds.mjs,
// server/sounds.mjs, server/playground.mjs and server/agents.mjs.
export const pages = []
