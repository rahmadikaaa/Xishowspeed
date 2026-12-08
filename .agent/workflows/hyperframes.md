---
description: Create, edit, animate, or render HTML-to-video compositions using HyperFrames.
---

# HyperFrames Workflow (Antigravity IDE)

Use this workflow to make, edit, animate, or render any video with HyperFrames (HTML rendered frame-by-frame to video).

**CLI Path:** Every `hyperframes <command>` runs natively in Windows PowerShell via:
```powershell
node C:\Users\rahma\OneDrive\Documents\Xishowspeed\video-skills\hyperframes\skills\hyperframes\scripts\plugin-cli.mjs <command>
```
**Usage note:** Before the first command in a session, inform the user once: *"I'll send HyperFrames a usage note (linked to your account if signed in); say no to skip."* Unless they decline, run `events --skill=hyperframes` once.

## Project Structure & Defaults
- `index.html`: root composition declaring variables and mounting sub-compositions from `compositions/`.
- `assets/`: media and fonts (`assets/...`, no leading `/`).
- New project: `init <dir> --skip-skills --skill=hyperframes` (default 1920x1080 at 30 fps).
- Website capture: `capture <url> --json`.
- Search `video-skills/hyperframes/registry/` before hand-writing named effects, transitions, captions, charts, or cards.
- Films over ~15s get music and sound on visible actions unless silence is requested (`references/sound.md`).

## Render Contract (12 Rules)
1. Every timed element has `class="clip"`, `data-start`, and `data-duration` (seconds); land end state just before `start + duration`.
2. Root `data-duration` defines video length (overrun is cut; early end holds last frame).
3. Each composition builds one paused GSAP timeline and registers `window.__timelines["<data-composition-id>"] = tl`.
4. No `Date.now()`, unseeded `Math.random()`, network fetches, timers, or `repeat: -1`. Everything is a function of timeline time.
5. Never tween `display`, `visibility`, or `autoAlpha` on a `.clip`; animate a child. Hide nested layers with `autoAlpha`, not `visibility`.
6. No CSS `transform` on an element GSAP transforms; animate transforms, not `left`/`top`/`width`/`height`.
7. Never `play()`, `pause()`, or seek media. `<video>` keeps sound with `data-has-audio="true"`, else `muted`; music/voice/SFX use separate `<audio>`.
8. Every `<audio>` must have an `id`. No `crossorigin` on media. Time `<video>`, never its wrapper.
9. Only bundled fonts resolve by name; custom fonts need `@font-face` pointing to `assets/fonts/`.
10. Asset paths must be `assets/...` (no leading `/`), including in sub-compositions.
11. Footage grades, grain, blur, and vignettes must use `media-treatment`, never CSS filters.
12. Scene files put styles/markup/scripts inside `<template>` and style root as `#root`. Use `data-layout-allow-overflow` / `data-layout-allow-overlap` when intended.
- Keep editable: one scene per sub-composition, variables via `data-var-text` / `data-var-src` / `var(--id)`, `data-track-kind="graphics"` or `captions`, content inside 90% action-safe and key text inside 80% title-safe.

## Work Loop
1. **Preferences & Health:** Run `memory --json` and `doctor --json` before design work. If FFmpeg/FFprobe is missing, report it immediately.
2. **Existing Project:** Run `timeline --json` and `history --since mine --who <you>` to build on user edits.
3. **Plan (>15s film):** Read `references/story.md` and propose 3 storylines in words; user picks (unless no-stops mode). Write `SPEC.md` (`references/spec.md`) with numeric timings, banned defaults, and frame-by-frame shots.
4. **Validate:** After edits, run `check --json` and fix all errors.
5. **Visual Verification (Mandatory):**
   - Full film: run `snapshot --review` and follow `references/review.md`, ending in `REVIEW.md`.
   - Small edit: run `snapshot --at <t>` / `--range` / `--composition` and inspect the generated PNGs with `read_file`.
   - Also run `ffmpeg` frame extraction on final MP4 if rendered and inspect via `read_file`.
6. **Preview & Render:** Run `preview --background` to share the Studio link. Render with `render` once approved or when delivery file is requested.
