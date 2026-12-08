// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WorkflowDesigner } from "@/components/WorkflowDesigner";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
afterEach(cleanup);
const empty = { name: "", nodes: [] };
describe("WorkflowDesigner", () => {
  it("builds nodes and connects them with a drawn edge", () => {
    render(<WorkflowDesigner contentId="c" workflowId={null} initial={empty} plan={[]} canWrite />);
    fireEvent.click(screen.getByText("+ Tugas"));
    fireEvent.click(screen.getByText("+ Persetujuan"));
    fireEvent.click(screen.getByLabelText(/Tugas \(n1\)/));
    expect(screen.getByTestId("edge-n1-n2")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Hapus node"));
    expect(screen.queryByTestId("edge-n1-n2")).toBeNull();
  });
  it("shows an Markdown preview with errors before anything is imported", () => {
    render(<WorkflowDesigner contentId="c" workflowId={null} initial={empty} plan={[]} canWrite />);
    fireEvent.change(screen.getByLabelText("Markdown"), { target: { value: "# Alur\n- A (id: a; after: hilang)\n" } });
    fireEvent.click(screen.getByText("Pratinjau"));
    expect(screen.getByTestId("md-preview")).toHaveTextContent(/hilang.*tidak ada/);
    expect(screen.getByText("Impor ke builder")).toBeDisabled();
    expect(screen.queryByTestId("node-a")).toBeNull();
  });
  it("imports a valid preview into the builder and offers generation only after saving", () => {
    render(<WorkflowDesigner contentId="c" workflowId={null} initial={empty} plan={[]} canWrite />);
    fireEvent.change(screen.getByLabelText("Markdown"), { target: { value: "# Alur\n- A (id: a)\n- B (id: b; after: a)\n" } });
    fireEvent.click(screen.getByText("Pratinjau"));
    fireEvent.click(screen.getByText("Impor ke builder"));
    expect(screen.getByTestId("edge-a-b")).toBeInTheDocument();
    expect(screen.queryByText("Hasilkan tugas")).toBeNull();
  });
});
