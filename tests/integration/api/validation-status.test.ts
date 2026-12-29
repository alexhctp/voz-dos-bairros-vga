import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setupTestDbFixture, type TestDbFixture } from "../db-fixture";
import {
  SEED_CATEGORY_IDS,
  SEED_CONTACT_IDS,
  SEED_NEIGHBORHOOD_IDS,
} from "../../../drizzle/seed-data";
import { POST as createIncidentPost } from "@/app/api/incidents/route";
import { POST as joinIncidentPost } from "@/app/api/incidents/[incidentId]/affected/route";
import { POST as addProtocolPost } from "@/app/api/incidents/[incidentId]/protocols/route";

describe("HTTP 400 vs 422 vs 403 validation status classification (US2)", () => {
  let fixture: TestDbFixture;
  let incidentId: string;

  beforeEach(async () => {
    fixture = await setupTestDbFixture();
    incidentId = fixture.memoryStore!.seedIncident({
      neighborhoodId: SEED_NEIGHBORHOOD_IDS.centro,
      categoryId: SEED_CATEGORY_IDS.agua,
      streetName: "Rua Tiradentes",
      streetNameNormalized: "tiradentes",
      description: "Interrupção no abastecimento de água na região.",
    });
  });

  afterEach(async () => {
    await fixture.cleanup();
  });

  it("returns 400 ProblemDetails for malformed JSON, missing fields, wrong types, and invalid protocol regex", async () => {
    const malformed = await createIncidentPost(
      new Request("http://localhost:3000/api/incidents", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Turnstile-Token": "valid-turnstile-token",
        },
        body: "{invalid json",
      })
    );
    expect(malformed.status).toBe(400);
    expect(malformed.headers.get("content-type")).toContain("application/problem+json");

    const missingFields = await createIncidentPost(
      new Request("http://localhost:3000/api/incidents", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Turnstile-Token": "valid-turnstile-token",
        },
        body: JSON.stringify({ streetName: "Rua Paraná" }),
      })
    );
    expect(missingFields.status).toBe(400);

    const invalidProtocol = await addProtocolPost(
      new Request(`http://localhost:3000/api/incidents/${incidentId}/protocols`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Turnstile-Token": "valid-turnstile-token",
        },
        body: JSON.stringify({
          serviceContactId: SEED_CONTACT_IDS.copasa,
          protocolNumber: "abc!",
        }),
      }),
      { params: Promise.resolve({ incidentId }) }
    );
    expect(invalidProtocol.status).toBe(400);
    expect(invalidProtocol.headers.get("content-type")).toContain("application/problem+json");

    // Provider mismatch (CEMIG contact on Água/COPASA incident) returns 400 ProblemDetails
    const wrongProvider = await addProtocolPost(
      new Request(`http://localhost:3000/api/incidents/${incidentId}/protocols`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Turnstile-Token": "valid-turnstile-token",
        },
        body: JSON.stringify({
          serviceContactId: SEED_CONTACT_IDS.cemig,
          protocolNumber: "CEMIG-999888777",
        }),
      }),
      { params: Promise.resolve({ incidentId }) }
    );
    expect(wrongProvider.status).toBe(400);

    // Duplicate protocol differing only in case/spaces/hyphens returns 409 Conflict
    const firstProto = await addProtocolPost(
      new Request(`http://localhost:3000/api/incidents/${incidentId}/protocols`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Turnstile-Token": "valid-turnstile-token",
          "X-Forwarded-For": "198.51.100.88",
        },
        body: JSON.stringify({
          serviceContactId: SEED_CONTACT_IDS.copasa,
          protocolNumber: "COPASA-202612290099",
        }),
      }),
      { params: Promise.resolve({ incidentId }) }
    );
    expect(firstProto.status).toBe(201);

    const dupProto = await addProtocolPost(
      new Request(`http://localhost:3000/api/incidents/${incidentId}/protocols`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Turnstile-Token": "valid-turnstile-token",
          "X-Forwarded-For": "198.51.100.89",
        },
        body: JSON.stringify({
          serviceContactId: SEED_CONTACT_IDS.copasa,
          protocolNumber: " copasa-202612290099 ",
        }),
      }),
      { params: Promise.resolve({ incidentId }) }
    );
    expect(dupProto.status).toBe(409);
  });

  it("returns 422 ProblemDetails for privacy violations without persisting or echoing blocked values", async () => {
    const beforeCount = fixture.memoryStore!.tables.incidents.length;

    const houseNumberRes = await createIncidentPost(
      new Request("http://localhost:3000/api/incidents", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Turnstile-Token": "valid-turnstile-token",
        },
        body: JSON.stringify({
          neighborhoodId: SEED_NEIGHBORHOOD_IDS.centro,
          categoryId: SEED_CATEGORY_IDS.agua,
          streetName: "Rua Paraná, 987",
          description: "Falta de água na via desde cedo pela manhã.",
        }),
      })
    );
    expect(houseNumberRes.status).toBe(422);
    expect(houseNumberRes.headers.get("content-type")).toContain("application/problem+json");
    const houseBody = await houseNumberRes.json();
    expect(JSON.stringify(houseBody)).not.toContain("987");

    const cpfRes = await createIncidentPost(
      new Request("http://localhost:3000/api/incidents", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Turnstile-Token": "valid-turnstile-token",
        },
        body: JSON.stringify({
          neighborhoodId: SEED_NEIGHBORHOOD_IDS.centro,
          categoryId: SEED_CATEGORY_IDS.agua,
          streetName: "Rua Paraná",
          description: "Sem água na via. Meu CPF é 111.222.333-44.",
        }),
      })
    );
    expect(cpfRes.status).toBe(422);
    const cpfBody = await cpfRes.json();
    expect(JSON.stringify(cpfBody)).not.toContain("111.222.333-44");

    // Nothing was persisted
    expect(fixture.memoryStore!.tables.incidents.length).toBe(beforeCount);
  });

  it("returns 403 ProblemDetails when X-Turnstile-Token is missing or invalid on every POST endpoint", async () => {
    const createNoToken = await createIncidentPost(
      new Request("http://localhost:3000/api/incidents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          neighborhoodId: SEED_NEIGHBORHOOD_IDS.centro,
          categoryId: SEED_CATEGORY_IDS.agua,
          streetName: "Rua Paraná",
          description: "Falta de água desde cedo na região central.",
        }),
      })
    );
    expect(createNoToken.status).toBe(403);

    const joinBadToken = await joinIncidentPost(
      new Request(`http://localhost:3000/api/incidents/${incidentId}/affected`, {
        method: "POST",
        headers: { "X-Turnstile-Token": "invalid-token" },
      }),
      { params: Promise.resolve({ incidentId }) }
    );
    expect(joinBadToken.status).toBe(403);

    const protoNoToken = await addProtocolPost(
      new Request(`http://localhost:3000/api/incidents/${incidentId}/protocols`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceContactId: SEED_CONTACT_IDS.copasa,
          protocolNumber: "202612290001",
        }),
      }),
      { params: Promise.resolve({ incidentId }) }
    );
    expect(protoNoToken.status).toBe(403);
  });
});
