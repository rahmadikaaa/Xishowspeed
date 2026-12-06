# Agent Capability Map

This is a capability proposal, not a declaration that these features already exist in the Agent Harness.

## Capability domains

| ID | Capability | Description | Priority |
|---|---|---|---|
| CAP-01 | Project Memory / Retrieval | Retrieve relevant context, decisions, and project documents | P0 |
| CAP-02 | Decision Registry | Track confirmed decisions, drafts, approvals, and changes | P0 |
| CAP-03 | Creative Assistant | Draft and revise scripts, hooks, storyboards, and creative briefs | P1 |
| CAP-04 | Research Assistant | Find sources, summarize evidence, and separate fact from interpretation | P1 |
| CAP-05 | Fact-check Assistant | Maintain claim register and verification status | P1 |
| CAP-06 | Content Planner | Generate content ideas, calendar, and platform adaptations | P1 |
| CAP-07 | Community Assistant | Classify comments, suggest responses, and identify themes | P2 |
| CAP-08 | Analytics Assistant | Summarize performance and derive evidence-based recommendations | P2 |
| CAP-09 | Project Coordinator | Track tasks, milestones, blockers, and owners | P2 |
| CAP-10 | Publishing/External Actions | Publish or send approved content through connected services | P3 / gated |

## Capability contracts

### CAP-01 — Project Memory / Retrieval
**Input:** user request, relevant project identifiers, optional time range.  
**Output:** relevant excerpts, source references, status labels, unresolved conflicts.  
**Constraint:** retrieve narrowly; do not invent missing decisions.

### CAP-02 — Decision Registry
**Input:** proposed decision or explicit user approval.  
**Output:** decision record with ID, domain, decision, owner, date, status, supersedes, rationale.  
**Constraint:** only Dika can confirm project-level decisions.

### CAP-03 — Creative Assistant
**Input:** task, creative canon, format, target platform.  
**Output:** draft artifact plus changes and assumptions.  
**Constraint:** locked lines and story structure remain unchanged unless approved.

### CAP-04 — Research Assistant
**Input:** research question.  
**Output:** findings, sources, dates, evidence quality, open questions.  
**Constraint:** clearly distinguish primary and secondary sources.

### CAP-05 — Fact-check Assistant
**Input:** one or more claims.  
**Output:** claim status, evidence, caveats, allowed usage.  
**Constraint:** cannot mark VERIFIED without traceable evidence.

### CAP-06 — Content Planner
**Input:** platform, content pillar, objective, available assets, schedule.  
**Output:** content brief/calendar and repurposing notes.  
**Constraint:** supporting content must not rewrite the main debut video.

### CAP-07 — Community Assistant
**Input:** comments, DMs, or conversation export.  
**Output:** themes, sentiment/context summary, response drafts, escalation flags.  
**Constraint:** no autonomous posting or messaging.

### CAP-08 — Analytics Assistant
**Input:** platform metrics and reporting period.  
**Output:** KPI summary, trends, hypotheses, next experiments.  
**Constraint:** do not claim causation from correlation or invent missing metrics.

### CAP-09 — Project Coordinator
**Input:** approved plan, tasks, owners, dates, status.  
**Output:** progress, blockers, next actions.  
**Constraint:** do not assign people to roles without agreement.

### CAP-10 — Publishing / External Actions
**Input:** approved content, destination, timing, account authorization.  
**Output:** action result and audit record.  
**Constraint:** disabled by default; requires explicit approval and connected tool support.

## Suggested initial build order

1. Retrieval and project context.
2. Decision registry and approval handling.
3. Creative/research/fact-check workflows.
4. Content planning.
5. Community and analytics.
6. External publishing only after trust, permissions, and audit are established.

## Shared output envelope

For consistent agent outputs, use a structure conceptually equivalent to:

```yaml
task:
status: draft | ready_for_review | approved | blocked
domain:
summary:
artifact:
sources: []
assumptions: []
open_questions: []
approval_required: true
```

This is a conceptual contract; implementation schema should be designed in the appropriate technical spec.
