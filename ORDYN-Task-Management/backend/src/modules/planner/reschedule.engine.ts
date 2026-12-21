import type { Interval } from "./scheduling.engine.js";

export interface Candidate {
  id: string;
  estimatedMinutes: number | null;
  startsAt: Date | null;
  dueAt: Date | null;
  blocked: boolean;
  predecessorIds?: string[];
}

/** Plans in priority order when dependencies allow, without changing stored data. */
export function previewPlan(working: Interval, occupied: Interval[], tasks: Candidate[]) {
  if (working.end <= working.start) throw new Error("Invalid working interval");
  const busy = occupied.filter(x => x.end > x.start).map(x => ({start:new Date(Math.max(+x.start,+working.start)),end:new Date(Math.min(+x.end,+working.end))})).filter(x=>x.end>x.start).sort((a,b)=>+a.start-+b.start);
  const proposals: {taskId:string;start:Date;end:Date}[] = [];
  const unscheduled: {taskId:string;reason:string}[] = [];
  const remaining = [...tasks];
  const finished = new Map<string, Date>();
  while (remaining.length) {
    const index = remaining.findIndex(task => (task.predecessorIds ?? []).every(id => finished.has(id) || !remaining.some(candidate => candidate.id === id)));
    if (index < 0) { remaining.forEach(task => unscheduled.push({taskId:task.id,reason:"Dependency cycle"})); break; }
    const [task] = remaining.splice(index,1);
    const dependencies = task.predecessorIds ?? [];
    if (task.blocked && (!dependencies.length || dependencies.some(id => !finished.has(id)))) { unscheduled.push({taskId:task.id,reason:"Incomplete dependency cannot be scheduled"}); continue; }
    if (!task.estimatedMinutes || task.estimatedMinutes <= 0) { unscheduled.push({taskId:task.id,reason:"Missing effort estimate"}); continue; }
    let cursor = Math.max(+working.start,task.startsAt ? +task.startsAt : 0,...dependencies.map(id=>+(finished.get(id) ?? working.start)));
    const duration = task.estimatedMinutes * 60000;
    for (const block of busy) { if (cursor + duration <= +block.start) break; if (cursor < +block.end) cursor = +block.end; }
    const end=cursor+duration;
    if (end>+working.end || (task.dueAt && end>+task.dueAt)) { unscheduled.push({taskId:task.id,reason:"No available slot before deadline or working-day end"}); continue; }
    const interval={start:new Date(cursor),end:new Date(end)};
    proposals.push({taskId:task.id,...interval}); finished.set(task.id,interval.end); busy.push(interval); busy.sort((a,b)=>+a.start-+b.start);
  }
  return {proposals,unscheduled};
}
