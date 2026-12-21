import { z } from "zod";
export const profileUpdate=z.object({displayName:z.string().trim().min(1).max(120)}).strict();
export const settingsUpdate=z.object({theme:z.enum(["light","dark","system"]).optional(),timezone:z.string().min(1).max(100).refine(value=>{try{new Intl.DateTimeFormat("en",{timeZone:value});return true}catch{return false}},"Invalid time zone").optional()}).strict().refine(value=>Object.keys(value).length>0,"No settings supplied");
