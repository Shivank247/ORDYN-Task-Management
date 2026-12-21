import { describe, expect, it, vi } from "vitest";
import { fetchWorkspaceTasks } from "./paged-tasks";

describe("workspace task paging", () => {
  it("fetches subsequent pages and deduplicates repeated records", async () => {
    const first=Array.from({length:100},(_,i)=>({id:String(i)}));
    const fetchPage=vi.fn().mockResolvedValueOnce({data:first,meta:{total:102}}).mockResolvedValueOnce({data:[{id:"99"},{id:"100"}],meta:{total:102}});
    const tasks=await fetchWorkspaceTasks("workspace",fetchPage);
    expect(tasks).toHaveLength(101);
    expect(fetchPage).toHaveBeenCalledTimes(2);
    expect(fetchPage.mock.calls[1][0]).toContain("page=2");
  });
  it("propagates failed page requests",async()=>{
    await expect(fetchWorkspaceTasks("workspace",async()=>{throw new Error("offline")})).rejects.toThrow("offline");
  });
});
