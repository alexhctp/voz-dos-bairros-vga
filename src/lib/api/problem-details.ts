import { NextResponse } from "next/server";

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance?: string;
  errors?: Record<string, string[]>;
  existingIncidentId?: string;
}

export class ApiProblemError extends Error {
  public readonly problem: ProblemDetails;

  constructor(problem: ProblemDetails) {
    super(problem.detail);
    this.name = "ApiProblemError";
    this.problem = problem;
  }
}

export function problemResponse(
  problem: ProblemDetails,
  extraHeaders?: Record<string, string>
): NextResponse<ProblemDetails> {
  const headers = new Headers({
    "Content-Type": "application/problem+json; charset=utf-8",
    "Cache-Control": "no-store",
    ...extraHeaders,
  });

  return NextResponse.json(problem, {
    status: problem.status,
    headers,
  });
}

export function badRequestProblem(
  detail: string,
  errors?: Record<string, string[]>,
  instance?: string
): ProblemDetails {
  return {
    type: "https://voz-dos-bairros-vga.local/problems/bad-request",
    title: "Requisição inválida",
    status: 400,
    detail,
    ...(instance ? { instance } : {}),
    ...(errors && Object.keys(errors).length > 0 ? { errors } : {}),
  };
}

export function privacyUnprocessableProblem(
  detail: string,
  errors?: Record<string, string[]>,
  instance?: string
): ProblemDetails {
  return {
    type: "https://voz-dos-bairros-vga.local/problems/privacy-policy-violation",
    title: "Conteúdo bloqueado por política de privacidade",
    status: 422,
    detail,
    ...(instance ? { instance } : {}),
    ...(errors && Object.keys(errors).length > 0 ? { errors } : {}),
  };
}

export function forbiddenProblem(
  detail: string,
  type = "https://voz-dos-bairros-vga.local/problems/turnstile-failed",
  title = "Verificação anti-spam obrigatória",
  instance?: string
): ProblemDetails {
  return {
    type,
    title,
    status: 403,
    detail,
    ...(instance ? { instance } : {}),
  };
}

export function notFoundProblem(detail: string, instance?: string): ProblemDetails {
  return {
    type: "https://voz-dos-bairros-vga.local/problems/not-found",
    title: "Recurso não encontrado",
    status: 404,
    detail,
    ...(instance ? { instance } : {}),
  };
}

export function conflictProblem(
  detail: string,
  options?: { existingIncidentId?: string; instance?: string; type?: string; title?: string }
): ProblemDetails {
  return {
    type: options?.type ?? "https://voz-dos-bairros-vga.local/problems/conflict",
    title: options?.title ?? "Conflito de registro",
    status: 409,
    detail,
    ...(options?.instance ? { instance: options.instance } : {}),
    ...(options?.existingIncidentId ? { existingIncidentId: options.existingIncidentId } : {}),
  };
}

export function rateLimitProblem(detail: string, instance?: string): ProblemDetails {
  return {
    type: "https://voz-dos-bairros-vga.local/problems/rate-limit-exceeded",
    title: "Limite de ações excedido",
    status: 429,
    detail,
    ...(instance ? { instance } : {}),
  };
}

export function internalErrorProblem(instance?: string): ProblemDetails {
  return {
    type: "https://voz-dos-bairros-vga.local/problems/internal-error",
    title: "Erro interno do servidor",
    status: 500,
    detail: "Não foi possível concluir a operação no momento. Tente novamente em instantes.",
    ...(instance ? { instance } : {}),
  };
}
