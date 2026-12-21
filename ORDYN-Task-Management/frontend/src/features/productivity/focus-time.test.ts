import {describe,expect,it} from "vitest";
import {displayedElapsed} from "./focus-time";
describe("focus display",()=>{
 it("adds active time without changing persisted elapsed time",()=>{expect(displayedElapsed({status:"ACTIVE",elapsedSeconds:30,activeSince:"2026-01-01T00:00:00Z"},Date.parse("2026-01-01T00:00:12Z"))).toBe(42)});
 it("does not advance paused sessions or go backwards on clock skew",()=>{const now=Date.parse("2025-12-31T23:59:00Z");expect(displayedElapsed({status:"PAUSED",elapsedSeconds:30,activeSince:null},now)).toBe(30);expect(displayedElapsed({status:"ACTIVE",elapsedSeconds:30,activeSince:"2026-01-01T00:00:00Z"},now)).toBe(30)});
});
