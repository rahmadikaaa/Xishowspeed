# Project Context Understanding — Dika × IShowSpeed

**Status:** Reference document, draft for Dika's review.
**Purpose:** Preserve a shared understanding of the project and its agent ecosystem for future agent development. It summarizes and connects existing documents. It does not replace them and does not change any decision.
**Written by:** AI Agent Architect (onboarding mission). **Baseline:** repository at commit `dad23e3`.

## 0. How to read the status tags

| Tag | Meaning |
|---|---|
| **CONFIRMED** | Decided by Dika, in the creative canon or in an explicit owner decision. |
| **DOCUMENTED** | Written in the existing architecture or design documents. Not necessarily built. |
| **IMPLEMENTED** | Exists in the repository and was seen there. |
| **PLANNED** | Intended future work, not yet approved in detail. |
| **RECOMMENDED** | The architect's suggestion. Not a decision. |
| **OPEN** | Unresolved. Needs a decision. |

These tags are separate from the information labels in `agent/02-operating-rules.md` (CONFIRMED, DRAFT, PROPOSED, RECOMMENDED, REPORTED, VERIFIED, UNKNOWN), which agents must apply to project content.

## 1. Mission and identity

- **Identity:** "ONE NATION. ONE LANGUAGE. ONE DREAM." (CONFIRMED, `knowledge/01`).
- **Origin:** Dika wants to thank IShowSpeed for using Bahasa Indonesia and for introducing Indonesia to a global audience.
- **Two connected goals:**
  - A. Deliver a sincere thank-you message to Speed.
  - B. Build Dika's community from zero, around his story and his dream of one day going live with a world streamer.
- **What success is not:** views, a Speed response, or a collaboration. These are outside anyone's control and must not be promised.

## 2. Objectives and ownership

- Dika is project owner and final decision-maker for story, identity, creative direction, and important changes (CONFIRMED).
- Panji helps record Dika. The role is not wider unless Dika decides so (CONFIRMED, `knowledge/06`).
- Friends may help only when availability and role are actually agreed. Proposed team structures are not commitments.
- Agents are assistants and operational workers. They never own the project direction.

## 3. Knowledge architecture

All paths are under `docs/DIKA-ISHOWSPEED-AGENT-DOCS/`.

| Document | Holds | Authority |
|---|---|---|
| `knowledge/01-project-context` | Identity, objectives, ownership, scope boundary | Project identity |
| `knowledge/02-creative-canon` | Debut video decisions, locked lines, guardrails | **Source of truth** for the main video |
| `knowledge/03-research-context` | Background on Speed and Indonesia from third-party material | Context only, not a decision source |
| `knowledge/04-fact-check-register` | Claim statuses (UNVERIFIED, CHECKING, VERIFIED, DISPUTED, OUTDATED, DO NOT USE) | Truth status of claims |
| `knowledge/05-content-strategy` | Platform roles, pillars, 30-day plan, KPIs | Guidance for supporting content |
| `knowledge/06-community-operations` | Community rules, team, escalation | Operational guidance |
| `agent/01` to `agent/05` | Charter, operating rules, capability map, workflows, roadmap | Agent behavior (DOCUMENTED, proposals) |

Rules that apply across the layer:
- Knowledge does not automatically become a decision. Research cannot change the canon. Strategy cannot change the main video's dialogue.
- **Creative precedence:** latest explicit decision from Dika, then the canon, then earlier drafts, then agent recommendations.
- **Factual precedence:** primary source, then reputable independent source, then existing research notes (discovery only), then labeled agent inference.
- **Scope precedence:** repository baseline and approved ADRs, then explicit Dika decisions, then this agent design, then recommendations.
- Knowledge is loaded per task, not in full (`agent/02` §1). It is not copied into agent definitions and not placed in `.kiro/steering/`.

## 4. Creative canon and constraints

Only a summary. The canon itself is authoritative.

**Locked (CONFIRMED):**
- Scene 1 dialogue: "Sama-sama, Speed!" and "Gue Dika, gue dari Indonesia."
- Scene 5 voice-over: "Speed, kalau suatu hari lo kembali ke Indonesia, rumah ini selalu terbuka buat lo."
- Scene 6 dialogue: four agreed lines, then a pause, no further dialogue, fade to black, then the end card.
- The agreed scene order.
- Format and style: 9:16, Indonesian audio, English subtitles, no corner cam, full-screen Dika on camera only at opening and ending.

**Not final (DRAFT or OPEN):**
- Final duration.
- Full script for Scenes 2 to 4.
- All statistics in Scene 2 (UNVERIFIED).
- Storyboard, footage list, music, schedule, and distribution strategy.

**Hard truth constraints:**
- Raja Ampat visuals are AI-generated and symbolic. Never imply Dika has been there.
- Never claim Speed knows Dika, has seen the content, or will collaborate. Never invent Speed's motives or quotes.
- No CTA in the main video without approval. No generic tourism-ad framing.

## 5. Agent ecosystem vision

- **Long-term (CONFIRMED by Dika):** a specialized multi-agent ecosystem.
- **First step (CONFIRMED by Dika):** one agent, the **Project Context & Decision Assistant**, built on reusable skills. This is an MVP strategy, not a cancellation of the vision.
- **Candidate domains (PLANNED, from the capability map):** creative, research and fact-check, content planning, community, analytics, coordination, and gated external actions.
- Which of these become separate agents and which stay as skills is OPEN. It will be decided from validated usage, not in advance.

## 6. Agent responsibilities and authority boundaries

From `agent/01` and `agent/02` (DOCUMENTED):

| Action | Authority |
|---|---|
| Retrieve and summarize project context | May do |
| Draft ideas | May do, labeled as draft |
| Recommend a strategy | May do, labeled as recommendation |
| Change approved creative canon | Must request approval |
| Publish or send anything externally | Explicit approval required |
| Spend money | Explicit approval required |
| Change project identity or objective | Dika only |
| Mark a claim VERIFIED | Only with traceable evidence |

Standing prohibitions: no autonomous posting or messaging as Dika, no contact with Speed or third parties, no buying engagement, no commitments on Dika's behalf.

## 7. How the pieces relate

```
Knowledge  ──provides context to──►  Agent  ──uses──►  Skills ──call──► Tools
                                       │
                          runs as steps in a Workflow
                                       │
                      each step is a Task with Executions
                                       │
              observed through Execution Graph, Plan, Timeline in the Dashboard
```

| Concept | Meaning here | Is it the same as... |
|---|---|---|
| Knowledge | Project facts and decisions (the six knowledge documents) | Not an agent |
| Agent | A named worker with identity, capabilities, boundaries | Not a workflow, not a skill |
| Skill | Reusable procedure or instruction, versioned | Not an agent |
| Tool | A callable action, gated by a per-agent allowlist | Not a skill |
| Workflow | An ordered plan of steps, approved before it runs | Not a dashboard view |
| Task / Execution | A requested unit of work / one attempt at it | Not the same as a workflow step |
| Harness | The runtime that manages and records all of the above | Not project knowledge |

**Terminology warning (RECOMMENDED):** `.agents/skills/` in this repository holds skills for the *development assistant* working on the repo (ponytail, show-me, egm-*). They are not Agent Harness skills. Harness skills are a separate concept defined by the domain model, and project-agent skills must not be mixed into that directory without a decision.

## 8. Existing Agent Harness context

**DOCUMENTED (Foundation Pack, `docs/00` to `docs/03`, ADR-0001):**
- Five Core modules: Agent & Skill Runtime, Task & Execution Engine, Orchestration Engine, Context & Memory Engine, Tool Integration Layer.
- Hybrid orchestration: propose plan, user approves, then execute. Execution before approval is not allowed.
- Agent and skill definitions are repository files loaded into a read-only registry (D7). Tool access is a per-agent allowlist, default deny (D5). Execution is synchronous in the first milestone (D1).
- Local-first modular monolith. No microservices, brokers, or distributed workers without an ADR.
- Staged delivery plan: Stages 0 to 9. Core stages 0 to 7 produce a mock-agent vertical slice behind an HTTP API.

**IMPLEMENTED (seen in the repository):**
- The M1 Dashboard in `apps/dashboard` (Next.js, TypeScript, Tailwind). It is read-only and uses GET only.
- Views: Overview, Agents, Skills, Tools, Tasks, Workflows, Plan, Timeline, Execution Graph, Creative Flows.
- A mock adapter (default) and a runtime HTTP adapter. The runtime adapter has been verified only against recorded API-contract samples.
- A plan-file adapter. There is no real plan file approved yet (OD-DB-03).

**NOT IMPLEMENTED:**
- The Core (`src/agent_harness/` does not exist). No live API, registry loader, executor, or orchestrator.
- Therefore no agent can run in the Harness today.

**Known Core gaps (from the M1 spec):** no list-tasks or list-workflows endpoint (G-01, G-02), no events endpoint (G-03), no step timestamps (G-04), no creative-flow or artifact-read API (G-06).

## 9. Development philosophy

CONFIRMED by Dika:
- Agile and incremental. Each increment has a clear objective, reuses existing Harness concepts, delivers a small verifiable result, and is validated before the next one.
- The absence of the Core does not stop project-specific preparation. Definitions, knowledge mappings, skills, tools, and workflow specs can be prepared while the Core evolves.
- Do not build all Core stages before the first agent, and do not integrate every capability at once.
- Avoid unnecessary architecture changes.

## 10. Terminology

| Term | Definition |
|---|---|
| Debut video | The first main video. Its decisions live in the creative canon. |
| Supporting content | Any other content (clips, Shorts, behind the scenes). It must not change the debut video's canon. |
| Locked | Approved by Dika and not changeable without his approval. |
| Canon | `knowledge/02-creative-canon.md`. |
| Pillar | One of Gratitude, Indonesia, Dika, Community, The Dream. |
| Status label | One of the information labels in §0 (project content). |
| Evidence status | UNVERIFIED, CHECKING, VERIFIED, DISPUTED, OUTDATED, DO NOT USE (claims only). |
| Approval gate | An action that requires Dika's explicit approval (`agent/02` §5). |
| Output envelope | The conceptual result structure: task, status, domain, summary, artifact, sources, assumptions, open questions, approval required. |
| Core | The Agent Harness runtime (not yet implemented). |
| Dashboard | The M1 control plane (implemented, read-only, mock-first). |

## 11. Decisions approved by the project owner

| # | Decision | Source |
|---|---|---|
| 1 | The Core is intentionally not built yet. Preparation of agent specs continues in parallel. | Owner feedback, this mission |
| 2 | Development is Agile and incremental, with a small validated result per increment. | Same |
| 3 | The first agent is the **Project Context & Decision Assistant**. | Same |
| 4 | The first agent retrieves context, distinguishes information status, identifies conflicts, and helps maintain decisions. It must not change confirmed decisions on its own. | Same |
| 5 | The long-term vision remains a multi-agent ecosystem. The first agent plus reusable skills is an MVP strategy. | Same |
| 6 | The two documents `agent/06` and `agent/07` may be created. | Same |
| 7 | Earlier owner decisions: canon decisions, Panji's recording role, and the dashboard decisions in ADR-0002. | Canon, `knowledge/06`, ADR-0002 |

## 12. Open questions

Each question is genuinely unresolved in the documents.

1. **Approval of read-only runs.** The Harness requires an approved plan before any execution. Does a read-only Q&A need approval each time, or can a pre-approved plan template cover it? (The architecture document does not say.)
2. **Decision records.** Where do they live (files, database, or both)? What does the agent write directly, if anything, and who confirms?
3. **Agent and skill definition file format and location.** D7 says files in the repository, but the format belongs to Core Stage 2 and is not specified yet.
4. **Retrieval method.** Reading named documents and sections is enough today. When is something more needed?
5. **Output approval.** Approval in the Harness applies to plans. How approval of an output (a canon change, a decision record) is represented is not defined.
6. **Where project knowledge lives for the Harness.** The pack's README suggests `docs/knowledge/` and `docs/agent/`, but the files are under `docs/DIKA-ISHOWSPEED-AGENT-DOCS/`.
7. **Single agent versus several.** Deferred by `agent/05`. Deferred again here until the first agent is validated.
8. **Dashboard plan source** (OD-DB-03). Still undecided, so the Plan and Timeline views have no real project data.
9. **Dashboard visibility of this agent** before the Core exists. Showing it means adding mock fixtures to the Dashboard source, which is a code change and needs approval.
