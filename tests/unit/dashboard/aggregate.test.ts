import { describe, expect, it } from "vitest";
import { aggregateDashboardSummary } from "@/application/dashboard/get-dashboard";
import type { CatalogCategoryDTO, StoredIncidentRecord } from "@/infrastructure/db/store";
import {
  SEED_CATEGORIES,
  SEED_CATEGORY_IDS,
  SEED_CONTACT_IDS,
  SEED_NEIGHBORHOOD_IDS,
} from "../../../drizzle/seed-data";

function buildCategories(): CatalogCategoryDTO[] {
  return SEED_CATEGORIES.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    requiresProtocol: c.requires_protocol,
    contacts: [],
  }));
}

describe("Dashboard aggregation rules (US1)", () => {
  const categories = buildCategories();
  const agua = categories.find((c) => c.id === SEED_CATEGORY_IDS.agua)!;
  const energia = categories.find((c) => c.id === SEED_CATEGORY_IDS.energia)!;
  const limpeza = categories.find((c) => c.id === SEED_CATEGORY_IDS.limpeza)!;

  const centro = { id: SEED_NEIGHBORHOOD_IDS.centro, name: "Centro", zone: "Centro" };
  const sion = { id: SEED_NEIGHBORHOOD_IDS.sion, name: "Sion", zone: "Oeste" };

  const sampleIncidents: StoredIncidentRecord[] = [
    {
      id: "aaaa0000-0000-4000-8000-000000000001",
      neighborhood: centro,
      category: agua,
      streetName: "Rua Paraná",
      streetNameNormalized: "parana",
      description: "Falta de água há mais de 18 horas na via pública.",
      status: "OPEN",
      affectedCount: 5,
      emailPressureCount: 2,
      resolutionConfirmations: 0,
      createdAt: new Date("2026-12-28T10:00:00.000Z"),
      resolvedAt: null,
      protocols: [
        {
          id: "bbbb0000-0000-4000-8000-000000000001",
          serviceContactId: SEED_CONTACT_IDS.copasa,
          protocolNumber: "202612280001",
          createdAt: "2026-12-28T10:15:00.000Z",
        },
        {
          id: "bbbb0000-0000-4000-8000-000000000002",
          serviceContactId: SEED_CONTACT_IDS.copasa,
          protocolNumber: "202612280002",
          createdAt: "2026-12-28T10:30:00.000Z",
        },
      ],
      events: [],
    },
    {
      id: "aaaa0000-0000-4000-8000-000000000002",
      neighborhood: centro,
      category: energia,
      streetName: "Rua Paraná",
      streetNameNormalized: "parana",
      description: "Oscilação de energia constante em toda a quadra.",
      status: "IN_COLLECTION",
      affectedCount: 3,
      emailPressureCount: 4,
      resolutionConfirmations: 0,
      createdAt: new Date("2026-12-28T12:00:00.000Z"),
      resolvedAt: null,
      protocols: [
        {
          id: "bbbb0000-0000-4000-8000-000000000003",
          serviceContactId: SEED_CONTACT_IDS.cemig,
          protocolNumber: "CEMIG-999888777",
          createdAt: "2026-12-28T12:20:00.000Z",
        },
      ],
      events: [],
    },
    {
      id: "aaaa0000-0000-4000-8000-000000000003",
      neighborhood: sion,
      category: agua,
      streetName: "Avenida Rui Barbosa",
      streetNameNormalized: "rui barbosa",
      description: "Vazamento resolvido após intervenção da concessionária.",
      status: "RESOLVED",
      affectedCount: 4,
      emailPressureCount: 1,
      resolutionConfirmations: 3,
      createdAt: new Date("2026-12-27T08:00:00.000Z"),
      resolvedAt: new Date("2026-12-27T14:00:00.000Z"), // 6h
      protocols: [],
      events: [],
    },
    {
      id: "aaaa0000-0000-4000-8000-000000000004",
      neighborhood: sion,
      category: agua,
      streetName: "Rua Tiradentes",
      streetNameNormalized: "tiradentes",
      description: "Baixa pressão regularizada após manutenção na rede.",
      status: "RESOLVED",
      affectedCount: 2,
      emailPressureCount: 0,
      resolutionConfirmations: 2,
      createdAt: new Date("2026-12-26T08:00:00.000Z"),
      resolvedAt: new Date("2026-12-26T20:00:00.000Z"), // 12h
      protocols: [],
      events: [],
    },
    {
      id: "aaaa0000-0000-4000-8000-000000000005",
      neighborhood: sion,
      category: limpeza,
      streetName: "Rua Tiradentes",
      streetNameNormalized: "tiradentes",
      description: "Coleta de resíduos atrasada na via pública.",
      status: "OPEN",
      affectedCount: 2,
      emailPressureCount: 1,
      resolutionConfirmations: 0,
      createdAt: new Date("2026-12-28T15:00:00.000Z"),
      resolvedAt: null,
      protocols: [],
      events: [],
    },
  ];

  it("computes activeCount, emailPressureCount, total protocolCount, and per-incident protocolCount", () => {
    const summary = aggregateDashboardSummary(sampleIncidents, [agua, energia, limpeza]);

    expect(summary.activeCount).toBe(3);
    expect(summary.emailPressureCount).toBe(8);
    expect(summary.protocolCount).toBe(3);
    expect(summary.incidents).toHaveLength(5);

    const first = summary.incidents.find((i) => i.id === sampleIncidents[0]!.id);
    expect(first?.protocolCount).toBe(2);
    const second = summary.incidents.find((i) => i.id === sampleIncidents[1]!.id);
    expect(second?.protocolCount).toBe(1);
    const third = summary.incidents.find((i) => i.id === sampleIncidents[2]!.id);
    expect(third?.protocolCount).toBe(0);
  });

  it("ranks neighborhoods and streets in descending order of active occurrences", () => {
    const summary = aggregateDashboardSummary(sampleIncidents, [agua, energia, limpeza]);

    expect(summary.rankings.length).toBeGreaterThan(0);
    for (let i = 1; i < summary.rankings.length; i += 1) {
      expect(summary.rankings[i - 1]!.activeCount).toBeGreaterThanOrEqual(
        summary.rankings[i]!.activeCount
      );
    }

    const neighborhoodRankings = summary.rankings.filter((r) => r.kind === "neighborhood");
    expect(neighborhoodRankings[0]).toMatchObject({
      kind: "neighborhood",
      neighborhoodId: centro.id,
      neighborhoodName: "Centro",
      activeCount: 2,
    });
    expect(neighborhoodRankings[1]).toMatchObject({
      kind: "neighborhood",
      neighborhoodId: sion.id,
      neighborhoodName: "Sion",
      activeCount: 1,
    });

    const streetRankings = summary.rankings.filter((r) => r.kind === "street");
    expect(streetRankings[0]).toMatchObject({
      kind: "street",
      neighborhoodId: centro.id,
      streetName: "Rua Paraná",
      activeCount: 2,
    });
  });

  it("computes averageResolutionHoursByCategory and sets averageHours to null only when a category has no resolved incidents", () => {
    const summary = aggregateDashboardSummary(sampleIncidents, [agua, energia, limpeza]);

    const aguaAvg = summary.averageResolutionHoursByCategory.find(
      (c) => c.categoryId === agua.id
    );
    const energiaAvg = summary.averageResolutionHoursByCategory.find(
      (c) => c.categoryId === energia.id
    );
    const limpezaAvg = summary.averageResolutionHoursByCategory.find(
      (c) => c.categoryId === limpeza.id
    );

    expect(aguaAvg).toEqual({
      categoryId: agua.id,
      categoryName: agua.name,
      averageHours: 9, // (6 + 12) / 2
    });
    expect(energiaAvg).toEqual({
      categoryId: energia.id,
      categoryName: energia.name,
      averageHours: null,
    });
    expect(limpezaAvg).toEqual({
      categoryId: limpeza.id,
      categoryName: limpeza.name,
      averageHours: null,
    });
  });
});
