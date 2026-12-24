import { describe, expect, it } from "vitest";

import {
  isSameWallClock,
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

  it("uses the first occurrence of a repeated time", () => {
    expect(preferredTimeZoneToISO("2026-10-25T02:30")).toBe(
      "2026-10-25T00:30:00.000Z",
    );
  });

  it.each(["2026-03-29T02:00", "2026-03-29T02:30", "2026-03-29T02:59"])(
    "rejects the skipped time %s",
    (input) => {
      expect(preferredTimeZoneToISO(input)).toBeNull();
    },
  );

  it.each([
    ["2026-03-29T01:59", "2026-03-29T00:59:00.000Z"],
    ["2026-03-29T03:00", "2026-03-29T01:00:00.000Z"],
    ["2026-10-25T01:59", "2026-10-24T23:59:00.000Z"],
    ["2026-10-25T03:00", "2026-10-25T02:00:00.000Z"],
  ])("accepts %s next to a clock change", (input, iso) => {
    expect(preferredTimeZoneToISO(input)).toBe(iso);
  });

  it("does not shift a value that is loaded and saved again", () => {
    const iso = "2026-07-15T08:00:00.000Z";
    expect(preferredTimeZoneToISO(setToPrefferedTimeZone(iso))).toBe(iso);
  });
});

describe("isSameWallClock", () => {
  it("ignores how the browser formats seconds", () => {
    const saved = setToPrefferedTimeZone("2026-10-25T01:30:00.000Z");
    expect(isSameWallClock("2026-10-25T02:30", saved)).toBe(true);
    expect(isSameWallClock("2026-10-25T02:30:00", saved)).toBe(true);
  });

  it("detects edits, clearing and an untouched empty field", () => {
    expect(isSameWallClock("2026-10-25T02:31", "2026-10-25T02:30")).toBe(false);
    expect(isSameWallClock("", "2026-10-25T02:30")).toBe(false);
    expect(isSameWallClock("", "")).toBe(true);
  });
});
