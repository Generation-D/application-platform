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

export const passwordRequirements: {
  text: string;
  test: (password: string) => boolean;
}[] = [
  { text: "8 bis 72 Zeichen", test: (pw) => pw.length >= 8 && pw.length <= 72 },
  { text: "Ein Großbuchstabe", test: (pw) => /[A-Z]/.test(pw) },
  { text: "Ein Kleinbuchstabe", test: (pw) => /[a-z]/.test(pw) },
  { text: "Eine Zahl", test: (pw) => /[0-9]/.test(pw) },
  { text: "Ein Sonderzeichen", test: (pw) => /[^A-Za-z0-9]/.test(pw) },
];

export function isValidPassword(password: string): boolean {
  return passwordRequirements.every((requirement) =>
    requirement.test(password),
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
