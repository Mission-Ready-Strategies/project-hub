// The project's own part, with nothing where it says nothing. `unkept`: addresses whose answers no browser may keep.
import * as own from './own/index.mjs'
import {lyingBeside} from './shelves.mjs'

export const mine = {start: () => {}, pages: [], get: {}, post: {}, file: () => null, unkept: [], subjects: () => [], agents: () => [], marked: list => list, line: null, sounds: null, playground: null, ...own, get shelves() { return own.shelves || lyingBeside() }}
