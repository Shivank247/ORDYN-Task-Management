import crypto from "node:crypto";
import jwt from "jsonwebtoken";
const secret = () => { const value = process.env.JWT_ACCESS_SECRET; if (!value || value.length < 32) throw new Error("JWT_ACCESS_SECRET must be configured with at least 32 characters"); return value; };
export const createOpaqueToken = () => crypto.randomBytes(48).toString("base64url");
export const hashToken = (token: string) => crypto.createHash("sha256").update(token).digest("hex");
export const signAccessToken = (userId: string, sessionId:string) => jwt.sign({ sub: userId, sid:sessionId, typ: "access" }, secret(), { expiresIn: "15m", issuer: "ordyn", algorithm:"HS256" });
export function verifyAccessToken(token:string):{sub:string;sid:string;typ:"access";exp:number} { const p=jwt.verify(token,secret(),{issuer:"ordyn",algorithms:["HS256"]});if(typeof p==="string"||typeof p.sub!=="string"||typeof p.sid!=="string"||p.typ!=="access"||typeof p.exp!=="number")throw new Error("Invalid access token");return {sub:p.sub,sid:p.sid,typ:"access",exp:p.exp}; }
