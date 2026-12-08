---
description: Clone the visual style, pacing, and editing of a reference video into a new 2D video using ReelMimic.
---

# ReelMimic (video-clone) Workflow (Antigravity IDE)

Use this workflow when the user provides a reference video (local file, screen recording, or URL) and wants a new video in that style.

**Repo Path:** `C:\Users\rahma\OneDrive\Documents\Xishowspeed\video-skills\reelmimic`  
**Python:** `.venv\Scripts\python.exe` inside the repo path.

## Hard Rules (Preserved from `CLAUDE.md` & `video-clone/SKILL.md`)
- **2D-only:** Only produce 2D media (do not use `blender-product-film` for 3D; recreate 3D/live-action references in 2D and state this explicitly). Never generate photorealistic real-person faces.
- **Contract:** All outputs must follow `.claude/skills/video-clone/CONTRACT.md` under `projects/<codename>/`. Never start full production before the user approves the plan (`plan.json` / `STORYBOARD.md`).
- **Secrets:** API keys live only in `$env:USERPROFILE\.reelmimic\secrets.json`. Never write to it or print its contents (check existence with `Test-Path` only).
- **Assets & Lyrics:** Use `scripts/fetch_assets.py` (CC0/CC BY, Pixabay, Freesound) and log sources/licenses in `assets/ASSETS.md`. Only use user-provided lyrics/LRC; never invent lyrics.
- **One Server:** Do not launch a second server on live `projects\`; use `start.bat` (or `npm start` inside `app\`) for server changes.

## Pipeline Steps
0. **Intake:** Create `projects/<codename>/` (defaults: 30s, 16:9 if unspecified).
1. **Analyze Reference:**
   ```powershell
   Push-Location C:\Users\rahma\OneDrive\Documents\Xishowspeed\video-skills\reelmimic
   .venv\Scripts\python.exe .claude\skills\video-clone\scripts\analyze.py "<file_or_url>" --out projects\<codename>\analysis
   Pop-Location
   ```
   - Inspect `sheet_1fps.jpg` and `sheet_scenes.jpg` with `read_file` and write `analysis/STYLE.md` (line 1 must declare `medium`: `2d-painted`, `2d-crayon`, `2d-vector`, `2d-pixel`, `2d-paper`, `2d-lineart`, `2d-cel`, `3d-stylized`, `3d-photoreal`, or `live-action`).
   - Extract 12fps climax strips with `scripts/clip_strip.py` and inspect via `read_file` to write `analysis/peaks.json`.
2. **Select Style & Engine:**
   - Match `analysis/STYLE.md` against `.claude/skills/video-clone/styles/*.md` (skip `_TEMPLATE.md` and `_disabled/`).
   - Read the chosen engine's `SKILL.md` under `.claude/skills/<engine>/SKILL.md` and follow its rules.
3. **Music & Lyrics (if applicable):**
   - Analyze user audio with `analyze.py`, align user lyrics with `scripts/align_lyrics.py`, cut on beat with `ffmpeg` (`loudnorm=I=-14:TP=-1.5`).
4. **Storyboard & Plan:**
   - Write `STORYBOARD.md` and `plan.json` (`ref_shot`, `ref_what`, `camera`, `peaks`, `required_inputs`). Render hero peak frames and compare side-by-side (`out/check/key_<n>_vs_ref.jpg`) via `read_file`. Present plan to user for approval.
5. **Production & Gatekeeping (Antigravity Sub-agents):**
   - Compute Motion Score via `scripts/motion_score.py from-ref` / `predict` / `compile`.
   - Generate character turnaround sheets first; use `invoke_subagent` (`self` or `research`) as a fresh reviewer to inspect full-res crops with `read_file`.
   - Build shot batches in parallel using `invoke_subagent`; after each batch, have a fresh reviewer sub-agent inspect sheets/strips via `read_file` (max 3 revision rounds; log fixes with before/after crops in `fixes.json`).
6. **Assembly & Final Visual Verification:**
   - Assemble and run `motion_check.py` + `node .claude/harness/look.mts <video>` (or `.claude/skills/video-clone/scripts/hf_frames.py`).
   - Compare climax strip side-by-side (`clip_strip.py --vs`) and inspect with `read_file`. Score every shot >= 4 against reference before delivery.
