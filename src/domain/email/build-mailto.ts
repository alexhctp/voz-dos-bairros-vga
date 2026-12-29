export const MAILTO_SAFE_MAX_LENGTH = 1800;

export interface BuildMailtoInput {
  to: readonly string[];
  cc?: readonly string[];
  subject: string;
  body: string;
  maxLength?: number;
}

export interface BuiltMailtoResult {
  to: string[];
  cc: string[];
  subject: string;
  body: string;
  mailtoUrl: string | null;
  exceedsSafeLimit: boolean;
}

const SIMPLE_EMAIL_PATTERN = /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/;

function sanitizeHeaderLine(value: string): string {
  // Drop anything after CR/LF to prevent header injection, then strip remaining control chars
  const firstLine = value.split(/[\r\n]/)[0] ?? "";
  return firstLine.replace(/[\x00-\x1F\x7F]/g, "").trim();
}

function sanitizeEmailAddress(raw: string): string | null {
  const cleaned = sanitizeHeaderLine(raw).toLowerCase();
  if (!cleaned || !SIMPLE_EMAIL_PATTERN.test(cleaned)) {
    return null;
  }
  return cleaned;
}

function sanitizeBodyText(value: string): string {
  // Preserve LF/CRLF line breaks for readability while stripping other control characters
  return value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "").trim();
}

export function buildMailtoUri(input: BuildMailtoInput): BuiltMailtoResult {
  const maxLength = input.maxLength ?? MAILTO_SAFE_MAX_LENGTH;

  const to = [...new Set(input.to.map(sanitizeEmailAddress).filter((v): v is string => v !== null))];
  const cc = [
    ...new Set(
      (input.cc ?? [])
        .map(sanitizeEmailAddress)
        .filter((v): v is string => v !== null && !to.includes(v))
    ),
  ];

  const subject = sanitizeHeaderLine(input.subject);
  const body = sanitizeBodyText(input.body);

  if (to.length === 0) {
    return {
      to,
      cc,
      subject,
      body,
      mailtoUrl: null,
      exceedsSafeLimit: false,
    };
  }

  const queryParts: string[] = [];
  if (cc.length > 0) {
    queryParts.push(`cc=${encodeURIComponent(cc.join(","))}`);
  }
  if (subject.length > 0) {
    queryParts.push(`subject=${encodeURIComponent(subject)}`);
  }
  if (body.length > 0) {
    queryParts.push(`body=${encodeURIComponent(body)}`);
  }

  const encodedTo = to.map((addr) => encodeURIComponent(addr)).join(",").replace(/%40/g, "@");
  const candidate = `mailto:${encodedTo}${queryParts.length > 0 ? `?${queryParts.join("&")}` : ""}`;

  if (candidate.length > maxLength) {
    // Do NOT truncate essential context; offer copy fallback instead
    return {
      to,
      cc,
      subject,
      body,
      mailtoUrl: null,
      exceedsSafeLimit: true,
    };
  }

  return {
    to,
    cc,
    subject,
    body,
    mailtoUrl: candidate,
    exceedsSafeLimit: false,
  };
}
