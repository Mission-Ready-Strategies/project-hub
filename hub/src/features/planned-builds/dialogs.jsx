import {Hand, Users} from 'lucide-react'
import {useProject} from '@/app/project'
import {FormDialog} from '@/components/form-dialog'
import {ConfirmDialog} from '@/components/prompt-dialog'
import {TrackerPicks} from '@/features/work/tracker-picks'
import {plural} from '@/lib/format'
import {forBuild, isPlanned, sections, stagesFor} from './words'

const nameField = {key: 'name', label: 'Name', max: 120, missing: 'Give it a name.'}
const whoField = {key: 'who', label: 'Who acts next', items: [['us', 'Us', Users], ['you', 'You', Hand]], half: true}
// What the owner opens, so that it is their turn.
const linkField = {key: 'link', label: 'What to open', max: 400, missing: 'Say what to open. Without it, it is not your turn yet.', help: 'The id of an asset or a mockup, such as toolbox or mockup/job-board.html, or an address.'}
const trackerField = {key: 'tracker', label: 'Tracker items (optional)', control: TrackerPicks, empty: []}
const dateField = {key: 'date', label: 'Target date (optional)', type: 'date', half: true}
// Tracker items are chosen by their id.
const withIds = item => item && {...item, tracker: item.tracker.map(i => i.id)}
const yours = form => form.who === 'you'
const reasonField = help => ({key: 'reason', label: 'Why', rows: 2, max: 300, missing: 'Say why, in a few words.', help})
const lockedHelp = 'The list is locked, so this is written down with today\'s date.'

export const BuildDialog = ({item, names, ...props}) => <FormDialog item={item} title={item ? 'Edit build' : 'Add a build'} confirm={item ? 'Save' : 'Add build'}
  description={`A few finished pieces that go out together. It waits in line, goes to ${names.test}, and then to ${names.live}.`}
  fields={[{...nameField, help: 'What is in it, such as Desk lamp + Job board. Two or three main things, with + between them.'}, dateField]} {...props}/>

export const DeleteDialog = ({build, builds, page, close}) => <ConfirmDialog title={'Delete ' + build.name + '?'} description="Everything in it goes with it: its list, its steps and its message lines. You can undo it until you close the message about it or leave the page."
  confirm="Delete build" close={close} back={build.id + '-menu'} onConfirm={() => page.remove({build: build.id}, build, builds)}/>

// `stage` opens it for that stage: choosing Blocked in the list asks what blocks it.
export function ItemDialog({item, build, ...props}) {
  const {data} = useProject(), titleOf = id => data.items.find(i => i.id === id)?.title, milestones = data.items.filter(i => i.kind === 'Milestone')
  const late = !item && build.lock
  const alone = form => form.alone === 'yes', stage = {key: 'stage', label: 'Stage', half: true}
  const fields = [nameField, {key: 'alone', label: 'Its check', items: [['no', 'With the rest of the build'], ['yes', 'Alone first']], half: true},
    {...stage, items: stagesFor({stage: item?.stage}), when: form => !alone(form)}, {...stage, items: stagesFor({alone: true}), when: alone}, whoField, {...linkField, when: yours},
    {key: 'blocked', label: 'What blocks it', rows: 2, max: 300, missing: 'Say what blocks it.', when: form => form.stage === 'blocked'}, trackerField,
    // A menu can't hold an empty choice, so "none" stands for it.
    milestones.length > 0 && {key: 'milestone', label: 'Milestone (optional)', items: [['none', 'No milestone'], ...milestones.map(m => [m.id, [titleOf(m.parent), m.title].filter(Boolean).join(': ')])]}, late && reasonField(lockedHelp)].filter(Boolean)
  return <FormDialog item={item && {...withIds(item), milestone: item.milestone?.id || 'none', alone: item.alone ? 'yes' : 'no'}} fields={fields} title={item ? 'Edit item' : 'Add to ' + build.name} confirm={item ? 'Save' : 'Add item'}
    description="One piece that can go out by itself. Bigger work stays in Goals, and its milestones come here one at a time." {...props} save={({milestone, alone, ...fields}) => props.save({...fields, ...(milestone && {milestone: milestone === 'none' ? '' : milestone}), ...(alone && {alone: alone === 'yes'})})}/>
}
export const BlockedDialog = ({item, ...props}) => <FormDialog title="Mark it blocked" description={item.name} confirm="Mark blocked" fields={[{key: 'blocked', label: 'What blocks it', rows: 2, max: 300, missing: 'Say what blocks it.'}]} {...props}/>

export const CheckDialog = ({item, build, before, ...props}) => <FormDialog item={item && {...item, now: item.link ? 'yes' : 'no'}} title={item ? 'Edit step' : 'Add a step'} confirm={item ? 'Save' : 'Add step'}
  description={'Something to do before ' + build.name + ' goes to ' + before + ' that is not one of the things in it. Publishing comes after these steps, so it is not one of them.'} {...props}
  fields={[nameField, {...whoField, label: 'Who does it'}, {key: 'now', label: 'Can you do it now?', items: [['no', 'Waiting on us'], ['yes', 'Ready for you']], half: true, when: yours},
    {key: 'waits', label: 'What it waits for', max: 200, missing: 'Say what it waits for, in a few words.', when: form => yours(form) && form.now === 'no'}, {...linkField, when: form => yours(form) && form.now === 'yes'}]}
  save={({now: _, ...fields}) => props.save(fields)}/>

export const OutDialog = ({item, build, ...props}) => <FormDialog item={withIds(item)} title={item ? 'Edit' : 'Add something left out'} confirm={item ? 'Save' : 'Add'} description={'Something you decided not to put in ' + build.name + '.'}
  fields={[nameField, {key: 'goes', label: 'Where it goes instead', max: 120, missing: 'Say where it goes instead.', help: 'Such as: after its own test round.'}, trackerField]} {...props}/>

// Out of this build: into another one, or left out with a word on where it goes. After its review that needs a reason too.
export function DropDialog({item, build, builds, save, ...props}) {
  const others = builds.filter(b => b.id !== build.id && isPlanned(b)), locked = form => build.lock || others.find(b => b.id === form.to)?.lock
  return <FormDialog title={'Out of ' + build.name} description={item.name} confirm="Take it out" save={({to, ...fields}) => save({...fields, to: to === 'none' ? '' : to})} fields={[
    others.length > 0 && {key: 'to', label: 'Move it to', items: [['none', 'No build yet'], ...others.map(b => [b.id, b.name])]},
    {key: 'goes', label: 'Where it goes instead', max: 120, missing: 'Say where it goes instead.', help: 'Such as: after its own test round.', when: form => !form.to || form.to === 'none'},
    {...reasonField(build.lock ? lockedHelp : item.pastReview ? 'Such as: it broke when everything was tried together.' : 'That list is locked, so this is written down there.'), when: form => item.pastReview || locked(form)},
  ].filter(Boolean)} {...props}/>
}
export const IncludeDialog = ({item, build, ...props}) => <FormDialog title={'Put it in ' + build.name} description={item.name} confirm="Put it in" fields={[reasonField(lockedHelp)]} {...props}/>

// A line of the update message. A new one says which item it is about, unless it was asked for from that item (`about`).
export function LineDialog({item, about, build, ...props}) {
  const whole = item && forBuild(item.section), own = item ? sections.filter(([id]) => forBuild(id) === whole) : sections.filter(([id]) => forBuild(id) ? !about && isPlanned(build) : about || build.total)
  return <FormDialog item={item} title={item ? 'Edit line' : 'Add a line'} confirm={item ? 'Save' : 'Add line'} description={about ? about.name : 'One line of the update messages of ' + build.name + '.'} fields={[
    {key: 'section', label: 'Section', items: own, half: true},
    !item && !about && build.total > 0 && {key: 'of', label: 'About', items: build.items.map(i => [i.id, i.name]), half: true, when: form => !forBuild(form.section)},
    {key: 'text', label: 'Line', rows: 2, max: 200, missing: 'Write the line.', help: 'One plain fact in at most 80 characters, no emoji. A fix starts with "Fixed".'},
  ].filter(Boolean)} {...props}/>
}

const today = () => new Date().toLocaleDateString('sv-SE') // as year-month-day
export const PublishDialog = ({build, on, names, ...props}) => <FormDialog title={`${build.name} is on ${names[on]}`} description={'You publish it yourself. This says when and as which version, and keeps ' + (on === 'test' ? 'its list as testers got it.' : 'it as it went out.')} confirm="Save" start={{at: today()}}
  fields={[{key: 'version', label: 'Version', max: 40, half: true, missing: 'Say which version it became.', help: 'Such as 1.4.0.'}, {key: 'at', label: 'Date', type: 'date', half: true, missing: 'Say on which day it went out.'},
    on === 'test' && build.takes && {key: 'apart', label: `On ${names.test} now: ${build.takes}`, items: [['no', 'Take it in: contents, steps and message'], ['yes', 'Keep it apart, for a rare case that has to stand alone']]}].filter(Boolean)} {...props}/>

// `merge` is what the server says will happen: the same rules do it afterwards.
export function MergeDialog({build, merge: m, ...props}) {
  const what = [`${build.name} goes into ${m.into}, and its links lead there.`, `Together: ${plural(m.items, 'item')}, ${plural(m.checks, 'step')} and ${plural(m.lines, 'message line')}.`,
    m.doubles > 0 && `${plural(m.doubles, 'item was', 'items were')} in both and stays once, as far along as the one that is behind.`,
    m.reopened > 0 && `${plural(m.reopened, 'tick opens', 'ticks open')} again, because a tick only stands where both builds had it.`,
    build.lock && !m.locked && `The list of ${m.into} is not locked, so the list of both isn't either.`, 'You can undo it until something in it changes.'].filter(Boolean).join(' ')
  return <FormDialog title={'Merge into ' + m.into} description={what} confirm="Merge" start={{name: m.name}} fields={[{...nameField, label: 'Name of the build'}, m.needsReason && reasonField(lockedHelp)].filter(Boolean)} {...props}/>
}
