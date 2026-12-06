# Domain Model

**Version:** 0.2. Aligned with SDD 0.3 and ADR-0001 decisions D1–D5, D7, D9.

## 1. Domain vocabulary

| Term | Definition |
|---|---|
| Agent | An execution identity with declared capabilities and configuration |
| Skill | Reusable instructions or procedures that an agent can load |
| Task | A user-requested unit of work |
| Workflow | A proposed or approved coordination plan. A rejected plan is never edited. A new plan is a new Workflow with the next `plan_version`. |
| Workflow Step | A unit of work within a workflow |
| Execution | A concrete attempt to perform a task or workflow step |
| Context | Information made available to an execution |
| Artifact | A file or structured output produced or referenced by work |
| Tool | A callable capability exposed through a controlled interface |
| Tool Invocation | A recorded attempt to call a registered tool |
| Event | An immutable record that a lifecycle transition or traceable action happened |
| Operator | The single local user, identified by a configured operator ID |

## 2. Entity relationships

```mermaid
erDiagram
    AGENT ||--o{ AGENT_SKILL : supports
    SKILL ||--o{ AGENT_SKILL : assigned
    TASK ||--o{ EXECUTION : has
    TASK ||--o{ WORKFLOW : planned_as
    WORKFLOW ||--|{ WORKFLOW_STEP : contains
    WORKFLOW_STEP ||--o{ EXECUTION : produces
    AGENT ||--o{ EXECUTION : assigned_to
    EXECUTION ||--o{ EXECUTION_SKILL : loads
    EXECUTION ||--o{ TOOL_INVOCATION : makes
    EXECUTION ||--o{ ARTIFACT : produces
    TASK ||--o{ CONTEXT_ENTRY : owns
    EXECUTION ||--o{ CONTEXT_ENTRY : references
    TOOL ||--o{ TOOL_INVOCATION : invoked_as
```

`EVENT` records refer to any entity by `entity_type` and `entity_id`. They are not drawn as relationships.

## 3. Entity definitions

### Agent
- `id`
- `name`
- `description`
- `capabilities`
- `configuration_ref`
- `allowed_tool_ids` (list of Tool IDs. Empty means no tool is allowed.)
- `status`
- `created_at`
- `updated_at`

### Skill
- `id`
- `name`
- `description`
- `version`
- `instruction_source` or `content_ref`
- `input_schema` (optional)
- `output_schema` (optional)
- `status`

Agent and Skill definitions are files in the repository, loaded into a read-only registry at startup (ADR-0001 D7). `AGENT_SKILL` is the compatibility relation declared in those definitions.

### Task
- `id`
- `objective`
- `input_payload`
- `status`
- `created_at`
- `updated_at`
- `requested_by` (operator ID)

### Workflow
- `id`
- `task_id`
- `status`
- `plan_version` (starts at 1 per task, increments for each new plan)
- `created_at`
- `approved_at`
- `approved_by` (operator ID)
- `rejected_at`
- `rejected_by` (operator ID)

### Workflow Step
- `id`
- `workflow_id`
- `name`
- `objective`
- `sequence`
- `depends_on`
- `agent_id` (nullable until assignment. Required before the workflow can be `awaiting_approval`.)
- `skill_ids`
- `status`

### Execution
- `id`
- `task_id`
- `workflow_step_id` (nullable for direct task execution)
- `agent_id`
- `status`
- `attempt`
- `started_at`
- `completed_at`
- `result_ref`
- `error_code`
- `error_message`

### Execution Skill
One row per skill loaded for an execution.
- `execution_id`
- `skill_id`
- `skill_version`

The version is stored so a trace stays valid after a skill file changes (FR-TE-004, AS-03).

### Context Entry
- `id`
- `task_id`
- `execution_id` (optional)
- `scope` (`task` or `shared`)
- `key`
- `value` or `value_ref`
- `created_at`
- `created_by`

### Artifact
- `id`
- `task_id`
- `execution_id`
- `name`
- `media_type`
- `size_bytes`
- `checksum`
- `storage_ref`
- `created_at`

### Tool
- `id`
- `name`
- `description`
- `input_schema`
- `output_schema`
- `permission_policy_ref`
- `status`

### Tool Invocation
- `id`
- `tool_id`
- `execution_id`
- `status`
- `input_ref` (redacted/safe representation)
- `output_ref`
- `error_code`
- `started_at`
- `completed_at`

### Event
- `id`
- `type` (for example `execution.started`)
- `timestamp`
- `correlation_id` (created per API request)
- `entity_type`
- `entity_id`
- `payload` (redacted)

Events are append-only. Event retention is open (SDD D10).

## 4. Lifecycle states

Approval belongs to Workflow. Task status is a coarse summary of the task's workflow and has no approval states (ADR-0001 D3).

### Task
`pending → planned → in_progress → completed`

Alternative terminal states: `failed`, `cancelled`.

- `planned`: an active workflow exists (`awaiting_approval`, `approved`, or `running`).
- When the active workflow is rejected, the task returns to `pending` so a new plan can be requested.
- `in_progress`: the workflow is `running`. `completed` and `failed` follow the workflow outcome.

### Workflow
`draft → awaiting_approval → approved → running → completed`

Alternative terminal states: `rejected`, `failed`, `cancelled`.

### Workflow Step
`pending → running → completed`

Alternative terminal states: `failed`, `skipped`, `cancelled`.

- `skipped`: the step never started because an earlier step failed.
- A step's status follows its execution. The step is `running` while its execution is `running`.

### Execution
`queued → running → completed`

Alternative terminal states: `failed`, `cancelled`.

Transitions must be implemented as explicit domain operations. Direct arbitrary assignment to status is not permitted.

## 5. Domain invariants

1. A workflow belongs to exactly one task.
2. A workflow step belongs to exactly one workflow.
3. A workflow cannot enter `running` until approved.
4. An execution must reference a valid agent assignment before it starts.
5. Selected skills must exist and be compatible with the assigned agent.
6. A dependent workflow step cannot start until all required dependencies have completed successfully.
7. Tool invocation must be associated with an execution.
8. Tool permission must be evaluated before adapter invocation. A tool not in the agent's `allowed_tool_ids` is denied.
9. Artifact references must resolve to stored artifact metadata.
10. Shared context must be explicitly exposed to the receiving execution.
11. Terminal states cannot transition back to active states without creating a new attempt or workflow version.
12. Every lifecycle transition produces an Event, committed in the same transaction as the state change.
13. A task has at most one workflow in `awaiting_approval`, `approved`, or `running` at a time.
14. A workflow is never edited after it is persisted as `awaiting_approval`. Changing a plan means rejecting it and creating a new workflow with the next `plan_version`.
15. Every execution has exactly one `EXECUTION_SKILL` row per loaded skill.

## 6. Relationship and ownership notes

- Agent-to-Skill is many-to-many.
- Task-to-Execution is one-to-many.
- Task-to-Workflow is one-to-many over plan versions. Invariant 13 limits how many are active.
- Workflow-to-Step is one-to-many.
- Execution-to-Tool Invocation is one-to-many.
- Execution-to-Artifact is one-to-many.
- Task context is visible to executions belonging to that task, subject to context policy.
- Shared context is not globally visible; it is explicitly granted within a workflow/task boundary.

## 7. Plan editing (deferred, not removed)

The first milestone has no plan editing. The user changes a plan by rejecting it and requesting a new one (invariant 14). Editing a plan before approval stays on the long-term roadmap. Its design is not yet decided and will need a new ADR.

## 8. Open domain decisions

- Whether execution retries create a new execution record or increment attempt within one record (SDD D6). The recommendation is a new record per attempt. Retries are P1.
- Artifact retention and deletion policy (SDD D8).
- Context value size limits and secret classification.
- Event retention (SDD D10).
