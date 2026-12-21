import { useEffect, useState } from "react";
import { apiRequest } from "../../lib/http";
import { dependencyOptions } from "./task-state";

type Node = { id: string; title: string; status: string };
type Edge = { predecessorId: string; successorId: string };
type Graph = { nodes: Node[]; edges: Edge[] };

export function TaskDependencies({ workspaceId, taskId, onChanged }: { workspaceId: string; taskId: string; onChanged?:()=>void }) {
  const [graph, setGraph] = useState<Graph>({ nodes: [], edges: [] });
  const [selected, setSelected] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const path = `/dependencies/graph/${workspaceId}`;

  async function refresh() { setGraph(await apiRequest<Graph>(path)); }
  useEffect(() => {
    let active = true;
    void apiRequest<Graph>(path).then(value => { if (active) setGraph(value); })
      .catch(e => { if (active) setError(e instanceof Error ? e.message : "Could not load dependencies."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [workspaceId, taskId]);

  const incoming = graph.edges.filter(edge => edge.successorId === taskId);
  const available = dependencyOptions(graph.nodes, graph.edges, taskId);
  async function add() {
    if (!selected) return;
    setBusy(true); setError("");
    try {
      await apiRequest(`/dependencies/${workspaceId}`, { method: "POST", body: { predecessorId: selected, successorId: taskId } });
      setSelected(""); await refresh(); onChanged?.();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not add dependency."); }
    finally { setBusy(false); }
  }
  async function remove(edge: Edge) {
    setBusy(true); setError("");
    try { await apiRequest(`/dependencies/${workspaceId}/${edge.predecessorId}/${edge.successorId}`, { method: "DELETE" }); await refresh(); onChanged?.(); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not remove dependency."); }
    finally { setBusy(false); }
  }
  return <section aria-label="Task dependencies"><h3>Depends on</h3>
    {loading ? <p role="status">Loading dependencies…</p> : incoming.length ? <ul>{incoming.map(edge => {
      const node = graph.nodes.find(item => item.id === edge.predecessorId);
      return <li key={edge.predecessorId}>{node?.title ?? "Unavailable task"} {node?.status === "COMPLETED" ? "(completed)" : "(not completed)"} <button type="button" disabled={busy} onClick={() => void remove(edge)}>Remove</button></li>;
    })}</ul> : <p>No prerequisite tasks.</p>}
    <label>Prerequisite <select value={selected} onChange={e => setSelected(e.target.value)} disabled={loading || busy}><option value="">Select a task</option>{available.map(node => <option key={node.id} value={node.id}>{node.title}</option>)}</select></label>
    <button type="button" disabled={!selected || busy || loading} onClick={() => void add()}>Add dependency</button>
    {error && <p role="alert">{error}</p>}
  </section>;
}
