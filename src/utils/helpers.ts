import { TZDate } from "@date-fns/tz";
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

export function preferredTimeZoneToISO(wallClock: string) {
  const [year, month, day, hour, minute, second = 0] = wallClock
    .split(/[-T:.]/)
    .map(Number);
  const zonedDate = new TZDate(
    year,
    month - 1,
    day,
    hour,
    minute,
    second,
    TIMEZONE,
  );
  return new Date(zonedDate.getTime()).toISOString();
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
