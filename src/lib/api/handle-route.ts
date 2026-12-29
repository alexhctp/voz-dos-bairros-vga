import { NextResponse } from "next/server";
import {
  ApiProblemError,
  internalErrorProblem,
  problemResponse,
} from "./problem-details";

export async function withRouteErrorHandling(
  request: Request,
  handler: () => Promise<Response>
): Promise<Response> {
  const instance = new URL(request.url).pathname;
  try {
    return await handler();
  } catch (error) {
    if (error instanceof ApiProblemError) {
      return problemResponse({
        ...error.problem,
        instance: error.problem.instance ?? instance,
      });
    }
    // Never log request payloads or PII in error logs
    return problemResponse(internalErrorProblem(instance));
  }
}

export function jsonOk<T>(data: T, status = 200, headers?: Record<string, string>): NextResponse<T> {
  return NextResponse.json(data, { status, headers });
}
