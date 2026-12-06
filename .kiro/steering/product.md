# Product Steering — Agent Harness

Agent Harness is a Unified, Modular, Orchestrated AI Runtime.

Build a reusable runtime for agents, skills, tasks, workflows, context, tools, and artifacts.

Priorities:
1. Core before Dashboard.
2. Local-first.
3. Hybrid orchestration: propose plan, obtain user approval, execute.
4. Five Core modules only:
   - Agent & Skill Runtime
   - Task & Execution Engine
   - Orchestration Engine
   - Context & Memory Engine
   - Tool Integration Layer

Do not expand scope into video editing, media generation, marketplace, distributed execution, or advanced memory during the initial foundation milestone.

The Dashboard is a future control plane that consumes Core APIs. It must not own Core business logic.
