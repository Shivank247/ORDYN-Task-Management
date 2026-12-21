import {describe,expect,it} from "vitest";
import {assignableRoles,canManageMember} from "./permissions";
describe("membership controls",()=>{
 it("prevents self and owner management through role controls",()=>{expect(canManageMember("OWNER","OWNER",false)).toBe(false);expect(canManageMember("OWNER","MEMBER",true)).toBe(false)});
 it("limits admin authority and assignable roles",()=>{expect(canManageMember("ADMIN","ADMIN",false)).toBe(false);expect(canManageMember("ADMIN","MEMBER",false)).toBe(true);expect(assignableRoles("ADMIN")).toEqual(["MEMBER","VIEWER"]);expect(assignableRoles("VIEWER")).toEqual([])});
});
