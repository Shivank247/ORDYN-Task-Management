import {describe,expect,it} from "vitest";
import {profileUpdate,settingsUpdate} from "./settings.schema.js";
describe("settings validation",()=>{
 it("accepts valid names and rejects privileged fields",()=>{expect(profileUpdate.parse({displayName:"  Sam  "}).displayName).toBe("Sam");expect(profileUpdate.safeParse({displayName:"Sam",email:"other@example.com"}).success).toBe(false)});
 it("accepts supported time zones and themes and rejects invalid values",()=>{expect(settingsUpdate.safeParse({timezone:"Asia/Kolkata",theme:"dark"}).success).toBe(true);expect(settingsUpdate.safeParse({timezone:"Not/AZone"}).success).toBe(false);expect(settingsUpdate.safeParse({theme:"neon"}).success).toBe(false);expect(settingsUpdate.safeParse({}).success).toBe(false)});
});
