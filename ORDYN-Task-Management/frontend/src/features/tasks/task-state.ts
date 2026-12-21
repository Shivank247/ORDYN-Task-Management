export function isCurrentResult(requestId:number,currentRequestId:number,workspaceId:string,currentWorkspaceId:string){return requestId===currentRequestId&&workspaceId===currentWorkspaceId}
export function pageCount(total:number,pageSize:number){return Math.max(1,Math.ceil(total/pageSize))}
export function localDateTime(value:string|null){if(!value)return "";const date=new Date(value);if(Number.isNaN(date.getTime()))return "";const pad=(n:number)=>String(n).padStart(2,"0");return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`}
export function isoDateTime(value:string){if(!value)return null;const date=new Date(value);if(Number.isNaN(date.getTime()))throw new Error("Enter a valid date and time.");return date.toISOString()}
export function dependencyOptions<T extends { id: string }>(nodes:T[],edges:{predecessorId:string;successorId:string}[],taskId:string):T[]{
  const existing=new Set(edges.filter(edge=>edge.successorId===taskId).map(edge=>edge.predecessorId));
  return nodes.filter(node=>node.id!==taskId&&!existing.has(node.id));
}
