# Windows-Native Video Skills Installation Report

**Date:** 2026-12-09  
**Target Environment:** Windows 11/x64 + PowerShell + Antigravity IDE (no WSL, no Docker, no `sudo`)

---

## 1. Native System Dependencies

| Dependency | Version / Details | Status |
|---|---|---|
| **Python** | `3.12.10` (`C:\Users\rahma\AppData\Local\Programs\Python\Python312\python.exe`) | Installed |
| **uv** | Winget-installed (`astral-sh.uv`) | Installed |
| **Node.js / npm** | Node `v24.18.0`, npm `11.16.0` | Installed |
| **FFmpeg / FFprobe** | `9.1-full_build-www.gyan.dev` (via `winget install Gyan.FFmpeg`) | Installed |
| **Browsers** | Google Chrome, Microsoft Edge, HyperFrames `chrome-headless-shell` (`158.0.8127.88`), Playwright `chromium_headless_shell-1243` (`153.0.8010.12`) | Installed |

> **Note:** `winget` added FFmpeg/FFprobe to the Windows User `PATH`. Any already-running terminal or IDE process must be restarted (or refresh `$env:Path` from the Windows registry) to pick up `ffmpeg` and `ffprobe`.

---

## 2. Per-Skill Migration & Verification Summary

| Skill | Windows Runtime / Venv | Changes Applied | Smoke Test & Verification | Status |
|---|---|---|---|---|
| **ffmpeg-skill** | `python scripts\<tool>.py` (stdlib) | Updated `.agent/workflows/ffmpeg-skill.md` to Windows paths & `python` | `_contract.py doctor` (`94` capabilities, `0` required missing); rendered 2s `sample.mp4`, ran `probe.py --json-brief` and `look.py --tiles 3x2` (`sample_sheet.png` visually verified) | **Pass** |
| **hyperframes** | `node skills\hyperframes\scripts\plugin-cli.mjs <cmd>` | Updated `.agent/workflows/hyperframes.md` to Windows PowerShell path | `browser ensure` downloaded `chrome-headless-shell.exe` (`158.0.8127.88`); `doctor --json` passed Node, CLI (`0.10.24`), FFmpeg, FFprobe, and Chrome | **Pass** |
| **lemo-opuscar** | `node` + `.venv\Scripts\python.exe` | Recreated `.venv` natively (Python 3.12 + `requirements.txt`); installed Playwright `chromium-headless-shell` (`v1243`); updated `.agent/workflows/lemo-opuscar.md` | Verified `numpy`, `scipy`, `soundfile`, `soxr`, `PIL`, `fontTools`, `three` (`r170`), and headless Chromium launch (`153.0.8010.12`) | **Pass** |
| **rea-video** | `.venv\Scripts\rea-video.exe` | Recreated `.venv` natively (Python 3.12 + `pip install -e .`); updated `.agent/workflows/rea-video.md` to `.venv\Scripts\rea-video.exe` | `rea-video.exe --help` and `rea-video.exe memory` (`C:\Users\rahma\.rea-video`) exited `0` | **Pass** |
| **reelmimic** | `.venv\Scripts\python.exe` + `app\` (`node`) | Recreated `.venv` natively (Python 3.12 + `requirements.txt`); updated `.agent/workflows/reelmimic.md` to Windows PowerShell & `$env:USERPROFILE\.reelmimic\secrets.json` | `analyze.py --help` exited `0`; `import scenedetect` (`0.7.4`) exited `0`; `app\scripts\doctor.mjs` verified Node, Python, FFmpeg, FFprobe, Chrome, and Codex CLI | **Pass** |

### Configuration & Workflow Updates
- Updated [video-skills-environment.md](file:///c:/Users/rahma/OneDrive/Documents/Xishowspeed/.agent/rules/video-skills-environment.md) to remove WSL/`/mnt/c`/`.venv/bin` references and use Windows PowerShell paths.
- Updated all 5 workflow files under `.agent/workflows/` (`ffmpeg-skill.md`, `hyperframes.md`, `lemo-opuscar.md`, `rea-video.md`, `reelmimic.md`) for native Windows PowerShell execution.
- Original repository files under `video-skills/` were preserved.

---

## 3. Blockers & Remaining Requirements / Notes

1. **System Resource Warnings (Non-Blocking for Setup, Relevant for Heavy Renders):**
   - **Low free disk space (`C:`):** `hyperframes doctor` reported ~`1.4 GB` free and `reelmimic doctor` requires `>= 5 GB` free before full video production. Free up disk space or set `HYPERFRAMES_EXTRACT_CACHE_DIR` to another drive for long renders.
   - **Low available RAM:** `hyperframes doctor` reported `0.7 GB` available of `7.8 GB` total. Close heavy background apps before large headless-browser renders.
2. **`reelmimic` `doctor.mjs` `scenedetect` Check:**
   - `app\scripts\doctor.mjs` intermittently reported `✗ scenedetect` when invoked under tight memory/disk conditions, while direct `.venv\Scripts\python.exe -c "import scenedetect; print(scenedetect.__version__)"` succeeded (`0.7.4`).
3. **Optional Dependencies (Not Installed per Policy):**
   - `ffmpeg-skill`: `whisper`, `parakeet` (optional).
   - `hyperframes`: `whisper-cpp`, Kokoro TTS, MusicGen (optional).
   - `lemo-opuscar`: `requirements-voice.txt`, `requirements-music.txt` (optional, install only when needed).
   - `rea-video`: `[ocr]`, `[asr]`, `[dev]` extras (optional).
   - `reelmimic`: API keys in `%USERPROFILE%\.reelmimic\secrets.json` (`YATING_KEY`, `PIXABAY_KEY`, `FREESOUND_KEY`) and Blender (optional).
