import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setupTestDbFixture, type TestDbFixture } from "../db-fixture";
import {
  SEED_CATEGORY_IDS,
  SEED_CONTACT_IDS,
  SEED_NEIGHBORHOOD_IDS,
} from "../../../drizzle/seed-data";
import { GET as listIncidents, POST as createIncident } from "@/app/api/incidents/route";
import { GET as listIncidentsV1, POST as createIncidentV1 } from "@/app/api/v1/incidents/route";
import { GET as findMatches } from "@/app/api/incidents/matches/route";
import { GET as findMatchesV1 } from "@/app/api/v1/incidents/matches/route";
import { POST as joinIncident } from "@/app/api/incidents/[incidentId]/affected/route";
import { POST as joinIncidentV1 } from "@/app/api/v1/incidents/[incidentId]/affected/route";
import { POST as addProtocol } from "@/app/api/incidents/[incidentId]/protocols/route";
import { POST as addProtocolV1 } from "@/app/api/v1/incidents/[incidentId]/protocols/route";

describe("Route alias equivalence between /api/... and /api/v1/... (US2)", () => {
  let fixture: TestDbFixture;

  beforeEach(async () => {
    fixture = await setupTestDbFixture();
  });

  afterEach(async () => {
    await fixture.cleanup();
  });

  it("re-exports identical handlers for incidents list, create, matches, affected, and protocols", async () => {
    expect(listIncidentsV1).toBe(listIncidents);
    expect(createIncidentV1).toBe(createIncident);
    expect(findMatchesV1).toBe(findMatches);
    expect(joinIncidentV1).toBe(joinIncident);
    expect(addProtocolV1).toBe(addProtocol);

    // Create via /api/v1/incidents, read via /api/incidents and /api/incidents/matches
    const createRes = await createIncidentV1(
      new Request("http://localhost:3000/api/v1/incidents", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Turnstile-Token": "valid-turnstile-token",
          "X-Forwarded-For": "198.51.100.40",
        },
        body: JSON.stringify({
          neighborhoodId: SEED_NEIGHBORHOOD_IDS.centro,
          categoryId: SEED_CATEGORY_IDS.agua,
          streetName: "Rua Paraná",
          description: "Falta de abastecimento de água na região central.",
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const created = await createRes.json();

    const listA = await listIncidents(new Request("http://localhost:3000/api/incidents"));
    const listB = await listIncidentsV1(new Request("http://localhost:3000/api/v1/incidents"));
    expect(listA.status).toBe(listB.status);
    expect(await listA.json()).toEqual(await listB.json());

    const q = `?neighborhoodId=${SEED_NEIGHBORHOOD_IDS.centro}&categoryId=${SEED_CATEGORY_IDS.agua}&streetName=R.+Parana`;
    const mA = await findMatches(new Request(`http://localhost:3000/api/incidents/matches${q}`));
    const mB = await findMatchesV1(
      new Request(`http://localhost:3000/api/v1/incidents/matches${q}`)
    );
    expect(mA.status).toBe(200);
    expect(mB.status).toBe(200);
    expect(await mA.json()).toEqual(await mB.json());

    const ctx = { params: Promise.resolve({ incidentId: created.incident.id }) };
    const protoRes = await addProtocolV1(
      new Request(`http://localhost:3000/api/v1/incidents/${created.incident.id}/protocols`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Turnstile-Token": "valid-turnstile-token",
          "X-Forwarded-For": "198.51.100.41",
        },
        body: JSON.stringify({
          serviceContactId: SEED_CONTACT_IDS.copasa,
          protocolNumber: "202612290011",
        }),
      }),
      ctx
    );
    expect(protoRes.status).toBe(201);

    const joinRes = await joinIncident(
      new Request(`http://localhost:3000/api/incidents/${created.incident.id}/affected`, {
        method: "POST",
        headers: {
          "X-Turnstile-Token": "valid-turnstile-token",
          "X-Forwarded-For": "198.51.100.42",
        },
      }),
      ctx
    );
    expect(joinRes.status).toBe(200);
    const joinBody = await joinRes.json();
    expect(joinBody).toEqual({ counted: true, affectedCount: 2 });
  });
});
