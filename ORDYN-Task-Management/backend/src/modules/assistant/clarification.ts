import type { Intent } from "./intent.js";
export function planningClarification(intent:Intent){return {intent,answer:"Working hours are needed to produce an accurate plan.",supportingData:{},recommendations:[],proposedActions:[],requiredClarification:{fields:["startsAt","endsAt"],message:"Provide the start and end of your working interval as ISO timestamps with UTC offsets."}}}
