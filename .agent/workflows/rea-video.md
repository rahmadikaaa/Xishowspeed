---
description: Reverse-engineer any reference video to determine shot-level production methods, overlays, audio, and remake plan using rea-video.
---

# rea-video Workflow (Antigravity IDE)

Use this workflow when the user shares a reference video and asks how it was made, whether it is AI-generated, what assets/overlays/audio it uses, or how to remake it. Reply in the user's language.

**CLI Path (Windows):** `C:\Users\rahma\OneDrive\Documents\Xishowspeed\video-skills\rea-video\.venv\Scripts\rea-video.exe`

## Core Rule
**Never guess "live action vs AI" without inspecting frames.** Every conclusion must cite evidence; mark uncertain items as *"to be confirmed"* (*"待确认"*) and state what is missing.

## Standard Pipeline
0. **Check Memory:**
   ```bash
   rea-video memory
   ```
1. **Decompose (with or without VLM):**
   - If VLM is not configured in `.env`, run `rea-video survey ref.mp4 -o out/ref` and inspect the output images with `read_file`, filling the waiting file until `status` is `done`.
   - Run full decomposition:
     ```bash
     rea-video [--env-file .env] decompose ref.mp4 -o out/ref [--vlm] --lang <en|zh>
     ```
     (Add `--ocr-lang en|ja|ko` or `--asr-lang bn` when applicable; omit `--env-file` and `--vlm` if no VLM key is set.)
2. **Read Summary & Layered Package (Token-Efficient):**
   - Run `rea-video summary out/ref/breakdown.json` and check the `VLM:` status line (`ok`, `partial`, `failed`, `not_configured`, `off`).
   - Read `out/ref/VIDEO.md` first, then `video/timeline.md`, `video/rhythm.md`, `video/cast.md`, `video/look.md`, `video/packaging.md`, or `video/shots/<id>.md` as needed. Do **not** read `breakdown.json` directly.
3. **Mandatory Visual Review & Merge (Agent Vision):**
   - Run `rea-video review out/ref` to generate `review_tasks.json` and `review_answers.json`.
   - Inspect `storyboard.jpg`, `audio.png`, and `shots/shot_XXX.jpg` (especially `priority=high` and low-confidence shots; use `rea-video tiles ref.mp4 --start S --end E --every 0.1 -o out/ref/check.jpg` for fine detail) using `read_file`.
   - Fill `label_probs`, `evidence`, `description`, `narrative`, `performance`, `cast`, `story`, `overlay_text`, `aspects`, and `packaging` in `review_answers.json`.
   - Merge back:
     ```bash
     rea-video apply-review out/ref --by antigravity
     rea-video summary out/ref/breakdown.json
     ```
4. **Special Moments & Remake Plan (when requested):**
   - Magic/highlights: `rea-video moments out/ref`
   - Remake plan: write `out/ref/remake/intent.yaml`, check `rea-video models <id>`, run `rea-video plan out/ref`, and `rea-video remake out/ref` (only run paid generation after `--dry-run` and user approval).
5. **Deliver:**
   - Follow `references/output-template.md`, include `report.html` path (or `rea-video pdf out/ref`), and list remake tools (`references/remake-tools.md`) if the user wants to remake it.
