import { apiRequest } from "../../lib/http";

type Page<T> = { data: T[]; meta: { total: number } };
export async function fetchWorkspaceTasks<T extends { id:string }>(workspaceId:string, fetchPage:(path:string)=>Promise<Page<T>> = apiRequest<Page<T>>):Promise<T[]> {
  const items = new Map<string,T>();
  let page = 1;
  while (true) {
    const query = new URLSearchParams({workspaceId,limit:"100",page:String(page)});
    const result = await fetchPage(`/tasks?${query}`);
    for (const item of result.data) items.set(item.id,item);
    if (!result.data.length || page * 100 >= result.meta.total) break;
    page++;
  }
  return [...items.values()];
}
