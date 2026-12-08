---
trigger: model_decision
description: Workspace environment, Windows native execution paths, secret handling, and mandatory visual verification rules for the 5 video skills in video-skills/.
---

# Video Skills Environment (Windows Native / Antigravity IDE)

All 5 video skill repositories live under `video-skills\` in this workspace. Execute their CLI scripts natively in **Windows PowerShell** via `run_command` (no WSL or `/mnt/c` paths):

| Skill | Repo Path (Windows) | Runtime / Venv |
|---|---|---|
| **HyperFrames** | `C:\Users\rahma\OneDrive\Documents\Xishowspeed\video-skills\hyperframes` | `node skills\hyperframes\scripts\plugin-cli.mjs <cmd>` |
| **Lemo-Opuscar** | `C:\Users\rahma\OneDrive\Documents\Xishowspeed\video-skills\lemo-opuscar` | `node` + `.venv\Scripts\python.exe` |
| **ReelMimic** | `C:\Users\rahma\OneDrive\Documents\Xishowspeed\video-skills\reelmimic` | `.venv\Scripts\python.exe` + `app\` (`node`) |
| **rea-video** | `C:\Users\rahma\OneDrive\Documents\Xishowspeed\video-skills\rea-video` | `.venv\Scripts\rea-video.exe` |
| **ffmpeg-skill** | `C:\Users\rahma\OneDrive\Documents\Xishowspeed\video-skills\ffmpeg-skill` | `python scripts\<tool>.py` (stdlib only) |

## Antigravity IDE Adaptations

- **Terminal commands:** Replace Claude Code `Bash(...)` calls with `run_command` running natively in Windows PowerShell.
- **File & image inspection:** Replace Claude Code `Read(...)` with Antigravity `read_file` (supports text, PNG, JPG).
- **Sub-agents:** Replace Claude Code `Agent(...)` or `.claude/` sub-agent calls with Antigravity `invoke_subagent` (e.g., `research` or `self` with clear role and output contract).
- **Secrets:** Never read, print, or commit `.env` or `$env:USERPROFILE\.reelmimic\secrets.json`. Only check existence with `Test-Path`.

## Mandatory Visual Verification

Before reporting any video edit, render, or analysis task as complete:
1. Extract representative frames or a contact sheet (using the skill's built-in tool such as `look.py --tiles 3x2`, `hyperframes snapshot --review`, `node core/render/still.mjs`, `clip_strip.py`, or `ffmpeg -vf "fps=1,scale=320:-1,tile=3x2"`).
2. Inspect the generated PNG/JPG image directly using `read_file`.
3. Report any visual issues (clipping, black frames, overlapping captions, safe-area violations) and fix them before final delivery.
