import {describe,expect,it,vi} from "vitest";
import {loadNotifications} from "./notification-client";
describe("notification loading",()=>{
 it("loads the list and independent unread count",async()=>{const request=vi.fn(async(path:string)=>path.endsWith("unread-count")?{count:7}:{data:[{id:"one",title:"Task",body:null,readAt:null,createdAt:"2026-01-01"}]});const result=await loadNotifications(request);expect(result.count).toBe(7);expect(result.items[0].id).toBe("one");expect(request).toHaveBeenCalledTimes(2)});
 it("reports failures rather than inventing an empty list",async()=>{await expect(loadNotifications(async()=>{throw new Error("offline")})).rejects.toThrow("offline")});
});
