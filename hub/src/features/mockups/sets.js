import {setsOf} from '@/features/review/sets'

const said = words => words.replace(/[-_]+/g, ' ').replace(/^\S/, c => c.toUpperCase())
// A number in front of a folder is only for sorting.
export const folderSaid = id => said(id.replace(/^\d+[-_ ]+/, ''))
const folderOf = m => m.file.split('/').slice(0, -1).join('/')
// The folder names a screen that has nothing but its sizes in it.
export const mockupSets = list => setsOf(list, m => m.id.replace(/\.[^./]+$/, '')).map(s => ({...s, folder: folderOf(s.main),
  name: s.key.endsWith('/' + folderOf(s.main)) ? said(folderOf(s.main).split('/').pop()) : s.name}))
export const mockupHref = file => '/mockups/' + file.split('/').map(encodeURIComponent).join('/')
