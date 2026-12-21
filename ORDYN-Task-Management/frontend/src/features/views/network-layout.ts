export type NetworkNode={id:string;title:string;status:string;blocked:boolean};
export type NetworkEdge={predecessorId:string;successorId:string};
/** Assign stable columns by prerequisite depth; unexpected cycles stay visible. */
export function layoutNetwork(nodes:NetworkNode[],edges:NetworkEdge[]){
 const ids=new Set(nodes.map(node=>node.id)),depth=new Map(nodes.map(node=>[node.id,0])),incoming=new Map(nodes.map(node=>[node.id,0]));
 const valid=edges.filter(edge=>ids.has(edge.predecessorId)&&ids.has(edge.successorId));
 for(const edge of valid)incoming.set(edge.successorId,(incoming.get(edge.successorId)??0)+1);
 const queue=nodes.filter(node=>incoming.get(node.id)===0).map(node=>node.id).sort();
 while(queue.length){const id=queue.shift();if(id===undefined)break;for(const edge of valid.filter(edge=>edge.predecessorId===id)){depth.set(edge.successorId,Math.max(depth.get(edge.successorId)??0,(depth.get(id)??0)+1));const count=(incoming.get(edge.successorId)??1)-1;incoming.set(edge.successorId,count);if(count===0){queue.push(edge.successorId);queue.sort()}}}
 const rows=new Map<number,number>();return nodes.map(node=>{const column=depth.get(node.id)??0,row=rows.get(column)??0;rows.set(column,row+1);return {...node,position:{x:column*260,y:row*100}}});
}
