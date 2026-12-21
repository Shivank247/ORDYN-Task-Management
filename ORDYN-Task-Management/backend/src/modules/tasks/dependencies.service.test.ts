import { describe, expect, it } from "vitest";
import { createsCycle, dependencyChains } from "./dependencies.service.js";
describe("Orbit Network",()=>{const edges=[{predecessorId:"a",successorId:"b"},{predecessorId:"b",successorId:"c"}];it("allows acyclic edges",()=>expect(createsCycle(edges,"c","d")).toBe(false));it("rejects direct and indirect cycles",()=>{expect(createsCycle(edges,"c","a")).toBe(true);expect(createsCycle(edges,"a","a")).toBe(true)});it("returns chains",()=>expect(dependencyChains(edges,"a")).toEqual([["a","b","c"]]));});
