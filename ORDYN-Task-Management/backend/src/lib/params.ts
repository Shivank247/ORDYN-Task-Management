import { z } from "zod";
export class ParameterError extends Error { constructor(public readonly field:string){super(`Invalid ${field}`)} }
export function uuid(value: unknown, field: string): string { const parsed=z.string().uuid().safeParse(value); if(!parsed.success) throw new ParameterError(field); return parsed.data; }
