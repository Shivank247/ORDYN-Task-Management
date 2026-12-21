import {describe,it,expect} from "vitest";
import {calendarRange} from "./CalendarWorkspace";
describe("calendar ranges",()=>{it("uses calendar month boundaries across a year",()=>{const {start,end}=calendarRange(new Date(2025,11,15),"month");expect([start.getFullYear(),start.getMonth(),start.getDate()]).toEqual([2025,11,1]);expect([end.getFullYear(),end.getMonth(),end.getDate()]).toEqual([2026,0,1])});it("starts a week on Monday",()=>{const {start,end}=calendarRange(new Date(2026,0,4),"week");expect(start.getDay()).toBe(1);expect(end.getDay()).toBe(1)})});
