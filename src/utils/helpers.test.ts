import { describe, expect, it } from "vitest";

import {
  preferredTimeZoneToISO,
  setToPrefferedTimeZone,
} from "@/utils/helpers";

describe("preferredTimeZoneToISO", () => {
  it.each([
    ["summer", "2026-07-15T10:00", "2026-07-15T08:00:00.000Z"],
    ["winter", "2026-12-15T10:00", "2026-12-15T09:00:00.000Z"],
  ])("reads the input as Berlin time in %s", (_season, input, iso) => {
    expect(preferredTimeZoneToISO(input)).toBe(iso);
  });

  it("does not shift a value that is loaded and saved again", () => {
    const iso = "2026-07-15T08:00:00.000Z";
    expect(preferredTimeZoneToISO(setToPrefferedTimeZone(iso))).toBe(iso);
  });
});
