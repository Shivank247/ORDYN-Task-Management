export function chooseWorkspace<T extends {id:string}>(spaces:T[],preferred:string|null){return spaces.find(space=>space.id===preferred)?.id??spaces[0]?.id??""}
export function preferredWorkspace(){try{return localStorage.getItem("ordynWorkspace")}catch{return null}}
export function rememberWorkspace(id:string){try{if(id)localStorage.setItem("ordynWorkspace",id);else localStorage.removeItem("ordynWorkspace")}catch{/* Selection still works without browser storage. */}}
