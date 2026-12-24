import {createContext, useContext, useState} from 'react'
import {useLive} from '@/hooks/use-live'
import {postJson} from '@/lib/api'
import {RecordEditor} from '@/components/record-editor'

const ProjectContext = createContext(null)
export const useProject = () => useContext(ProjectContext)

// The tracker, the documents and the one shared editor.
export function ProjectProvider({children}) {
  const {data, error, send, refresh, take} = useLive('/api/project', 10000)
  const [spec, setSpec] = useState(null)
  function edit(collection, record = {kind: 'Task', status: 'Queued'}) {
    if (data) setSpec({collection, record, revision: record.revision || data.revisions[collection]})
  }
  async function commit(body) {
    const result = await postJson('/api/project', body)
    take(result)
    return result
  }
  return <ProjectContext.Provider value={{data, error: data ? '' : error, edit, send, refresh}}>
    {children}
    {spec && data && <RecordEditor spec={spec} data={data} commit={commit} close={() => setSpec(null)}/>}
  </ProjectContext.Provider>
}
