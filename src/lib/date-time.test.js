import { describe, expect, it } from "bun:test";
import {
  dateKeyInTimeZone,
  dateTimeLocalInZone,
  dateTimeLocalToIso,
  formatDateOnly,
} from "./date-time";

describe("account time-zone helpers", () => {
  it("uses the selected zone to determine the local calendar day", () => {
    const instant = "2026-12-04T20:00:00.000Z";
    expect(dateKeyInTimeZone(instant, "UTC")).toBe("2026-12-04");
    expect(dateKeyInTimeZone(instant, "Asia/Kolkata")).toBe("2026-12-05");
  });

  it("round-trips a scheduled local time through the selected zone", () => {
    const instant = dateTimeLocalToIso("2026-12-05T07:07", "Asia/Kolkata");
    expect(instant).toBe("2026-12-05T01:37:00.000Z");
    expect(dateTimeLocalInZone(instant, "Asia/Kolkata")).toBe("2026-12-05T07:07");
  });

  it("does not shift calendar-only values to a neighbouring day", () => {
    expect(formatDateOnly("2026-12-05", { month: "2-digit", day: "2-digit", year: "numeric" })).toBe("12/05/2026");
  });
});