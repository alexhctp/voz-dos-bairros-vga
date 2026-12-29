import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setupTestDbFixture, type TestDbFixture } from "../integration/db-fixture";
import { SEED_CATEGORY_IDS, SEED_NEIGHBORHOOD_IDS } from "../../drizzle/seed-data";
import { POST as createIncident } from "@/app/api/incidents/route";
import { GET as getDashboard } from "@/app/api/dashboard/route";
import { GET as getIncident } from "@/app/api/incidents/[incidentId]/route";
import { GET as getIncidentSummary } from "@/app/api/incidents/[incidentId]/summary/route";
import { GET as exportCsv } from "@/app/api/reports/export/route";
import { GET as reportSummary } from "@/app/api/reports/summary/route";

const FORBIDDEN_INTERNAL_OR_PII_PATTERNS = [
  /token_digest/i,
  /tokenDigest/i,
  /actor_hash/i,
  /actorHash/i,
  /dailySalt/i,
  /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/, // formatted CPF
  /203\.0\.113\.\d+/, // client IP used in test
];

describe("Privacy & LGPD regression audit across public payloads, reports, and 422 errors (Phase 8)", () => {
  let fixture: TestDbFixture;

  beforeEach(async () => {
    fixture = await setupTestDbFixture();
  });

  afterEach(async () => {
    await fixture.cleanup();
  });

  it("never exposes raw IP, participant token, digests, or blocked PII in public APIs, exports, or 422 ProblemDetails", async () => {
    const clientIp = "203.0.113.222";
    const blockedCpf = "123.456.789-01";
    const blockedPhone = "(35) 99988-7766";
    const blockedEmail = "cidadao.privado@exemplo.com";

    // Attempt with PII -> must be 422 and never echo sensitive values
    const rejected = await createIncident(
      new Request("http://localhost:3000/api/incidents", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Turnstile-Token": "valid-turnstile-token",
          "X-Forwarded-For": clientIp,
        },
        body: JSON.stringify({
          neighborhoodId: SEED_NEIGHBORHOOD_IDS.centro,
          categoryId: SEED_CATEGORY_IDS.agua,
          streetName: "Rua Paraná, 456",
          description: `Sem água. CPF ${blockedCpf}, fone ${blockedPhone}, email ${blockedEmail}.`,
        }),
      })
    );
    expect(rejected.status).toBe(422);
    const rejectedText = await rejected.text();
    expect(rejectedText).not.toContain(blockedCpf);
    expect(rejectedText).not.toContain(blockedPhone);
    expect(rejectedText).not.toContain(blockedEmail);
    expect(rejectedText).not.toContain("456");
    expect(rejectedText).not.toContain(clientIp);

    // Valid incident creation
    const createdRes = await createIncident(
      new Request("http://localhost:3000/api/incidents", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Turnstile-Token": "valid-turnstile-token",
          "X-Forwarded-For": clientIp,
        },
        body: JSON.stringify({
          neighborhoodId: SEED_NEIGHBORHOOD_IDS.centro,
          categoryId: SEED_CATEGORY_IDS.limpeza,
          streetName: "Rua Paraná",
          description: "Acúmulo de resíduos urbanos sem coleta regular na via pública.",
        }),
      })
    );
    expect(createdRes.status).toBe(201);
    const cookieHeader = createdRes.headers.get("set-cookie") ?? "";
    const rawTokenMatch = /participant=([^;]+)/.exec(cookieHeader);
    const rawToken = rawTokenMatch ? decodeURIComponent(rawTokenMatch[1]!) : "";
    expect(rawToken.length).toBeGreaterThan(20);

    const createdPayload = await createdRes.json();
    const incidentId = createdPayload.incident.id as string;
    const ctx = { params: Promise.resolve({ incidentId }) };

    const outputs = await Promise.all([
      getDashboard(new Request("http://localhost:3000/api/dashboard")).then((r) => r.text()),
      getIncident(new Request(`http://localhost:3000/api/incidents/${incidentId}`), ctx).then((r) =>
        r.text()
      ),
      getIncidentSummary(
        new Request(`http://localhost:3000/api/incidents/${incidentId}/summary`),
        ctx
      ).then((r) => r.text()),
      exportCsv(new Request("http://localhost:3000/api/reports/export")).then((r) => r.text()),
      reportSummary(new Request("http://localhost:3000/api/reports/summary")).then((r) => r.text()),
    ]);

    for (const payload of outputs) {
      expect(payload).not.toContain(rawToken);
      expect(payload).not.toContain(clientIp);
      for (const pattern of FORBIDDEN_INTERNAL_OR_PII_PATTERNS) {
        expect(payload).not.toMatch(pattern);
      }
    }

    // Verify stored tables also never contain raw IP or raw token
    const serializedTables = JSON.stringify(fixture.memoryStore!.tables);
    expect(serializedTables).not.toContain(clientIp);
    expect(serializedTables).not.toContain(rawToken);
  });
});
