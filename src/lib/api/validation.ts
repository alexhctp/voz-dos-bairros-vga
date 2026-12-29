import { ZodError, type ZodType } from "zod";
import {
  ApiProblemError,
  badRequestProblem,
  privacyUnprocessableProblem,
} from "./problem-details";

export function formatZodFieldErrors(error: ZodError): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_root";
    const list = errors[key] ?? [];
    list.push(issue.message);
    errors[key] = list;
  }
  return errors;
}

export async function parseJsonBody<T>(
  request: Request,
  schema: ZodType<T>,
  instance?: string
): Promise<T> {
  let raw: unknown;
  try {
    const text = await request.text();
    if (!text.trim()) {
      throw new ApiProblemError(
        badRequestProblem("O corpo JSON da requisição está vazio.", undefined, instance)
      );
    }
    raw = JSON.parse(text);
  } catch (error) {
    if (error instanceof ApiProblemError) {
      throw error;
    }
    throw new ApiProblemError(
      badRequestProblem("Payload JSON malformado.", undefined, instance)
    );
  }

  return parseWithZod(schema, raw, instance);
}

export function parseWithZod<T>(
  schema: ZodType<T>,
  input: unknown,
  instance?: string
): T {
  const result = schema.safeParse(input);
  if (result.success) {
    return result.data;
  }

  const fieldErrors = formatZodFieldErrors(result.error);
  const firstMessage =
    result.error.issues[0]?.message ??
    "Os dados informados não atendem ao formato esperado.";

  throw new ApiProblemError(badRequestProblem(firstMessage, fieldErrors, instance));
}

export function parseQueryParams<T>(
  searchParams: URLSearchParams,
  schema: ZodType<T>,
  instance?: string
): T {
  const raw: Record<string, string | undefined> = {};
  for (const [key, value] of searchParams.entries()) {
    const trimmed = value.trim();
    if (trimmed.length > 0) {
      raw[key] = trimmed;
    }
  }
  return parseWithZod(schema, raw, instance);
}

export function throwPrivacyViolation(
  detail: string,
  errors?: Record<string, string[]>,
  instance?: string
): never {
  throw new ApiProblemError(privacyUnprocessableProblem(detail, errors, instance));
}
