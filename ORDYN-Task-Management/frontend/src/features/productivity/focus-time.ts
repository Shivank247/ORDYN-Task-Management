export function displayedElapsed(session:{status:string;elapsedSeconds:number;activeSince:string|null},now:number){
 if(session.status!=="ACTIVE"||!session.activeSince)return session.elapsedSeconds;
 const start=Date.parse(session.activeSince);
 return Number.isFinite(start)?session.elapsedSeconds+Math.max(0,Math.floor((now-start)/1000)):session.elapsedSeconds;
}
