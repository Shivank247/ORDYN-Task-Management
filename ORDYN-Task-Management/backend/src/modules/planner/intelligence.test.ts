import { describe,it,expect } from "vitest";
import { prioritize } from "./prioritization.engine.js";
import { taskHealth } from "./task-health.engine.js";
const now=new Date("2026-01-10T00:00:00Z");
describe("planner intelligence",()=>{it("prioritizes actionable tasks and excludes completed",()=>{const base={priority:"HIGH" as const,dueAt:null,estimatedMinutes:null,downstreamCount:0};const result=prioritize([{...base,id:"blocked",status:"TODO",blocked:true},{...base,id:"ready",status:"TODO",blocked:false},{...base,id:"done",status:"COMPLETED",blocked:false}],now);expect(result.map(x=>x.taskId)).toEqual(["ready","blocked"])});it("reports overdue and missing planning data",()=>{expect(taskHealth({status:"TODO",dueAt:new Date("2026-01-01"),startsAt:null,estimatedMinutes:null,updatedAt:now,blocked:true},now)).toEqual(["overdue","blocked","missing effort estimate"])});});
