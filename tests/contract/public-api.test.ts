import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setupTestDbFixture, type TestDbFixture } from "../integration/db-fixture";
import {
  SEED_CATEGORY_IDS,
  SEED_CONTACT_IDS,
  SEED_NEIGHBORHOOD_IDS,
} from "../../drizzle/seed-data";
import { GET as getCatalog } from "@/app/api/catalog/route";
import { GET as getCatalogV1 } from "@/app/api/v1/catalog/route";
import { GET as getDashboard } from "@/app/api/dashboard/route";
import { GET as getDashboardV1 } from "@/app/api/v1/dashboard/route";
import { GET as getIncident } from "@/app/api/incidents/[incidentId]/route";
import { GET as getIncidentV1 } from "@/app/api/v1/incidents/[incidentId]/route";
import { GET as getIncidentSummary } from "@/app/api/incidents/[incidentId]/summary/route";
import { GET as getIncidentSummaryV1 } from "@/app/api/v1/incidents/[incidentId]/summary/route";
import { GET as exportCsv } from "@/app/api/reports/export/route";
import { GET as exportCsvV1 } from "@/app/api/v1/reports/export/route";
import { GET as exportCsvLegacy } from "@/app/api/reports/route";
import { GET as exportCsvLegacyV1 } from "@/app/api/v1/reports/route";
import { GET as reportSummary } from "@/app/api/reports/summary/route";
import { GET as reportSummaryV1 } from "@/app/api/v1/reports/summary/route";

const EXPECTED_ISSUER =
  "Voz dos Bairros VGA (institucional; sem identificação de pessoa física)";

describe("Public read & report API contracts + /api and /api/v1 equivalence (US1)", () => {
  let fixture: TestDbFixture;
  let incidentId: string;

  beforeEach(async () => {
    fixture = await setupTestDbFixture();
    incidentId = fixture.memoryStore!.seedIncident({
      neighborhoodId: SEED_NEIGHBORHOOD_IDS.centro,
      categoryId: SEED_CATEGORY_IDS.agua,
      streetName: "Rua Paraná",
      streetNameNormalized: "parana",
      description: "Interrupção no fornecimento de água desde a madrugada.",
      status: "OPEN",
      affectedCount: 4,
      emailPressureCount: 2,
      createdAt: new Date("2026-12-28T09:00:00.000Z"),
      protocols: [
        {
          serviceContactId: SEED_CONTACT_IDS.copasa,
          protocolNumber: "202612281001",
          protocolNumberNormalized: "202612281001",
        },
      ],
    });
    fixture.memoryStore!.seedIncident({
      neighborhoodId: SEED_NEIGHBORHOOD_IDS.sion,
      categoryId: SEED_CATEGORY_IDS.agua,
      streetName: "Rua Tiradentes",
      streetNameNormalized: "tiradentes",
      description: "Fornecimento normalizado após reparo na tubulação.",
      status: "RESOLVED",
      affectedCount: 3,
      emailPressureCount: 1,
      resolutionConfirmations: 3,
      createdAt: new Date("2026-12-27T10:00:00.000Z"),
      resolvedAt: new Date("2026-12-27T16:00:00.000Z"),
    });
  });

  afterEach(async () => {
    await fixture.cleanup();
  });

  it("returns identical catalog payloads from /api/catalog and /api/v1/catalog", async () => {
    const res1 = await getCatalog(new Request("http://localhost:3000/api/catalog"));
    const res2 = await getCatalogV1(new Request("http://localhost:3000/api/v1/catalog"));

    expect(res1.status).toBe(200);
    expect(res2.status).toBe(200);
    const body1 = await res1.json();
    const body2 = await res2.json();
    expect(body1).toEqual(body2);
    expect(body1.neighborhoods.length).toBeGreaterThan(0);
    expect(body1.categories.length).toBeGreaterThan(0);
  });

  it("returns required protocolCount, rankings, and averageResolutionHoursByCategory identically across dashboard aliases", async () => {
    const query = `?neighborhoodId=${SEED_NEIGHBORHOOD_IDS.centro}&status=OPEN`;
    const res1 = await getDashboard(new Request(`http://localhost:3000/api/dashboard${query}`));
    const res2 = await getDashboardV1(
      new Request(`http://localhost:3000/api/v1/dashboard${query}`)
    );

    expect(res1.status).toBe(200);
    expect(res2.status).toBe(200);
    const body1 = await res1.json();
    const body2 = await res2.json();
    expect(body1).toEqual(body2);

    expect(body1.protocolCount).toBe(1);
    expect(Array.isArray(body1.rankings)).toBe(true);
    expect(Array.isArray(body1.averageResolutionHoursByCategory)).toBe(true);
    expect(body1.incidents).toHaveLength(1);
    expect(body1.incidents[0].protocolCount).toBe(1);
  });

  it("returns identical incident detail and text share summary across aliases", async () => {
    const ctx = { params: Promise.resolve({ incidentId }) };
    const d1 = await getIncident(
      new Request(`http://localhost:3000/api/incidents/${incidentId}`),
      ctx
    );
    const d2 = await getIncidentV1(
      new Request(`http://localhost:3000/api/v1/incidents/${incidentId}`),
      ctx
    );
    expect(d1.status).toBe(200);
    expect(d2.status).toBe(200);
    expect(await d1.json()).toEqual(await d2.json());

    const s1 = await getIncidentSummary(
      new Request(`http://localhost:3000/api/incidents/${incidentId}/summary`),
      ctx
    );
    const s2 = await getIncidentSummaryV1(
      new Request(`http://localhost:3000/api/v1/incidents/${incidentId}/summary`),
      ctx
    );
    expect(s1.status).toBe(200);
    expect(s2.status).toBe(200);
    expect(await s1.text()).toEqual(await s2.text());
  });

  it("exports CSV with required HTTP headers, 4 ordered metadata lines, blank separator, no PII, and identical alias behavior", async () => {
    const qs = `?neighborhoodId=${SEED_NEIGHBORHOOD_IDS.centro}&from=2026-12-01&to=2026-12-31`;
    const responses = await Promise.all([
      exportCsv(new Request(`http://localhost:3000/api/reports/export${qs}`)),
      exportCsvV1(new Request(`http://localhost:3000/api/v1/reports/export${qs}`)),
      exportCsvLegacy(new Request(`http://localhost:3000/api/reports${qs}`)),
      exportCsvLegacyV1(new Request(`http://localhost:3000/api/v1/reports${qs}`)),
    ]);

    const texts = await Promise.all(responses.map((r) => r.text()));
    for (let i = 0; i < responses.length; i += 1) {
      const r = responses[i]!;
      expect(r.status).toBe(200);
      expect(r.headers.get("content-type")).toContain("text/csv");
      expect(r.headers.get("x-report-scope")).toBe(
        `neighborhoodId=${SEED_NEIGHBORHOOD_IDS.centro};from=2026-12-01;to=2026-12-31`
      );
      expect(r.headers.get("x-report-issuer")).toBe(EXPECTED_ISSUER);
      expect(r.headers.get("x-report-schema-version")).toBe("1.0");
      expect(r.headers.get("x-report-issued-at")).toMatch(/^\d{4}-\d{2}-\d{2}T/);

      const lines = texts[i]!.split(/\r?\n/);
      expect(lines[0]).toContain("Escopo,");
      expect(lines[0]).toContain(
        `neighborhoodId=${SEED_NEIGHBORHOOD_IDS.centro};from=2026-12-01;to=2026-12-31`
      );
      expect(lines[1]).toContain("Data de emissão,");
      expect(lines[2]).toContain("Emissor,");
      expect(lines[2]).toContain(EXPECTED_ISSUER);
      expect(lines[3]).toContain("Versão,");
      expect(lines[3]).toContain("1.0");
      expect(lines[4]).toBe("");
      expect(lines[5]).toContain("bairro");
      expect(texts[i]).toContain("Rua Paraná");
      expect(texts[i]).toContain("202612281001");
      expect(texts[i]).not.toMatch(/cpf|token_digest|actor_hash/i);
    }
  });

  it("exports text report summary with exact 4 leading metadata lines and alias equivalence", async () => {
    const qs = `?from=2026-12-01&to=2026-12-31`;
    const r1 = await reportSummary(new Request(`http://localhost:3000/api/reports/summary${qs}`));
    const r2 = await reportSummaryV1(
      new Request(`http://localhost:3000/api/v1/reports/summary${qs}`)
    );

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r1.headers.get("content-type")).toContain("text/plain");
    expect(r2.headers.get("content-type")).toContain("text/plain");

    const text1 = await r1.text();
    const text2 = await r2.text();
    // Normalize timestamp line for exact comparison when executed milliseconds apart
    const normalizeIssuedAt = (s: string) => s.replace(/Data de emissão: .+/, "Data de emissão: <TS>");
    expect(normalizeIssuedAt(text1)).toBe(normalizeIssuedAt(text2));

    const lines = text1.split(/\r?\n/);
    expect(lines[0]).toBe("Escopo: neighborhoodId=all;from=2026-12-01;to=2026-12-31");
    expect(lines[1]).toMatch(/^Data de emissão: \d{4}-\d{2}-\d{2}T/);
    expect(lines[2]).toBe(`Emissor: ${EXPECTED_ISSUER}`);
    expect(lines[3]).toBe("Versão: 1.0");
    expect(lines[4]).toBe("");
  });
});
