import {describe,expect,it} from "vitest";
import {speechConstructor} from "./speech";
describe("browser voice availability",()=>{it("returns null when no speech API exists",()=>{expect(speechConstructor({} as Window)).toBeNull()});it("recognizes prefixed browser support",()=>{const constructor=function(){};expect(speechConstructor({webkitSpeechRecognition:constructor} as unknown as Window)).toBe(constructor)})});
