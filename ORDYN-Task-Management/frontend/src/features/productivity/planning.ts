import { isoDateTime } from "../tasks/task-state";
export function planningInterval(start:string,end:string){
 const startsAt=isoDateTime(start),endsAt=isoDateTime(end);
 if(!startsAt||!endsAt||startsAt>=endsAt)throw new Error("Choose a valid start and end time.");
 return {startsAt,endsAt};
}
export function acceptanceBlocks(proposals:{taskId:string;start:string;end:string}[]){return proposals.map(p=>({taskId:p.taskId,startsAt:p.start,endsAt:p.end}))}
