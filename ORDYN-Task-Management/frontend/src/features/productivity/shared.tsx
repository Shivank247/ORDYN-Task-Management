import { useEffect, useState } from "react";
import { apiRequest } from "../../lib/http";
import {chooseWorkspace,preferredWorkspace,rememberWorkspace} from "../workspaces/workspace-selection";

export type Workspace={id:string;name:string};
export type Task={id:string;title:string;status:string;dueAt:string|null};
export type Block={id:string;taskId:string;startsAt:string;endsAt:string};
export function useWorkspaces(){
 const [workspaces,setWorkspaces]=useState<Workspace[]>([]),[workspace,setWorkspace]=useState(""),[error,setError]=useState(""),[loading,setLoading]=useState(true);
 useEffect(()=>{let active=true;void apiRequest<{data:Workspace[]}>("/workspaces").then(result=>{if(active){setWorkspaces(result.data);setWorkspace(chooseWorkspace(result.data,preferredWorkspace()))}}).catch(e=>{if(active)setError(e instanceof Error?e.message:"Unable to load workspaces.")}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[]);
 return {workspaces,workspace,setWorkspace:(id:string)=>{rememberWorkspace(id);setWorkspace(id)},error,loading};
}
export function WorkspaceSelector({workspaces,value,onChange}:{workspaces:Workspace[];value:string;onChange:(value:string)=>void}){return <label>Workspace <select value={value} onChange={e=>onChange(e.target.value)}>{workspaces.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>}
export function localDayRange(date:Date){const from=new Date(date.getFullYear(),date.getMonth(),date.getDate());const to=new Date(from);to.setDate(to.getDate()+1);return {from:from.toISOString(),to:to.toISOString()}}
export function localWeekRange(date:Date){const start=new Date(date.getFullYear(),date.getMonth(),date.getDate());start.setDate(start.getDate()-(start.getDay()+6)%7);const end=new Date(start);end.setDate(end.getDate()+7);return {from:start.toISOString(),to:end.toISOString()}}
export function duration(seconds:number){const mins=Math.floor(Math.max(0,seconds)/60);return `${Math.floor(mins/60)}h ${mins%60}m`}
