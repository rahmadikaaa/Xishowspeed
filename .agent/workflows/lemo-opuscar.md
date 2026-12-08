---
description: Direct and produce a short film made entirely in code using Lemo-Opuscar styles.
---

# Lemo-Opuscar Workflow (Antigravity IDE)

Use this workflow when creating a coded short film, explainer, promo, or animation in a Lemo-Opuscar style (e.g., Impasto Oil Painting, Watercolor Brush, Ukiyo-e, Satellite Briefing, Exploded Teardown, Edit & Documentary). Not for plain editing/trimming of existing video.

**Library Path (`$env:LEMO_OPUSCAR_HOME`):** `C:\Users\rahma\OneDrive\Documents\Xishowspeed\video-skills\lemo-opuscar`

## Steps
1. **Check Library & Dependencies (Windows PowerShell):**
   ```powershell
   $env:LEMO_OPUSCAR_HOME = "C:\Users\rahma\OneDrive\Documents\Xishowspeed\video-skills\lemo-opuscar"
   Push-Location $env:LEMO_OPUSCAR_HOME
   .venv\Scripts\python.exe --version
   node --version
   ffmpeg -version | Select-Object -First 1
   Pop-Location
   ```
   - Core Node (`node_modules`) and Python (`.venv\Scripts\python.exe`) dependencies are installed natively. Add `requirements-voice.txt` or `requirements-music.txt` only if the film needs them (`$LIB\TECHNIQUE.md` §1).
   - If system tools (`node`, `ffmpeg`, `python`) are missing, report them to the user; do not install system-wide tools without permission.
   - Styles marked `✦` require an image generator provided by the user.

2. **Follow Library Director Guide:**
   - Read `AGENTS.md` and `DIRECTOR.md` inside `$env:LEMO_OPUSCAR_HOME`.
   - Check user's own styles in `$env:USERPROFILE\lemo-my-styles\` or help them pick/customize a style from `styles\`.
   - Ask one concise round of clarifying questions if needed, then write `TREATMENT.md`.

3. **Skill-Mode Rules:**
   - **Project folder:** `<name>\` in the current working directory (lowercase, digits, hyphens; no `#` or `?`).
   - **Running tools:** Always run from `$env:LEMO_OPUSCAR_HOME` with the project's absolute path:
     ```powershell
     Push-Location $env:LEMO_OPUSCAR_HOME; node core\render\still.mjs "<project_abs_path>" 1.5 3; Pop-Location
     ```
   - **Page URLs:** Use absolute URLs (`/core/lib.js`, `/node_modules/three/...`); project is served at `/@film/`.
   - **Scripts / build:** Reference `$env:LEMO_OPUSCAR_HOME` rather than `..\..`.
   - **Demo source (reference only):** Fetch demo assets only after `TREATMENT.md` is written (exception: Edit & Documentary styles fetch earlier for `demo\tools\`).

4. **Visual Verification & Delivery:**
   - Render key stills (`node core\render\still.mjs ...`) and contact sheets (`.venv\Scripts\python.exe core\render\sheet.py` or `ffmpeg` tiles).
   - Inspect the output PNG/JPG frames directly using `read_file` before final encoding.
   - Deliver all artifacts listed in `DIRECTOR.md` §11 inside the project folder and report the exact output path.
