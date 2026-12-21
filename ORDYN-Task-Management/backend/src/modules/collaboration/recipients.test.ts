import { describe,it,expect } from "vitest";import { selectRecipients } from "./recipients.js";
describe("comment recipients",()=>{it("deduplicates mentions and filters nonmembers, author and opt-outs",()=>{expect(selectRecipients([{userId:"a",enabled:true},{userId:"b",enabled:false},{userId:"c",enabled:true}], ["a","a","b","unknown","c"],"c","a")).toEqual([{userId:"a",type:"MENTION"}])})});
