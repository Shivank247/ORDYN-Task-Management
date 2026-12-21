import {describe,expect,it} from "vitest";
import {duration,localDayRange,localWeekRange} from "./shared";
describe("productivity date and duration formatting",()=>{
 it("covers the local day with exclusive next-day boundary",()=>{const date=new Date(2026,1,28,12),range=localDayRange(date);expect(new Date(range.from).getDate()).toBe(28);expect(new Date(range.to).getDate()).toBe(1)});
 it("starts weekly statistics on Monday",()=>{const range=localWeekRange(new Date(2026,0,4));expect(new Date(range.from).getDay()).toBe(1);expect(new Date(range.to).getDay()).toBe(1)});
 it("renders recorded durations without inventing seconds",()=>{expect(duration(3661)).toBe("1h 1m");expect(duration(0)).toBe("0h 0m")});
});
