import {describe,expect,it} from "vitest";
import {acceptanceBlocks,planningInterval} from "./planning";
describe("planning requests",()=>{
 it("validates the working interval before requesting a preview",()=>{expect(()=>planningInterval("2026-01-01T12:00","2026-01-01T09:00")).toThrow();expect(()=>planningInterval("","")).toThrow()});
 it("converts explicit local working hours to instants",()=>{const result=planningInterval("2026-01-01T09:00","2026-01-01T17:00");expect(new Date(result.endsAt).getTime()-new Date(result.startsAt).getTime()).toBe(8*3600000)});
 it("maps proposed blocks to the acceptance contract without changing times",()=>{expect(acceptanceBlocks([{taskId:"task",start:"start",end:"end"}])).toEqual([{taskId:"task",startsAt:"start",endsAt:"end"}])});
});
