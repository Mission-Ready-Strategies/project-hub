---
title: Give the job board an empty state
agent: claude
effort: medium
lane: interface
status: held
---

The job board in `Design/ui/kit.js` shows one line of text when no one is waiting. Give it a proper empty state.

## Build

- Say when the next customer comes, using a countdown the State tab can set. Add the control to `Design/ui/settings.json`.
- Offer one thing to do meanwhile: the Upgrades screen.
- Keep to the colors and spacing already in `Design/ui/kit.css`.

## Done when

It reads well on the small phone and on desktop in the UI playground, and the countdown moves when the State tab changes it.
