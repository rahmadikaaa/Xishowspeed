---
description: Edit video and audio locally with deterministic FFmpeg scripts (cut, join, reframe, captions, loudness, HDR-to-SDR, platform export).
---

# ffmpeg-skill Workflow (Antigravity IDE)

Use this workflow whenever the user mentions editing/converting/exporting a video or audio file, captions, silence removal, loudness (LUFS), or platform delivery (Reels, TikTok, YouTube).

**Scripts Path (Windows):** `C:\Users\rahma\OneDrive\Documents\Xishowspeed\video-skills\ffmpeg-skill\scripts\`  
Run scripts with `python <scripts_dir>\<tool>.py`. **Never run raw `ffmpeg` or `ffprobe` directly.**

## Shared Flags
- `--dry-run`: plan without writing (measuring tools may still probe).
- `--json`: full structured output, probe data, and commands.
- `--json-brief`: status + summary.
- `--overwrite`: only for this job's outputs or files the user explicitly asked to replace.
- `--timeout SECONDS`: default `1800` (`0` = none).

## Workflow (Follow in Order)
0. **Doctor (only on failure):** If `kind: missing_tool` or an FFmpeg error occurs, run `python scripts\_contract.py doctor` and report missing capabilities.
1. **Probe first:** For multi-step/delivery jobs, run `probe.py <input> --json` and plan from real numbers. (Single ordinary edits like a simple cut/resize/pad/speed/format change can call the target script directly with `--json-brief`.)
2. **Prefer lossless:** Avoid re-encoding when a cut, remux, or audio-only change suffices.
3. **Plan:** For complex edits, run with `--dry-run --json` first.
4. **Chain order:** `color` → `cut` → `join` → `silence` → `fit` → `caption`/`overlay` → `sync` → `audio` → `loudness` → export (`render.py --template` or `render.py` project for 3+ steps).
5. **Check:** Run `check.py OUTPUT --platform <X> --expect-identity S:M` for platform deliveries; fix format errors and report WARNs.
6. **Verify:** Confirm exit code `0` and requested numbers from `--json` output or `probe.py`.
7. **Keep originals:** Never overwrite source files.
8. **Mandatory Visual Verification (`Look`):**
   - After any picture change (text, graphics, crop, color, transition, export), run:
     ```powershell
     python scripts\look.py OUTPUT --tiles 3x2
     ```
   - Inspect the generated contact sheet PNG directly with `read_file` and report what you see in `Look:`.

## Report Format
Keep labels in English, prose in the user's language:
```text
Done: final.mp4 — 59.98 s, 1080x1920, 30 fps, H.264, AAC stereo, -14.1 LUFS
Steps: cut 0:12-1:12 (lossless) -> fit 9:16 crop -> captions -> loudness -14 -> export reels
Check: reels — all 12 checks pass (verified: true)
Look: final_sheet.png (captions inside safe area)
Notes: ...
```
