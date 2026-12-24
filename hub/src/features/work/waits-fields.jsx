import {longest} from './waits'

const nobody = {waitsFor: '', step: '', link: ''}, waitsIn = record => ({waitsFor: record.waitsFor, step: record.step, link: record.link})
const over = (status, record) => status === 'Done' || status === 'In progress' && record.status !== 'In progress'

// For the editor: what else changes when a task gets another status. Work that starts or is done waits for nobody, and
// going back brings back what stood there. The server does the same.
export function withStatus(value, status, record) {
  const waits = value.waitsFor && over(status, record) ? nobody : !value.waitsFor && over(value.status, record) && !over(status, record) && record.waitsFor ? waitsIn(record) : {}
  return {...value, status, ...waits}
}

// Who a task waits for, and under it the one thing to do there. `text` and `choice` are the editor's own fields. Somebody
// who is no longer in the settings stays a choice while the task still names them.
export function waitsFields({value, setValue, record, text, choice, waiters, reviewer}) {
  if (['Goal', 'Milestone'].includes(value.kind) || value.status === 'Done') return null
  const people = record.waitsFor && !waiters.includes(record.waitsFor) ? [...waiters, record.waitsFor] : waiters
  const pick = who => setValue(v => ({...v, ...who === 'none' ? nobody : who === record.waitsFor ? waitsIn(record) : {...nobody, waitsFor: who}}))
  return <>
    {choice('waitsFor', 'Waits for', [['none', 'Nobody'], ...people.map(who => [who, who === reviewer ? 'You' : who])], pick)}
    {value.waitsFor && <>
      {text('step', value.waitsFor === reviewer ? 'What you have to do' : 'What has to happen', {required: value.waitsFor === reviewer, maxLength: longest})}
      {text('link', 'Where to do it', {placeholder: 'https:// or a page here, such as /assets', maxLength: 400, inputMode: 'url', autoCapitalize: 'none', spellCheck: false})}
    </>}
  </>
}
