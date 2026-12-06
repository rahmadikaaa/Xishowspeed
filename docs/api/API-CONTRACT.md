# Initial API Contract

**Base path:** `/api/v1` (proposed)  
**Transport:** HTTP/JSON  
**Status:** Initial contract. First-milestone decisions D1, D4, and D9 (ADR-0001) are applied.

## 1. General conventions

- JSON request and response bodies.
- UUID identifiers.
- UTC timestamps in ISO 8601 format.
- API DTOs are distinct from persistence models.
- Errors use a consistent structure (section 8).
- Mutating operations should be safe against accidental duplicate submission where practical; idempotency support is an open implementation detail.
- **Execution is synchronous** (D1). A request that runs work returns after the work finishes. There are no `202` responses in the first milestone.
- **No authentication** (D9). The server binds to localhost. Actors such as `requested_by` and `approved_by` are the configured operator ID, not a request field.

## 2. Health

### `GET /health`

Response `200`:

```json
{
  "status": "ok",
  "service": "agent-harness-core",
  "version": "0.1.0"
}
```

## 3. Tasks

### `POST /tasks`

Request:

```json
{
  "objective": "Prepare a structured research summary",
  "input": {
    "topic": "Example topic"
  }
}
```

Response `201`:

```json
{
  "task_id": "uuid",
  "status": "pending",
  "created_at": "2026-01-01T00:00:00Z"
}
```

### `GET /tasks/{task_id}`

Returns task identity, objective, status, timestamps, and the active workflow reference if one exists.

### `GET /tasks/{task_id}/executions`

Returns executions associated with the task, including status and timestamps.

## 4. Plans and workflows

Plans are not edited in the first milestone (D4). To change a plan, reject it and create a new one.

### `POST /tasks/{task_id}/plans`

Creates a proposed plan for the task, synchronously. The new workflow gets the next `plan_version` for the task.

Fails with `409 INVALID_STATE_TRANSITION` if the task already has a workflow in `awaiting_approval`, `approved`, or `running`.

Response `201`:

```json
{
  "workflow_id": "uuid",
  "task_id": "uuid",
  "plan_version": 1,
  "status": "awaiting_approval",
  "steps": [
    {
      "step_id": "uuid",
      "name": "Research",
      "objective": "Collect relevant information",
      "sequence": 1,
      "depends_on": [],
      "agent_id": "mock-research-agent",
      "skill_ids": ["research-basics"],
      "status": "pending"
    }
  ]
}
```

### `POST /workflows/{workflow_id}/approve`

Approves a plan and makes it eligible for execution. Records `approved_at` and `approved_by`. Fails with `409` unless the workflow is `awaiting_approval`.

### `POST /workflows/{workflow_id}/reject`

Rejects a plan. Records `rejected_at` and `rejected_by`. A rejected workflow must not execute. The task returns to `pending`, so a new plan can be requested. Fails with `409` unless the workflow is `awaiting_approval`.

### `GET /workflows/{workflow_id}`

Returns workflow metadata, `plan_version`, and step status.

## 5. Executions

### `POST /workflows/{workflow_id}/execute`

Runs an approved workflow to completion and returns the result. Response `200` contains the final workflow status (`completed` or `failed`), step statuses, and execution references. A workflow that fails during execution is a successful call with `status: failed`, not an HTTP error.

If the workflow is not `approved`, return `409 INVALID_STATE_TRANSITION`.

### `GET /executions/{execution_id}`

Returns execution status, agent assignment, loaded skills (id and version), result/artifact references, and error information.

### `POST /executions/{execution_id}/cancel` (P1, not in the first milestone)

Reserved route. Not implemented until the cancellation stage (Implementation Plan Stage 8). With synchronous execution (D1) no request can arrive while an execution runs, so cancellation semantics are defined when that stage starts.

## 6. Registries

### `GET /agents`
Lists registered agents.

### `GET /skills`
Lists registered skills.

### `GET /tools`
Lists registered tools.

Registry responses must not expose secrets or private adapter configuration.

## 7. HTTP status codes

| Status | Meaning | Error code |
|---|---|---|
| `200` | Successful read or action | none |
| `201` | Resource created | none |
| `400` | The request cannot be parsed: malformed JSON, wrong content type | `VALIDATION_ERROR` |
| `404` | Resource does not exist | `NOT_FOUND` |
| `409` | The request is valid but conflicts with current state, including an invalid lifecycle transition | `INVALID_STATE_TRANSITION` |
| `422` | The request parses but fails schema or semantic validation, such as a missing `objective` | `VALIDATION_ERROR` |
| `500` | Unexpected internal or persistence failure | `INTERNAL_ERROR` |

Reserved, not used in the first milestone:
- `202`: asynchronous operations (D1).
- `401` and `403`: API authentication and authorization (D9).

Tool and provider failures are recorded on the execution or tool invocation. They do not change the HTTP status of the call that reports them. A tool permission denial is recorded the same way, with error code `PERMISSION_DENIED`. It is not returned as `403`.

## 8. Error response

```json
{
  "error": {
    "code": "INVALID_STATE_TRANSITION",
    "message": "The workflow has not been approved.",
    "correlation_id": "uuid"
  }
}
```

Messages must not contain secrets or stack traces. The `correlation_id` matches the Event records created for the request.

## 9. Open API decisions

- Pagination and filtering conventions.
- Idempotency key policy.
- Event streaming mechanism (polling first; SSE/WebSocket deferred).
- Cancellation request semantics (decided at Stage 8, with SDD D6).
