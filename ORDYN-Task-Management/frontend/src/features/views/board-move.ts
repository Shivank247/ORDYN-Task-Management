export async function persistBoardMove<T>(previous:T, optimistic:T, apply:(value:T)=>void, persist:()=>Promise<unknown>):Promise<void>{
  apply(optimistic);
  try { await persist(); } catch(error) { apply(previous); throw error; }
}
