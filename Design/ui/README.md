# The UI kit

The UI playground shows `index.html` from this folder on every device in `settings.json` and changes its numbers live. The sample here is a small repair-shop game. Replace it with your own screens; plain HTML, a built React app or anything else that runs in a page works.

## What the page needs

Set `window.playground` with four functions:

| Function | What it does |
| --- | --- |
| `restore(state)` | Show this exact state. `state.screen` is the screen, `state.backdrop` is `{url}` or `{color}`, and the rest are your own numbers. |
| `go(id)` | Show another screen. |
| `edit(patch)` | Change some of the numbers. |
| `activate(id)` | Make an event happen, such as a message. |

When a tap inside the page changes something, tell the hub:

```js
parent.postMessage({source: 'hub-playground', state}, location.origin)
```

## settings.json

| Key | What it holds |
| --- | --- |
| `devices` | Name, `width` and `height` for each. `frame` can be `phone`, `tablet` or `desktop`. |
| `screens` | `id`, `label` and `group` for each screen. |
| `controls` | What the State tab can change: `number`, `slider`, `switch`, `choice` or `text`. |
| `events` | Buttons that call `activate`. |
| `backgrounds` | A picture in this folder, or a `color`. |
| `defaults` | The starting state. Every control needs a value here. |
