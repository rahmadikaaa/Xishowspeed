# Agent Build Roadmap — Proposed

## Guiding approach

Build the smallest useful agent first. Validate actual usage before introducing multiple agents, complex orchestration, or autonomous actions.

This roadmap is a proposal for the Dika × IShowSpeed domain agent. It does not modify the existing Agent Harness baseline or authorize new Core scope.

## Phase 0 — Documentation foundation

**Goal:** establish reliable project context.

Deliverables:
- Modular knowledge documents.
- Agent charter and operating rules.
- Source/status conventions.
- Initial decision registry format.

Acceptance:
- Agent can answer project questions using the correct source.
- Agent distinguishes confirmed decisions, drafts, and unknowns.
- No creative canon changes without approval.

## Phase 1 — Context and decision assistant

**Goal:** reliable retrieval and decision handling.

Capabilities:
- Narrow document retrieval.
- Project summary.
- Decision lookup.
- Conflict detection.
- Approval-needed classification.

Acceptance:
- Relevant context is retrieved without loading unrelated documents.
- Conflicting information is surfaced.
- Decisions have owner, status, date, and rationale.

## Phase 2 — Creative and research assistant

**Goal:** support creative production and trustworthy research.

Capabilities:
- Script/storyboard drafting.
- Supporting-content ideation.
- Source research.
- Fact-check register maintenance.

Acceptance:
- Locked lines are preserved.
- Every factual claim has an evidence status.
- Main video and supporting content are treated separately.

## Phase 3 — Content and community assistant

**Goal:** turn the project strategy into repeatable operations.

Capabilities:
- Platform-specific content calendar.
- Repurposing briefs.
- Comment/DM classification.
- Response drafts.
- Weekly KPI summary.

Acceptance:
- Content maps to a pillar and platform objective.
- No unsolicited external messages are sent.
- Analytics use actual data and show missing metrics.

## Phase 4 — Project coordination

**Goal:** manage repeatable work and progress.

Capabilities:
- Task creation from approved plans.
- Milestone tracking.
- Blocker detection.
- Weekly review.

Acceptance:
- Owners are only assigned when confirmed.
- Proposed estimates are labeled.
- Progress is traceable to task records.

## Phase 5 — Controlled external actions

**Goal:** optionally automate approved publishing or communication.

Prerequisites:
- Connected platform tools.
- Account authorization.
- Approval UI/flow.
- Audit log.
- Retry/error handling.
- Clear rollback or correction procedure where possible.

Acceptance:
- No external action occurs without explicit approval.
- Agent reports actual action results; it never claims success before confirmation.

## Architecture questions to resolve later

Do not prematurely decide these in the knowledge documents:
- Single agent with skills versus multiple specialized agents.
- Which memory store and retrieval strategy to use.
- Whether decision records live in files, database, or both.
- Which platform connectors are available and authorized.
- How approval and audit events are represented.
- Which capabilities belong in Core versus project-specific layer.

Resolve these through requirements, design, and ADRs when the corresponding phase is approved.
