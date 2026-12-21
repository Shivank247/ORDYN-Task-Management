import {describe,expect,it} from "vitest";
import {validateProductionConfig} from "./runtime.js";
describe("production configuration",()=>{
 const valid={NODE_ENV:"production",JWT_ACCESS_SECRET:"a".repeat(32),DATABASE_URL:"postgresql://user:pass@database.example/app",DIRECT_URL:"postgresql://user:pass@database.example/app",CLIENT_ORIGIN:"https://app.example.com"};
 it("allows valid production settings and development without production secrets",()=>{expect(()=>validateProductionConfig(valid)).not.toThrow();expect(()=>validateProductionConfig({NODE_ENV:"development"})).not.toThrow()});
 it("rejects insecure origins and missing credentials without exposing values",()=>{for(const origin of ["http://app.example.com","https://app.example.com/path","https://user:pass@app.example.com"]){expect(()=>validateProductionConfig({...valid,CLIENT_ORIGIN:origin})).toThrow("exact HTTPS origin")}expect(()=>validateProductionConfig({...valid,JWT_ACCESS_SECRET:"short"})).toThrow("JWT_ACCESS_SECRET");expect(()=>validateProductionConfig({...valid,DATABASE_URL:"not-a-url"})).toThrow("DATABASE_URL")});
});
