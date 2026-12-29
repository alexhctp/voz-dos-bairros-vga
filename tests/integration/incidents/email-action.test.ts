import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setupTestDbFixture, type TestDbFixture } from "../db-fixture";
import { SEED_CATEGORY_IDS, SEED_NEIGHBORHOOD_IDS } from "../../../drizzle/seed-data";
import { POST as emailPressurePost } from "@/app/api/incidents/[incidentId]/email-pressure/route";
import { POST as emailPressureV1Post } from "@/app/api/v1/incidents/[incidentId]/email-pressure/route";
import { POST as emailActionsLegacyPost } from "@/app/api/v1/incidents/[incidentId]/email-actions/route";
import { copyTextWithFallback } from "@/app/(public)/ocorrencia/[id]/email-panel";

describe("Email pressure action integration & fallback copy (US4)", () => {
  let fixture: TestDbFixture;
  let incidentId: string;

  beforeEach(async () => {
    fixture = await setupTestDbFixture();
    incidentId = fixture.memoryStore!.seedIncident({
      neighborhoodId: SEED_NEIGHBORHOOD_IDS.centro,
      categoryId: SEED_CATEGORY_IDS.limpeza,
      streetName: "Rua Paraná",
      streetNameNormalized: "parana",
      description: "Coleta de resíduos urbanos atrasada há 48 horas nesta via.",
      status: "OPEN",
      affectedCount: 5,
      emailPressureCount: 0,
    });
  });

  afterEach(async () => {
    await fixture.cleanup();
  });

  it("re-exports identical handlers across canonical, v1, and legacy email-actions routes", () => {
    expect(emailPressureV1Post).toBe(emailPressurePost);
    expect(emailActionsLegacyPost).toBe(emailPressurePost);
  });

  it("requires valid Turnstile token (403 on missing/invalid)", async () => {
    const ctx = { params: Promise.resolve({ incidentId }) };
    const res = await emailPressurePost(
      new Request(`http://localhost:3000/api/incidents/${incidentId}/email-pressure`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "open_mailto" }),
      }),
      ctx
    );
    expect(res.status).toBe(403);
  });

  it("records a single pressure increment under Promise.all concurrency, transitions OPEN -> IN_COLLECTION, and completes in < 1s", async () => {
    const ctx = { params: Promise.resolve({ incidentId }) };
    const startedAt = performance.now();

    const responses = await Promise.all(
      Array.from({ length: 4 }, () =>
        emailPressurePost(
          new Request(`http://localhost:3000/api/incidents/${incidentId}/email-pressure`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Turnstile-Token": "valid-turnstile-token",
              "X-Forwarded-For": "203.0.113.90",
            },
            body: JSON.stringify({ action: "open_mailto" }),
          }),
          ctx
        )
      )
    );

    const elapsedMs = performance.now() - startedAt;
    expect(elapsedMs).toBeLessThan(1000);

    const ok = responses.filter((r) => r.status === 200);
    const conflicts = responses.filter((r) => r.status === 409);

    expect(ok).toHaveLength(1);
    expect(conflicts).toHaveLength(3);

    const body = await ok[0]!.json();
    expect(body.recorded).toBe(true);
    expect(body.pressureCount).toBe(1);
    expect(body.to).toContain("limpezaurbana@varginha.mg.gov.br");
    expect(body.mailtoUrl).toContain("mailto:limpezaurbana@varginha.mg.gov.br");
    expect(body.body).toMatch(/iniciativa cidadã independente/i);

    const updated = await fixture.store.getIncidentById(incidentId);
    expect(updated?.status).toBe("IN_COLLECTION");
    expect(updated?.emailPressureCount).toBe(1);
  });

  it("copies recipients and message text reliably via copyTextWithFallback for the immediate fallback panel", async () => {
    const copiedValues: string[] = [];
    const mockClipboard = {
      writeText: vi.fn(async (text: string) => {
        copiedValues.push(text);
      }),
    };

    const okRecipients = await copyTextWithFallback(
      "limpezaurbana@varginha.mg.gov.br",
      mockClipboard
    );
    const okBody = await copyTextWithFallback(
      "Assunto: Cobrança\n\nTexto da solicitação comunitária.",
      mockClipboard
    );

    expect(okRecipients).toBe(true);
    expect(okBody).toBe(true);
    expect(copiedValues).toEqual([
      "limpezaurbana@varginha.mg.gov.br",
      "Assunto: Cobrança\n\nTexto da solicitação comunitária.",
    ]);
  });
});
