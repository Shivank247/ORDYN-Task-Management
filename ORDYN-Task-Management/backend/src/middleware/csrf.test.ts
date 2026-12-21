import { describe,it,expect,vi } from "vitest";
import express from "express";
import cookieParser from "cookie-parser";
import request from "supertest";
import { csrfProtection,issueCsrfToken } from "./csrf.js";
const app=express();app.use(cookieParser());app.get("/api/token",(_req,res)=>res.json({token:issueCsrfToken(res)}));app.post("/api/protected",csrfProtection,(_req,res)=>res.status(204).end());
describe("CSRF validation",()=>{it("accepts matching generated cookie and header",async()=>{const agent=request.agent(app);const response=await agent.get("/api/token");expect((await agent.post("/api/protected").set("X-CSRF-Token",response.body.token)).status).toBe(204)});it("rejects missing, mismatched and malformed tokens without throwing",async()=>{const agent=request.agent(app);const response=await agent.get("/api/token");expect((await agent.post("/api/protected")).status).toBe(403);expect((await agent.post("/api/protected").set("X-CSRF-Token",String(response.body.token).replace(/^./,"!"))).status).toBe(403);expect((await request(app).post("/api/protected").set("Cookie","ordyn_csrf=%C3%A9").set("X-CSRF-Token","e")).status).toBe(403)});});
