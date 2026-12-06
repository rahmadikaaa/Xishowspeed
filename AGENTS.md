# AGENTS.md

## Rules

1. **Simplicity:** Before any design or implementation work, load and follow `ponytail`. Prefer the simplest solution.
2. **Scope:** Read relevant files first. Follow existing requirements and architecture. Do not add unrequested features or silently change approved decisions.
3. **Skills:** Load a skill only when its trigger below matches the task. Do not activate skills "just in case". Read a skill's `SKILL.md` before using it.
4. **Verification:** Check the task's acceptance criteria with appropriate checks. Never claim a check passed unless it was actually executed.
5. **Reporting:** Before completing a task, follow `show-me` to write the report: changes, verification results, remaining issues. Keep it brief.
6. **Safety:** Protect secrets. Ask before destructive or irreversible actions and external deployments.

## Skills

All skills live at `.agents/skills/<name>/SKILL.md`.

### Always

| Skill | Use |
|---|---|
| `ponytail` | Before every design or implementation task (writing, fixing, refactoring, reviewing, choosing dependencies). |
| `show-me` | To write the final report, and to explain a topic with diagrams or code-shape sketches. |

### Requirements and domain

| Skill | Use |
|---|---|
| `grill-with-docs` | Unclear requirements or plans. Runs `grilling` and `domain-modeling` together, so do not load those two separately. |
| `grilling` | Stress-test a plan or decision by interview, without writing docs. |
| `domain-modeling` | Domain terminology, `GLOSSARY.md`, or ADRs. |

### EGM (design docs)

Use only the skill that matches the current step. Never run them all.

| Skill | Use |
|---|---|
| `egm-lite` | Small iterations, spec revisions, refactors, bug fixes. Not for large features. |
| `egm-brainstorm` | Turn a rough idea into a concepts brief or RFC summary. Start of a large feature. |
| `egm-draft` | Write the design doc from the `egm-brainstorm` brief or user notes. |
| `egm-review` | Review a design doc through the Goldfish review phases. |
| `egm-review-loop` | Automated multi-agent review of docs (design docs, READMEs, specs, plans) with approved fixes applied. |
| `egm-resolve` | Resolve deficiency reports from Goldfish reviewers. |
| `egm-drift-report` | Check design docs and READMEs against the code for drift. |
| `egm-bootstrap` | Create missing directory `README.md` files across a subtree. |

Large-feature order: `egm-brainstorm` → `egm-draft` → `egm-review` or `egm-review-loop` → `egm-resolve`.

### On request only

| Skill | Use |
|---|---|
| `unslop` | Polish or redesign a UI that looks AI-generated. |
| `agent-reach` | Read-only access to platform content (X, Reddit, YouTube, Bilibili, GitHub, etc.) when built-in web tools fail. Never post, comment, or log in for the user. |
| `caveman` | Only when the user asks for terse replies ("caveman mode"). Stays on until "stop caveman". |
