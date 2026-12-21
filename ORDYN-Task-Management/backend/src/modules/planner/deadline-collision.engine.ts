import { capacity, overlap, type Interval } from "./scheduling.engine.js";
export interface PlannedBlock extends Interval { id:string; taskId:string|null; dueAt:Date|null; startsAt:Date|null; blocked:boolean }
export interface Conflict { code:string; blockIds:string[]; message:string }
export function detectConflicts(working:Interval, blocks:PlannedBlock[]):Conflict[] {
 const out:Conflict[]=[];
 for(let i=0;i<blocks.length;i++){const b=blocks[i];if(b.end<=b.start)out.push({code:"INVALID_INTERVAL",blockIds:[b.id],message:"End must follow start."});for(let j=i+1;j<blocks.length;j++)if(overlap(b,blocks[j]))out.push({code:"OVERLAP",blockIds:[b.id,blocks[j].id],message:"Schedule blocks overlap."});if(b.dueAt&&b.end>b.dueAt)out.push({code:"DEADLINE",blockIds:[b.id],message:"Block finishes after the task deadline."});if(b.startsAt&&b.start<b.startsAt)out.push({code:"TASK_START",blockIds:[b.id],message:"Block begins before the task start."});if(b.blocked)out.push({code:"BLOCKED",blockIds:[b.id],message:"Task has an incomplete predecessor."});}
 const valid=blocks.filter(b=>b.end>b.start);const total=valid.reduce((sum,b)=>sum+(+b.end-+b.start)/60000,0);if(total>capacity(working,[]).workingMinutes)out.push({code:"OVER_CAPACITY",blockIds:valid.map(b=>b.id),message:"Planned workload exceeds working capacity."});return out;
}
