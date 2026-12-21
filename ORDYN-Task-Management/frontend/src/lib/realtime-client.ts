import {io,type Socket} from "socket.io-client";
import {apiBase,checkSession} from "./http";
export function connectEvents(workspaceId:string,events:string[],onEvent:()=>void):()=>void{
 const socket:Socket=io(import.meta.env.VITE_SOCKET_URL??new URL(apiBase,window.location.origin).origin,{withCredentials:true});let disposed=false,timer:ReturnType<typeof setTimeout>|undefined,checking=false;
 const retry=()=>{if(disposed||timer||checking)return;timer=setTimeout(()=>{timer=undefined;if(disposed)return;checking=true;let again=false;void checkSession().then(status=>{if(!disposed&&status==="ready")socket.connect();else if(status==="error")again=true}).catch(()=>{again=true}).finally(()=>{checking=false;if(!disposed&&again)retry()})},2000)};
 socket.on("connect",()=>{if(workspaceId)socket.emit("workspace:join",workspaceId);onEvent()});socket.on("disconnect",reason=>{if(reason==="io server disconnect")retry()});socket.on("connect_error",()=>retry());for(const event of events)socket.on(event,onEvent);
 return()=>{disposed=true;if(timer)clearTimeout(timer);socket.disconnect()};
}
