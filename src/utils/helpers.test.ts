import { describe, expect, it } from "vitest";

import {
  isSameWallClock,
  isValidPassword,
  passwordRequirements,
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

describe("password rules", () => {
  const passwordOfLength = (length: number) => "Aa1!".padEnd(length, "x");

  it.each([
    [7, false],
    [8, true],
    [72, true],
    [73, false],
  ])("with %i characters is valid: %s", (length, valid) => {
    expect(isValidPassword(passwordOfLength(length))).toBe(valid);
  });

  it.each([
    ["8 bis 72 Zeichen", "Aa1!"],
    ["Ein Großbuchstabe", "valid-passw0rd"],
    ["Ein Kleinbuchstabe", "VALID-PASSW0RD"],
    ["Eine Zahl", "Valid-Password"],
    ["Ein Sonderzeichen (z. B. ! ? # -)", "ValidPassw0rd"],
    ["Ein Sonderzeichen (z. B. ! ? # -)", "Gültig Passw0rd€"],
  ])("reports only the missing rule: %s", (rule, password) => {
    const failed = passwordRequirements
      .filter((requirement) => !requirement.test(password))
      .map((requirement) => requirement.text);
    expect(failed).toEqual([rule]);
    expect(isValidPassword(password)).toBe(false);
  });
});
