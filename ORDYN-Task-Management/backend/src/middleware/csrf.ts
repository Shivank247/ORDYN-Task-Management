import type { NextFunction, Request, Response } from "express";
import crypto from "node:crypto";
const cookie = { httpOnly: false, secure: process.env.NODE_ENV === "production", sameSite: "strict" as const, path: "/api" };
export function issueCsrfToken(res: Response) { const token=crypto.randomBytes(32).toString("base64url"); res.cookie("ordyn_csrf",token,{...cookie,maxAge:8*60*60_000}); return token; }
export function csrfProtection(req: Request,res: Response,next: NextFunction) { const supplied=req.header("x-csrf-token"); const stored=req.cookies?.ordyn_csrf; if(typeof stored!=="string"||typeof supplied!=="string"||! /^[A-Za-z0-9_-]{43}$/.test(stored)||! /^[A-Za-z0-9_-]{43}$/.test(supplied)||!crypto.timingSafeEqual(Buffer.from(stored),Buffer.from(supplied))) return res.status(403).json({error:{code:"CSRF_INVALID",message:"CSRF validation failed"}}); next(); }
