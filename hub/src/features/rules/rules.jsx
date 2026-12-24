import {useState} from 'react'
import {Pencil, Plus, Trash2} from 'lucide-react'
import {useReview} from '@/app/review'
import {TopBar} from '@/app/top-bar'
import {Tabs, TabsContent, TabsList, Tool} from '@/components/controls'
import {PageBody, PageHeader, SectionHeader, Toolbar} from '@/components/page'
import {PageState} from '@/components/page-state'
import {ConfirmDialog} from '@/components/prompt-dialog'
import {Prose} from '@/components/prose'
import {SearchInput} from '@/components/search-input'
import {Button} from '@/components/ui/button'
import {Empty, EmptyDescription, EmptyHeader, EmptyTitle} from '@/components/ui/empty'
import {useLive} from '@/hooks/use-live'
import {matches} from '@/lib/format'
import {RuleDialog} from './rule-dialog'

export function Rules() {
  const {files} = useReview()
  const {data, error, act, take} = useLive('/api/rules', 8000)
  const [query, setQuery] = useState(''), [edit, setEdit] = useState(null), [retire, setRetire] = useState(null)
  return <>
    <TopBar crumbs={[['Reference'], ['Rules']]}/>
    <PageState data={data} error={data ? '' : error} label="the rules">{data && (() => {
      const groups = [...new Set(data.rules.map(r => r.group))]
      const shown = data.rules.filter(r => matches(['R' + r.number, r.title, r.body, r.group, r.from], query))
      return <PageBody className="max-w-4xl">
        <PageHeader title="Rules" description="Every agent reads these before it starts and names the ones it used in its report."><Button onClick={() => setEdit({})}><Plus/>New rule</Button></PageHeader>
        <Tabs defaultValue={data.rules.length || !data.agents ? 'rules' : 'agents'}>
          <div className="mb-6"><TabsList label="Rules" items={[{id: 'rules', label: 'Project rules', count: data.rules.length}, {id: 'agents', label: 'How agents work here'}]}/></div>
          <TabsContent value="rules">
            {data.rules.length > 6 && <Toolbar><SearchInput label="Search rules" value={query} onChange={setQuery}/></Toolbar>}
            {shown.length ? groups.filter(g => shown.some(r => r.group === g)).map(group => <section key={group} className="mb-10">
              <SectionHeader title={group}/>
              <ol className="divide-y border-b">
                {shown.filter(r => r.group === group).map(r => <li key={r.number} id={'r' + r.number} className="flex gap-3 py-4 sm:gap-5">
                  <span className="w-8 shrink-0 pt-0.5 font-mono text-sm text-muted-foreground">R{r.number}</span>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-medium wrap-anywhere">{r.title}</h3>
                    <p className="mt-1 max-w-prose text-sm whitespace-pre-line wrap-anywhere">{r.body}</p>
                    {r.from && <p className="mt-1.5 text-xs text-muted-foreground">From {r.from}</p>}
                  </div>
                  <div className="flex shrink-0 items-start gap-1 max-sm:flex-col">
                    <Tool label={'Edit R' + r.number} icon={Pencil} onClick={() => setEdit(r)}/>
                    <Tool label={'Retire R' + r.number} icon={Trash2} onClick={() => setRetire(r)}/>
                  </div>
                </li>)}
              </ol>
            </section>) : <Empty className="border py-12"><EmptyHeader><EmptyTitle>{data.rules.length ? 'No matching rules' : 'No rules yet'}</EmptyTitle>
              {!data.rules.length && <EmptyDescription>When the same feedback comes up twice, make it a rule so it does not come up a third time.</EmptyDescription>}
              <EmptyDescription>{data.rules.length ? 'Try another word.' : 'When the same feedback comes up twice, make it a rule so it does not come up a third time.'}</EmptyDescription></EmptyHeader></Empty>}
          </TabsContent>
          <TabsContent value="agents">{data.agents ? <Prose>{data.agents}</Prose> : <p className="text-muted-foreground">There is no AGENTS.md in this project yet.</p>}</TabsContent>
        </Tabs>
        {edit && <RuleDialog rule={edit} groups={groups} revision={data.revision} onSaved={take} close={() => setEdit(null)}/>}
        {retire && <ConfirmDialog title={'Retire R' + retire.number + '?'} description={'"' + retire.title + '" is taken out of ' + files.rules + '. Agents stop following it.'} confirm="Retire" close={() => setRetire(null)}
          onConfirm={() => act({rule: {number: retire.number}, remove: true, revision: data.revision}, 'R' + retire.number + ' is retired')}/>}
      </PageBody>
    })()}</PageState>
  </>
}
