import { TZDate, tzOffset } from "@date-fns/tz";
import { format } from "date-fns";

export const getURL = () => {
  let url = process.env.NEXT_PUBLIC_SITE_URL!;
  // Make sure to include `https://` when not localhost.
  url = url.includes("http") ? url : `https://${url}`;
  // Make sure to including trailing `/`.
  url = url.charAt(url.length - 1) === "/" ? url : `${url}/`;
  return url;
};

export const safeRelativePath = (next: string | null | undefined) => {
  if (!next) return "";
  const path = next.replace(/^\/+/, "");
  return /^[A-Za-z0-9\-_/]*$/.test(path) ? path : "";
};

export function normalizeEmail(email: string) {
  return email
    .trim()
    .toLowerCase()
    .replace(/@googlemail\.com$/, "@gmail.com");
}

const TIMEZONE = "Europe/Berlin";
const MINUTE_IN_MS = 60 * 1000;
const DAY_IN_MS = 24 * 60 * MINUTE_IN_MS;

export function createCurrentTimestamp() {
  const zonedDate = new TZDate(new Date(), TIMEZONE);
  return format(zonedDate, "yyyy-MM-dd'T'HH:mm:ss.SSS");
}

export function setToPrefferedTimeZone(dateString: string) {
  if (!dateString) {
    return "";
  }
  // Parse the input string and move it to Berlin time
  const zonedDate = new TZDate(new Date(dateString), TIMEZONE);
  return format(zonedDate, "yyyy-MM-dd'T'HH:mm:ss.SSS");
}

function wallClockToMs(wallClock: string) {
  return Date.parse(`${wallClock}Z`);
}

export function isSameWallClock(a: string, b: string) {
  return a === b || wallClockToMs(a) === wallClockToMs(b);
}

// When clocks change, a skipped time returns null and a repeated time means its first occurrence.
export function preferredTimeZoneToISO(wallClock: string) {
  const wallClockMs = wallClockToMs(wallClock);
  const [instant] = [-DAY_IN_MS, DAY_IN_MS]
    .map((shift) => tzOffset(TIMEZONE, new Date(wallClockMs + shift)))
    .map((offset) => ({ offset, ms: wallClockMs - offset * MINUTE_IN_MS }))
    .filter(({ offset, ms }) => tzOffset(TIMEZONE, new Date(ms)) === offset)
    .map(({ ms }) => ms)
    .sort((a, b) => a - b);
  return instant === undefined ? null : new Date(instant).toISOString();
}

export function transformReadableDate(dateString: string) {
  if (!dateString) return "";
  const zonedDate = new TZDate(new Date(dateString), TIMEZONE);
  return format(zonedDate, "dd.MM.yyyy");
}

export function transformReadableDateTime(dateString: string) {
  if (!dateString) return "";
  const zonedDate = new TZDate(new Date(dateString), TIMEZONE);
  return format(zonedDate, "dd.MM.yyyy HH:mm");
}

export function calcPhaseStatus(phaseStart: string, phaseEnd: string) {
  const currentDate = new Date(createCurrentTimestamp());
  const startDate = new Date(phaseStart);
  const endDate = new Date(phaseEnd);

  if (currentDate < startDate) {
    return "UPCOMING";
  }
  if (currentDate < endDate) {
    return "ONGOING";
  }
  return "ENDED";
}

export function isValidPassword(password: string): boolean {
  const LengthRegex = /^.{8,72}$/;
  const upperCaseRegex = /[A-Z]/;
  const lowerCaseRegex = /[a-z]/;
  const numberRegex = /[0-9]/;
  const specialCharRegex = /[^A-Za-z0-9]/;

  return (
    LengthRegex.test(password) &&
    upperCaseRegex.test(password) &&
    lowerCaseRegex.test(password) &&
    numberRegex.test(password) &&
    specialCharRegex.test(password)
  );
}

export function checkRegex(
  formattingregex: string,
  texttocheck: string,
): boolean {
  return new RegExp(formattingregex).test(texttocheck);
}

export function storageSaveName(name: string): string {
  // see Documentation: https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-keys.html
  return name.replace(/[^0-9a-zA-Z!\-_.\*'()]/g, "_");
}

export function numberToLetter(num: number): string {
  let result = "";
  while (num > 0) {
    num--; // Adjusting for 0-indexing
    result = String.fromCharCode(97 + (num % 26)) + result;
    num = Math.floor(num / 26);
  }
  return result;
}
