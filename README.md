# Project Hub

A local web page for running a project with AI agents. See what ChatGPT and Claude are working on, keep Blender builds in line, mark up models and screens right where something is wrong, and hand those notes back to an agent.

![The overview, with what needs you at the top](docs/overview.jpg)

Everything is stored as plain files in your project. There is no account, no database and no cloud service.

## What it does

| Page | What it is for |
| --- | --- |
| **Overview** | What needs you, one thing at a time and what holds up the most first. Below it: who is working, the next build and your goals. |
| **Agents** | Write a brief and queue it for ChatGPT (Codex) or Claude (Claude Code). See who works, who is stuck, who is open too long, what came out of it, and how much of your plan is used. Claude's subagents and Codex sessions you start yourself in this folder show up by themselves. |
| **Goals** and **Milestones** | The big things you want and the steps to each: how far along it is, what is left, what is blocked or late. |
| **Tracker** | Tasks, issues and playtests. A task that waits for someone says for whom, what they have to do and where. |
| **Builds** | What goes out next and after that. Each build lists its pieces and the steps before testers and then everyone get it, says what is your turn, and writes its update message as you go. |
| **Blender builds** | Every build takes its turn, so ten agents never fill your memory at once. Limits for normal builds and large scenes, pause, reorder and stop. |
| **Asset review** | Turn 3D models around, look at each part, its triangles and its size, and compare with the one you sent back. Pictures, sound and video work too. |
| **UI playground** | Your real interface on every device you list, with its numbers, states and events under your control. |
| **Mockups** | HTML pages and pictures on a phone or a computer. |
| **Store art** | The icon, thumbnails, ads and badges for your store page, side by side the way people see them. |
| **Sounds** | Every sound with what it is for, played one by one or in a row. |
| **Agent eyes** | The pictures Claude's agents look at, newest first: screenshots, renders, pages in a browser. Zoom in, read what the agent said before it, or send one to Mockups and draw on it. |
| **Notes** | Draw on any of these and write what should change. The note keeps the camera, the part, the screen and a picture of your marks. |
| **Rules** | The short list every agent reads before it starts. Notes that keep coming back become rules. |
| **Documents** | How it is meant to work, what your agents found out, with the answer in the list, and the reports of checks. One search goes through all of them. |

One tap on **Good** approves a piece and opens the next one, and **Undo** takes it back. What you were writing is still there after a reload.

On a keyboard, `A` is Good, `N` opens the next one that waits for you, `J` and `K` go through the list and `M` draws. `⌘K`, or `Ctrl K`, finds anything. The panel with the notes can sit below a wide picture.

![The hub on a phone](docs/phone.jpg)

![Marking up a model](docs/markup.jpg)

![The UI playground](docs/playground.jpg)

![Agents at work](docs/agents.jpg)

![The builds that go out next](docs/builds.jpg)

## Start

You need [Node](https://nodejs.org) 22.15 or newer. It runs on Mac, Windows and Linux; so far it has only been tried on a Mac.

```bash
git clone https://github.com/Mission-Ready-Strategies/project-hub.git my-project
cd my-project
npm install
npm start
```

Open <http://localhost:4330>. The sample is a small repair-shop game, so every page has something on it. When you have looked around, make it yours:

```bash
npm run setup
```

It asks for a name, the kind of project and an icon, and clears the sample. The colors are in `hub/src/own/palette.css`. Anything you made or changed stays. `npm run doctor` says what this computer still needs.

The agents and Blender are optional:

- **ChatGPT:** install [Codex](https://developers.openai.com/codex/cli) and run `codex login`.
- **Claude:** install [Claude Code](https://code.claude.com/docs) and run `claude` once in this folder.
- **Blender:** install it from [blender.org](https://www.blender.org). The hub finds it by itself, or set `blender.path`.

### Add it to a project you already have

```bash
npm run setup -- --into ../my-game
```

This copies the hub in without changing a file that is already there, except for adding a few lines to `.gitignore`. It tells you which lines to add to your own `AGENTS.md` and `CLAUDE.md`.

## How a piece of work goes round

1. You write a brief, or press **Start an agent** on something with open notes. The brief is filled in from the notes.
2. The agent reads the rules and the notes, does the work and reports back.
3. What it changed shows up under **Waiting for you**, and on the Overview.
4. You approve it, or draw on it and send it back. `B` switches to the version before, so you see what changed.

The queue starts paused. No agent starts until you press **Resume**.

## How a build goes out

A build is a few finished pieces that go out together, named after what is in it. At most three wait in line.

1. Put pieces in the list and link them to the tracker and a milestone. Lock the list when it is settled: from then on every change needs a reason and is written down.
2. When every piece is ready and the steps are ticked, you publish it to testers and say on the page which version it became. It takes in the build testers had, message included, unless you keep the two apart.
3. When testers are happy you publish it to everyone and say so again. Hide any line that not everyone needs to read, copy the message and post it where you like, such as Discord. A message that is too long for one post is cut into parts, each with its own copy button. The hub posts nothing.

Two builds that wait can be merged, and undone until something in them changes. The two places are called Test and Live until you name them in `hub.config.json`.

## Where things are

| Folder | What goes in it |
| --- | --- |
| `assets/<name>/` | The files of one asset and an `asset.json` that names them |
| `assets/store/` | Store art. An `asset.json` as below; the start of an id says where a picture goes: `store-icon`, `store-thumb-`, `store-ad-`, `store-pass-`, `store-product-` or `store-badge-`. |
| `sounds/` | Sound files, and a `sounds.json` that says what each one is for |
| `Design/ui/` | Your interface for the playground. [Its README](Design/ui/README.md) says what the page needs. |
| `Planning/briefs/` | One Markdown file for each brief |
| `Planning/rules.md` | The project rules |
| `Planning/reviews.json` | Notes and approvals, and `Planning/feedback/` the same notes for agents to read |
| `Planning/mockups/` | HTML pages and pictures |
| `Planning/Documents/` | Markdown documents. Those in `Planning/research/` and `Planning/reviews/` show up on the same page, only to read |
| `Planning/project.json` | The tracker. Goals and milestones stand in the order of this file. |
| `Planning/builds.json` | The builds of the Builds page |
| `hub.config.json` | Name, port, agents, Blender and triangle budgets |
| `.hub/` | Logs, queue state and the pictures of Agent eyes, for this computer. Not committed. |

An `asset.json` looks like this. Models are `.glb` or `.gltf`; pictures, sound and video work as well.

```json
{
  "id": "toolbox",
  "name": "Toolbox",
  "category": "Props",
  "description": "What it is and what it is for.",
  "files": [
    {"label": "Closed", "file": "toolbox-closed.glb"},
    {"label": "Open", "file": "toolbox-open.glb"}
  ],
  "preview": "preview.png"
}
```

## For agents

`AGENTS.md` tells every agent how to work here, and `CLAUDE.md` points at it. Agents and scripts use the same commands you can:

```bash
node tools/hub.mjs status
```

```bash
node tools/hub.mjs brief add "Model the lamp" --agent chatgpt --file brief.md
```

```bash
node tools/blender.mjs --name "Lamp" -- -b -P assets/lamp/build.py
```

Run `node tools/hub.mjs` alone for the full list. In Blender's place, `tools/blender.mjs` takes the same arguments, waits its turn and renders on your graphics card.

## Settings

These are in `hub.config.json`. Only the port needs a restart.

| Setting | What it does |
| --- | --- |
| `name`, `tagline` | The project's name, and under it what kind of project it is |
| `icon` | A square picture from your project folder, such as `assets/store/icon.jpg`. Empty shows the stand-in. |
| `reviewer`, `lead` | The names on your notes and on your lead agent's |
| `auditFirst` | On: finished work goes to your lead agent before it reaches you |
| `agents.limit` | How many agents run at once |
| `agents.longest` | After how many minutes an agent counts as open too long. 0 turns it off |
| `agents.chatgpt`, `agents.claude` | Command, model, effort and access. An empty model uses the tool's own default. |
| `agents.claude.allow` | Commands Claude may run without asking |
| `blender` | Path, builds at once, and how much memory has to be free |
| `blender.lineFolder` | Point several projects at one folder, such as `~/.blender-line`, and they share one line |
| `budgets` | Most triangles for each asset category |
| `builds.test`, `builds.live` | What the two places a build goes to are called, such as Beta and Store |
| `builds.messageLimit` | How many characters fit in one update message. Discord takes 2,000. |
| `builds.messageEnd` | A last line under every update message, such as where to report a bug |
| `allowedHosts` | Extra addresses the hub answers to |
| `reviews`, `feedback`, `rules`, `sounds` | Where these are kept, for a project that has its own places for them |
| `lists` | A folder of JSON lists of assets, for a project whose scripts write them. Each entry is what an `asset.json` holds, with paths from the project folder. |
| `mockupsWait` | Off: mockups are there to look at and do not wait for your approval |
| `startDocument` | The document a newcomer should read first |
| `waitsFor` | Whom a task can wait for besides you and your lead agent, such as `["The store"]` |
| `statusFromWork` | On: a goal or milestone is as far as the work in it, and nobody sets that by hand |
| `timeZone` | Such as `America/New_York`: every page tells the time there. Empty uses the zone of the device. |
| `unit` | What one unit in a model is called. `meter` shows sizes in meters and centimeters. |
| `colors` | The color around the page on a phone, in light and in dark |

## Before you turn agents on

The hub listens on your computer only, and other websites cannot read from it or change anything in it. Still, know what you are running:

- **Agents change files here.** ChatGPT runs with `workspace-write` and Claude with `acceptEdits`. Both can edit anything in this folder, including the hub itself. Use git, and read a brief before you queue it.
- **A Blender build is a Python script.** Claude may run builds without asking, so in effect it can run any Python with your access to the computer. Take `tools/blender.mjs` out of `agents.claude.allow` and `.claude/settings.json` to stop that.
- **ChatGPT's builds wait for you on a Mac.** Blender cannot start inside Codex's sandbox. The first build asks, on the Blender page, whether the hub may run them outside it. It is off until you allow it. Treat it as a reminder and not a wall: the switch is a file in `.hub/`, which an agent working in this folder could change.
- **Mockups and your UI kit are code.** They run on the hub's own page, so only put in files you trust.
- **From your phone.** The hub has no password. If you share it over a private network such as Tailscale, use `tailscale serve`, add the address to `allowedHosts`, and remember that anyone on that network can then start agents. They can also see every picture on the Agent eyes page, and an agent's screenshots may show things outside this project.

- **The Agents page reads Claude Code's own files.** For sessions opened in this folder it shows each subagent's name, model and last words. Nothing is copied or sent anywhere.
- **So does Agent eyes, and only while its page is open.** It looks at sessions opened in this folder and no others, and keeps copies of their pictures in `.hub/eyes`, up to 200 MB; nothing is sent anywhere.

## Changing the hub

The pages are React in `hub/src`, and the server is plain Node in `hub/server`. After a change to the pages run `npm run build`; the server starts again by itself when its files change. `npm run check` checks the controls, how times are written, the types and the build.

What only your project needs goes in two folders, and every other file stays the same as here:

| Folder | What goes in it |
| --- | --- |
| `hub/src/own/` | Your own pages, your own parts of the Overview, Goals and the menu, where old addresses lead now, and `palette.css`: the colors and the letters of titles |
| `hub/server/own/` | What those pages ask the server for, and your own source of sounds, screens, agents or builds |

The first lines of `index.jsx` and `index.mjs` in there say what you can add.

### Keeping up with this project

A hub you added to a project is a copy. To see what changed since, get the newest version here and ask:

```bash
git pull
```

```bash
npm run compare -- ../my-game
```

It lists what is older there, what is missing, and what somebody changed there. Add `--update` to bring over everything that is older or missing. A file that was changed there is never touched: bring that change here if every project should have it, or move it into an own folder. Then run `npm install` and `npm run build` in its hub folder.

A project that does without a file names it in its `hub.config.json`, as in `"without": ["tools/blender.mjs"]`.

## License

[MIT](LICENSE). Other people's work in here is listed in [THIRD-PARTY.md](THIRD-PARTY.md).
