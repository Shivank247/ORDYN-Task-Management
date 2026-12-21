type Missed={id:string;taskId:string};
type Original={blockId:string;taskId:string;oldStartsAt:string;oldEndsAt:string};
type Proposal={taskId:string;start:string;end:string};
export function hasOtherSelectedBlock(block:Missed,blocks:Missed[],selected:string[]){return blocks.some(other=>other.id!==block.id&&other.taskId===block.taskId&&selected.includes(other.id))}
export function recoveryReplacements(originals:Original[],proposals:Proposal[]){return proposals.flatMap(proposal=>{const original=originals.find(item=>item.taskId===proposal.taskId);return original?[{...original,startsAt:proposal.start,endsAt:proposal.end}]:[]})}
