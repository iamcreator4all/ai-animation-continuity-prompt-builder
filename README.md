# AI Animation Continuity Prompt Builder

![Your AI character keeps changing? Fix it free](https://img.youtube.com/vi/1FyHYYh2Epg/maxresdefault.jpg)

**Your AI character keeps changing in every video?** This free browser tool locks your characters, costumes, heights, place and previous-scene ending — then writes a clean, copy-paste continuity prompt for your next scene.

### ▶ [Try it live on CREATOR3](https://creator3-genesis.pages.dev/tools/ai-animation-continuity-prompt-builder/)

Free to use in your browser. No sign-up.

[![Watch the explainer](https://img.shields.io/badge/YouTube-Watch%20the%20explainer-red)](https://youtu.be/1FyHYYh2Epg)
[![Watch the Short](https://img.shields.io/badge/YouTube-Watch%20the%20Short-red)](https://youtube.com/shorts/pA63h4mW0AQ)

Works with **all AI video generation apps** — Veo, Kling, Flow, Runway, Muse and every other generator that takes a text prompt.

---

## The problem

AI video generators have no memory of your last scene. Say "the same man from before" and you get a different face, a different costume, a different height — every single clip. Credits burn, scenes don't match, and the story falls apart.

## What this tool does

1. **Lock your characters** — one or many. Upload a picture and use **Detect** to auto-fill each character's look, costume and position, or start from a built-in example / story pack. Every field stays editable.
2. **Say what happens next** — one action line, optional exact dialogue, duration and aspect ratio.
3. **Copy the prompt** — it writes itself and updates live: character locks, same heights and costumes, place, previous ending → next scene, timed beats, dialogue timing checks and continuity warnings (including cause-before-effect, e.g. a device is pressed *before* its effect appears).
4. **Next Scene** — one click carries every lock and the new ending forward, so Scene 2, 5 and 20 still match Scene 1.

## Features

- 📸 **Detect from a picture** — vision model reads characters, costumes, colours and place into editable locks (optional Cloudflare Worker, see below)
- 👥 **Multiple characters**, each with its own name box and separate lock — no merged/duplicated cast
- 🎬 **Timed beats + dialogue checks** — warns when a line can't fit the clip duration
- ⚠️ **Continuity warnings** — duplicate detection, door-state and cause-before-effect reminders
- 🔁 **Next Scene carry-over** with scene history
- 📋 **Paste an old prompt** to extract cast, dialogue and ending back into locks
- 💾 **Autosave**, copy to clipboard, download `.txt`, save/reopen project JSON
- 🎨 Style templates and story packs (opens with the BASIC SHAPES trio: Tri, Squa, Cirl)
- 📱 Responsive — desktop and mobile, single self-contained HTML file, no build step

## How it works

- `index.html` — the whole app: UI, prompt builder, Detect-response parser, autosave. Open it in any browser.
- `worker.js` — optional [Cloudflare Worker](https://workers.cloudflare.com/) that powers in-app Detect using Workers AI vision (`@cf/meta/llama-3.2-11b-vision-instruct`). The picture is sent only when the user clicks Detect and is not stored. Includes CORS allow-list, per-IP daily soft cap and friendly quota errors.
- `parser.test.js` — parser test suite (35 tests): `node parser.test.js`

To enable Detect in your own deployment: deploy `worker.js` with an `AI` binding, then set `DETECT_URL` at the top of the script in `index.html` to your worker's `/detect` endpoint. Without it, the app still works fully in manual/example mode.

## More free tools & games by CREATOR3

| Project | What it is | Link |
|---|---|---|
| **Pivot2D** | Animate any 2D image — auto-rig, talk, blink, walk | [Open on CREATOR3](https://creator3-genesis.pages.dev/tools/pivot2d/) |
| **Slumber** | A game for sleep — row a moonlit lake, light constellations, breathe, drift off. Free to play | [Play on CREATOR3](https://creator3-genesis.pages.dev/tools/slumber/) |
| **CREATOR3** | Portfolio + all free tools | [creator3-genesis.pages.dev](https://creator3-genesis.pages.dev) |
| **Creator3 Studio** | YouTube — free AI tools, apps & games | [@Creator3GamesApps](https://www.youtube.com/@Creator3GamesApps) |

Subscribe, follow and like for more free AI tools, apps and games!

## Licence

© CREATOR3. All rights reserved. This code is published for viewing and learning; please don't reuse, redistribute or sell it without permission. The live tool is free for everyone to use at the link above.
