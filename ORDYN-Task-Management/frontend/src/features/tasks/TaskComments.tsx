import { useEffect, useRef, useState } from "react";
import { apiRequest } from "../../lib/http";

type Comment = { id: string; body: string; createdAt: string; user: { id: string; displayName: string } };
type Member = {userId:string;user:{displayName:string}};
export function TaskComments({ workspaceId, taskId }: { workspaceId: string; taskId: string }) {
  const [comments, setComments] = useState<Comment[]>([]), [text, setText] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState(""), [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState(""), [editing, setEditing] = useState<string | null>(null), [draft, setDraft] = useState("");
  const [members,setMembers]=useState<Member[]>([]),[mentions,setMentions]=useState<string[]>([]);
  const pending = useRef<{ fingerprint: string; key: string } | null>(null);
  const path = `/collaboration/${workspaceId}/tasks/${taskId}/comments`;
  async function refresh() { const result = await apiRequest<{ data: Comment[] }>(path); setComments(result.data); }
  useEffect(() => {
    let active = true;
    void apiRequest<{ data: Comment[] }>(path).then(result => { if (active) setComments(result.data); }).catch(e => { if (active) setError(e instanceof Error ? e.message : "Could not load comments."); }).finally(() => { if (active) setLoading(false); });
    void apiRequest<{ user: { id: string } }>("/auth/me").then(result => { if (active) setUserId(result.user.id); }).catch(() => { /* Read access is independent; editing stays unavailable. */ });
    void apiRequest<{data:Member[]}>(`/workspaces/${workspaceId}/members`).then(result=>{if(active)setMembers(result.data)}).catch(()=>{if(active)setError("Could not load workspace members for mentions.")});
    return () => { active = false; };
  }, [workspaceId, taskId]);
  async function post() {
    const body = text.trim(); if (!body) return;
    const mentionUserIds=[...mentions].sort();const fingerprint=JSON.stringify({body,mentionUserIds});
    if (!pending.current || pending.current.fingerprint !== fingerprint) pending.current = { fingerprint, key: crypto.randomUUID() };
    setBusy(true); setError("");
    try { await apiRequest(path, { method: "POST", body: { body,mentionUserIds }, key: pending.current.key }); pending.current = null; setText(""); setMentions([]); await refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not post comment."); } finally { setBusy(false); }
  }
  async function save(comment: Comment) {
    if (!draft.trim()) return; setBusy(true); setError("");
    try { await apiRequest(`/collaboration/${workspaceId}/comments/${comment.id}`, { method: "PATCH", body: { body: draft.trim() } }); setEditing(null); await refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not edit comment."); } finally { setBusy(false); }
  }
  async function remove(comment: Comment) {
    if (!window.confirm("Delete this comment?")) return; setBusy(true); setError("");
    try { await apiRequest(`/collaboration/${workspaceId}/comments/${comment.id}`, { method: "DELETE" }); await refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not delete comment."); } finally { setBusy(false); }
  }
  return <section aria-label="Task comments"><h3>Comments</h3>
    {loading ? <p role="status">Loading comments…</p> : comments.length ? <ul>{comments.map(comment => <li key={comment.id}><strong>{comment.user.displayName}</strong>: {editing === comment.id ? <><label>Edit comment<textarea value={draft} maxLength={10000} onChange={e => setDraft(e.target.value)} /></label><button type="button" disabled={busy || !draft.trim()} onClick={() => void save(comment)}>Save comment</button><button type="button" onClick={() => setEditing(null)}>Cancel edit</button></> : <>{comment.body}{comment.user.id === userId && <> <button type="button" disabled={busy} onClick={() => { setDraft(comment.body); setEditing(comment.id); }}>Edit</button> <button type="button" disabled={busy} onClick={() => void remove(comment)}>Delete</button></>}</>}</li>)}</ul> : <p>No comments yet.</p>}
    <label>New comment <textarea value={text} maxLength={10000} onChange={e => setText(e.target.value)} /></label><fieldset><legend>Mention workspace members</legend>{members.filter(m=>m.userId!==userId).map(m=><label key={m.userId}><input type="checkbox" checked={mentions.includes(m.userId)} disabled={busy} onChange={e=>setMentions(old=>e.target.checked?[...old,m.userId]:old.filter(id=>id!==m.userId))}/>{m.user.displayName}</label>)}</fieldset><button type="button" disabled={busy || !text.trim()} onClick={() => void post()}>Post comment</button>{error && <p role="alert">{error}</p>}
  </section>;
}
