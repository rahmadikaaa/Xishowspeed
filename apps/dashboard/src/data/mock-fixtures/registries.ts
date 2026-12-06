// ALL DATA IN THIS DIRECTORY IS FICTIONAL MOCK DATA (FR-DB-MOK-001). Only the mock adapter may import it.
// Names are fictional on purpose. Every record carries provenance "mock".
const P = { provenance: "mock" } as const;

export const agents = [
  { id: "agent-alpha", name: "Sample Alpha Agent", description: "Fictional agent used for mock data.", capabilities: ["skill-gather", "skill-draft"], configuration_ref: "mock-config-alpha", allowed_tool_ids: ["tool-lookup", "tool-notes"], status: "active", ...P },
  { id: "agent-beta", name: "Sample Beta Agent", description: "Fictional agent with no tools.", capabilities: [], configuration_ref: "mock-config-beta", allowed_tool_ids: [], status: "active", ...P },
  { id: "agent-gamma", name: "Sample Gamma Agent", description: "Fictional retired agent.", capabilities: ["skill-publish"], allowed_tool_ids: ["tool-notes"], status: "disabled", ...P },
];

export const skills = [
  { id: "skill-gather", name: "Sample Gather Skill", description: "Fictional skill.", version: "1.0.0", status: "active", input_schema: { type: "object", properties: { topic: { type: "string" } } }, output_schema: { type: "object" }, ...P },
  { id: "skill-draft", name: "Sample Draft Skill", description: "Fictional skill.", version: "2.1.0", status: "active", ...P },
  { id: "skill-publish", name: "Sample Publish Skill", description: "Fictional skill.", version: "0.3.0", status: "deprecated", ...P },
];

export const tools = [
  { id: "tool-lookup", name: "Sample Lookup Tool", description: "Fictional read-only tool.", input_schema: { type: "object" }, output_schema: { type: "object" }, permission_policy_ref: "mock-policy-read", status: "active", ...P },
  { id: "tool-notes", name: "Sample Notes Tool", description: "Fictional notes tool.", input_schema: { type: "object" }, output_schema: { type: "object" }, permission_policy_ref: "mock-policy-write", status: "active", ...P },
];
