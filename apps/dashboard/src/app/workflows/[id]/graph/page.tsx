import { ExecutionGraphView } from "@/features/execution-graph/ExecutionGraphView";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ExecutionGraphView workflowId={id} />;
}
