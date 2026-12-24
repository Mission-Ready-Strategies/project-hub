import {Component} from 'react'
import {CircleAlert, RotateCw} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Empty, EmptyHeader, EmptyMedia, EmptyTitle} from '@/components/ui/empty'
import {forget} from '@/hooks/use-live'
import {TopBar} from './top-bar'

// A page that breaks takes only itself down: the menu and the way to every other page stay.
// `quiet` is for a window: `onBreak` closes it, and with `open` changed it starts again.
export class Net extends Component {
  state = {broken: false}
  static getDerivedStateFromError = () => ({broken: true})
  componentDidCatch() { forget(); this.props.onBreak?.() }
  componentDidUpdate(was) { if (this.state.broken && was.open !== this.props.open) this.setState({broken: false}) }
  render() {
    if (!this.state.broken) return this.props.children
    if (this.props.quiet) return null
    return <>
      <TopBar crumbs={[[this.props.title]]}/>
      <Empty role="alert" className="flex-1">
        <EmptyHeader>
          <EmptyMedia><CircleAlert className="size-6 text-destructive"/></EmptyMedia>
          <EmptyTitle>This page could not be drawn</EmptyTitle>
        </EmptyHeader>
        <Button variant="outline" className="max-sm:h-11" onClick={() => this.setState({broken: false})}><RotateCw/>Try again</Button>
      </Empty>
    </>
  }
}
