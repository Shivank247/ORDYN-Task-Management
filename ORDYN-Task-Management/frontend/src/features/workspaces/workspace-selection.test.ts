import {describe,expect,it} from "vitest";
import {chooseWorkspace} from "./workspace-selection";
describe("workspace selection",()=>{it("only restores a workspace in the authorized list",()=>{const spaces=[{id:"one"},{id:"two"}];expect(chooseWorkspace(spaces,"two")).toBe("two");expect(chooseWorkspace(spaces,"revoked")).toBe("one");expect(chooseWorkspace([],"two")).toBe("")})});
