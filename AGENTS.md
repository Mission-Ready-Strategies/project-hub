# Working in this project

This project runs on a hub: a local web page the owner uses to watch agents, review work and leave notes. You work in the same files the hub reads. Start it with `npm start`.

## Before you start

1. Read `Planning/rules.md`. Every rule in it is a mistake that was caught once already.
2. Read the open notes in `Planning/feedback/notes.md` for whatever you are about to change. Open the picture named with a note; it shows the marks.
3. Look at what is already there. Reuse it before you add something new.
4. Before you research something, see whether somebody did: `node tools/hub.mjs doc find "words"`.

## While you work

- **Mark what you take.** `node tools/hub.mjs asset start <id>` shows the owner it is being worked on. Briefs that name an asset do this by themselves.
- **Run Blender through the line.** Use `node tools/blender.mjs --name "What it is" -- <what you would give Blender>`. Add `--big` for a large scene. Never start Blender directly: builds take turns so the computer does not run out of memory. Inside Codex's sandbox on a Mac, the same command hands the build to the hub and waits; the owner allows that once on the Blender page.
- **Other agents are working too.** Touch only the files your work needs. Do not undo changes you did not make. Leave `hub/` and `tools/` alone unless that is the job. If it is, put what only this project needs in `hub/src/own` and `hub/server/own`, so the rest can be kept up to date with the project hub.
- **Assets** live in their own folder under `assets/`, with an `asset.json` that names them. The hub picks up new and changed files by itself.
- **What you found out** goes to `Planning/research/<name>.md`, and what a check said to `Planning/reviews/<name>.md`. Between two `---` at the top stand `title`, `date`, `answer` (what came out, in a sentence or two) and `tasks` (what came of it in the tracker). The owner reads the answers on the Documents page.
- **Screens** live in `Design/ui`, and early ideas in `Planning/mockups`.

## Before you say it is done

1. Look at the result yourself, on the device or from the side the player sees.
2. Go through every note and rule that applies, one by one.
3. Mark each note you fixed: `node tools/hub.mjs note fix <asset> <number> --why "What changed"`.
4. Delete your scratch files.
5. Report in plain words: what you built or changed, which rules applied and how you met them, and what is not right yet.

The owner approves work in the hub. Never approve it for them, and never mark a note fixed that you have not checked.

## If you lead other agents

- Give each piece of work a brief: what to build, which files, and what done looks like. `node tools/hub.mjs brief add "Title" --agent chatgpt --file brief.md`.
- Fit the model and the effort to the work (the table below): `--model sonnet --effort medium`.
- Look at who stays open too long: `node tools/hub.mjs agent open`. Either the work was too big for one brief, or the agent only waits.
- Put briefs that touch the same files in the same `--lane`, so they run one after another.
- Check finished work against its brief, the notes and the rules before the owner sees it. When `auditFirst` is on, pass it with `node tools/hub.mjs asset ready <id>`; otherwise send it back with a note.
- When a note says something a rule should have caught, sharpen that rule. When the same kind of note comes up twice, add one: `node tools/hub.mjs rule add "Title" --body "What to do and how to check it" --from "Toolbox, note 3"`.
- Keep the tracker true: `node tools/hub.mjs item update <id> --status done`. When a task waits for the owner, say so: `--waits-for Owner --step "What they have to do" --link /assets`, with the name the owner has in `hub.config.json`. It then stands at the top of their Overview.
- Keep the builds true too: `node tools/hub.mjs build stage <build>/<item> ready`, and a line for the update message with `build line`. Only pieces that can go out by themselves join a build. The owner locks lists, publishes and ticks their own steps; never do those for them.

### Which model, how hard

Between two rows, take the lower one. Extra high is for who leads, not for who builds.

| The work | Claude | ChatGPT |
| --- | --- | --- |
| Leads, cuts work into pieces, puts them together, decides what goes out | `opus`, extra high | |
| Reads everything before it goes out, or looks for a cause across the whole project | `opus`, extra high | extra high |
| Money, saved data, security, speed, one system many parts stand on, a model the owner judges by eye | `opus`, high | high |
| A feature, a repair or a screen in one or two folders. **Most work is this** | `opus`, medium | high |
| Exactly described: a text, a number, moving a thing, sorting research | `sonnet`, high | medium |
| Collecting: lists, logs, which files say what | `sonnet`, medium | medium |

It came back wrong: once more, one step higher, with what was wrong in the brief. Wrong again: look at it yourself instead of sending a third agent.

`node tools/hub.mjs` lists everything it can do.
