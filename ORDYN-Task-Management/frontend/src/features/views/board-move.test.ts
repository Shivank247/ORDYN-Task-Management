import {describe,expect,it,vi} from "vitest";
import {persistBoardMove} from "./board-move";
describe("board status persistence",()=>{
  it("retains the optimistic status after a successful save",async()=>{const apply=vi.fn();await persistBoardMove("TODO","COMPLETED",apply,async()=>{});expect(apply.mock.calls).toEqual([["COMPLETED"]])});
  it("restores the previous status when saving fails",async()=>{const apply=vi.fn();await expect(persistBoardMove("TODO","COMPLETED",apply,async()=>{throw new Error("offline")})).rejects.toThrow("offline");expect(apply.mock.calls).toEqual([["COMPLETED"],["TODO"]])});
});
