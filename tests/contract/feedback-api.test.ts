import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as feedbackRoute from "@/app/api/feedback/route";
import * as feedbackRouteV1 from "@/app/api/v1/feedback/route";
import { GET as getDashboard } from "@/app/api/dashboard/route";
import { GET as getIncidents } from "@/app/api/incidents/route";
import { GET as exportCsv } from "@/app/api/reports/export/route";
import { GET as reportSummary } from "@/app/api/reports/summary/route";
import { setTurnstileVerifierForTest } from "@/infrastructure/anti-abuse/turnstile";
import { setupTestDbFixture, type TestDbFixture } from "../integration/db-fixture";

function makeFeedbackRequest(
  path: string,
  body: unknown,
  options?: { ip?: string; token?: string | null; origin?: string }
): Request {
  const headers = new Headers({
    "Content-Type": "application/json",
    "x-forwarded-for": options?.ip ?? "198.51.100.77",
  });
  if (options?.token !== null) {
    headers.set("x-turnstile-token", options?.token ?? "valid-turnstile-token");
  }
  if (options?.origin) {
    headers.set("origin", options.origin);
  }
  return new Request(`http://localhost:3000${path}`, {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/feedback & /api/v1/feedback contracts + public isolation (US2)", () => {
  let fixture: TestDbFixture;

  beforeEach(async () => {
    fixture = await setupTestDbFixture();
    setTurnstileVerifierForTest(async (token) => ({
      success: token === "valid-turnstile-token",
    }));
  });

  afterEach(async () => {
    setTurnstileVerifierForTest(null);
    await fixture.cleanup();
  });

  it("exports POST identically on /api/feedback and /api/v1/feedback and exposes no public GET handler", () => {
    expect(feedbackRouteV1.POST).toBe(feedbackRoute.POST);
    expect("GET" in feedbackRoute).toBe(false);
    expect("GET" in feedbackRouteV1).toBe(false);
  });

  it("creates internal feedback (201) without echoing returnContact and never exposes it on public endpoints", async () => {
    const secretReturnContact = "retornoprivado@morador-teste.org";
    const uniquePhrase = "SUGESTAO-INTERNA-EXCLUSIVA-9981";

    const res = await feedbackRoute.POST(
      makeFeedbackRequest("/api/feedback", {
        category: "NEW_NEIGHBORHOOD_OR_SERVICE",
        message: `${uniquePhrase}: incluir canal institucional ouvidoria@varginha.mg.gov.br e telefone (35) 3690-2000.`,
        returnContact: secretReturnContact,
      })
    );

    expect(res.status).toBe(201);
    expect(res.headers.get("cache-control")).toBe("no-store");

    const body = await res.json();
    expect(body.id).toBeTruthy();
    expect(body.category).toBe("NEW_NEIGHBORHOOD_OR_SERVICE");
    expect(body.createdAt).toBeTruthy();
    expect(body.notice).toContain("não será exibida publicamente");
    expect(JSON.stringify(body)).not.toContain(secretReturnContact);
    expect(JSON.stringify(body)).not.toContain(uniquePhrase);

    // Stored internally with 180d contact expiry and 365d record expiry
    expect(fixture.memoryStore!.tables.feedback).toHaveLength(1);
    expect(fixture.memoryStore!.tables.feedback[0]!.returnContact).toBe(secretReturnContact);
    expect(fixture.memoryStore!.tables.feedback[0]!.contactExpiresAt).not.toBeNull();

    // Must never leak into any public endpoint
    const publicResponses = await Promise.all([
      getDashboard(new Request("http://localhost:3000/api/dashboard")),
      getIncidents(new Request("http://localhost:3000/api/incidents")),
      exportCsv(new Request("http://localhost:3000/api/reports/export")),
      reportSummary(new Request("http://localhost:3000/api/reports/summary")),
    ]);

    for (const pubRes of publicResponses) {
      expect(pubRes.status).toBe(200);
      const text = await pubRes.text();
      expect(text).not.toContain(secretReturnContact);
      expect(text).not.toContain(uniquePhrase);
    }
  });

  it("returns 400 ProblemDetails for malformed JSON, missing fields, invalid category, or out-of-range lengths", async () => {
    const malformed = await feedbackRoute.POST(
      makeFeedbackRequest("/api/feedback", "{broken-json")
    );
    expect(malformed.status).toBe(400);
    expect(malformed.headers.get("content-type")).toContain("application/problem+json");

    const shortMsg = await feedbackRouteV1.POST(
      makeFeedbackRequest("/api/v1/feedback", {
        category: "IMPROVEMENT",
        message: "curta",
      })
    );
    expect(shortMsg.status).toBe(400);
    const shortBody = await shortMsg.json();
    expect(shortBody.status).toBe(400);
    expect(shortBody.errors?.message).toBeDefined();

    const badCat = await feedbackRoute.POST(
      makeFeedbackRequest("/api/feedback", {
        category: "INVALID_CATEGORY",
        message: "Mensagem com tamanho suficiente para testar categoria inválida.",
      })
    );
    expect(badCat.status).toBe(400);

    // None of these 400s should consume quota or persist feedback
    expect(fixture.memoryStore!.tables.feedback).toHaveLength(0);
    expect(fixture.memoryStore!.tables.antiAbuseEvents).toHaveLength(0);
  });

  it("returns 422 ProblemDetails for CPF or residential address without echoing blocked data or consuming quota", async () => {
    const cpf = "111.222.333-44";
    const cpfRes = await feedbackRoute.POST(
      makeFeedbackRequest("/api/feedback", {
        category: "BUG_REPORT",
        message: `Encontrei um erro na página, meu CPF ${cpf} para conferência.`,
      })
    );
    expect(cpfRes.status).toBe(422);
    expect(cpfRes.headers.get("content-type")).toContain("application/problem+json");
    const cpfBody = await cpfRes.json();
    expect(cpfBody.status).toBe(422);
    expect(JSON.stringify(cpfBody)).not.toContain(cpf);

    const addrRes = await feedbackRouteV1.POST(
      makeFeedbackRequest("/api/v1/feedback", {
        category: "OTHER",
        message: "Quero falar sobre a plataforma e posso receber resposta.",
        returnContact: "Rua Paraná, 999 - casa 3",
      })
    );
    expect(addrRes.status).toBe(422);
    const addrBody = await addrRes.json();
    expect(JSON.stringify(addrBody)).not.toContain("999");

    expect(fixture.memoryStore!.tables.feedback).toHaveLength(0);
    expect(fixture.memoryStore!.tables.antiAbuseEvents).toHaveLength(0);
  });

  it("returns 403 ProblemDetails when Turnstile token is missing/invalid or origin is unauthorized", async () => {
    const missingToken = await feedbackRoute.POST(
      makeFeedbackRequest(
        "/api/feedback",
        { category: "IMPROVEMENT", message: "Sugestão válida sem cabeçalho Turnstile." },
        { token: null }
      )
    );
    expect(missingToken.status).toBe(403);

    const invalidToken = await feedbackRouteV1.POST(
      makeFeedbackRequest(
        "/api/v1/feedback",
        { category: "IMPROVEMENT", message: "Sugestão válida com token Turnstile inválido." },
        { token: "bad-token" }
      )
    );
    expect(invalidToken.status).toBe(403);

    const crossOrigin = await feedbackRoute.POST(
      makeFeedbackRequest(
        "/api/feedback",
        { category: "IMPROVEMENT", message: "Sugestão válida de origem não autorizada." },
        { origin: "https://malicious.example" }
      )
    );
    expect(crossOrigin.status).toBe(403);
  });

  it("enforces max 3 feedback submissions per 24h per ephemeral actorHash and returns 429 on 4th attempt", async () => {
    const ip = "203.0.113.88";

    for (let i = 1; i <= 3; i += 1) {
      const res = await feedbackRoute.POST(
        makeFeedbackRequest(
          "/api/feedback",
          {
            category: "IMPROVEMENT",
            message: `Sugestão número ${i} para melhorar a experiência mobile da plataforma.`,
          },
          { ip }
        )
      );
      expect(res.status).toBe(201);
    }

    const fourth = await feedbackRouteV1.POST(
      makeFeedbackRequest(
        "/api/v1/feedback",
        {
          category: "IMPROVEMENT",
          message: "Quarta sugestão enviada no mesmo dia que deve ser bloqueada por cota.",
        },
        { ip }
      )
    );
    expect(fourth.status).toBe(429);
    expect(fourth.headers.get("content-type")).toContain("application/problem+json");
    const body = await fourth.json();
    expect(body.status).toBe(429);
    expect(fixture.memoryStore!.tables.feedback).toHaveLength(3);
  });
});
