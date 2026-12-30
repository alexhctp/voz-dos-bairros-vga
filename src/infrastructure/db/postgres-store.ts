import { and, asc, desc, eq, gte, inArray, isNotNull, lte, ne, sql } from "drizzle-orm";
import { getDb, type AppDatabase } from "./client";
import {
  antiAbuseEvents,
  communityFeedback,
  incidentEvents,
  incidentParticipations,
  incidents,
  neighborhoods,
  protocols,
  serviceCategories,
  serviceContacts,
  type AntiAbuseScope,
  type IncidentRow,
} from "./schema";
import {
  enforceIdempotentActionInTransaction,
  enforceQuotaInTransaction,
  type AntiAbuseTxStore,
  type IdempotentActionScope,
  type QuotaScope,
} from "@/infrastructure/anti-abuse/ip-rate-limiter";
import {
  ApiProblemError,
  badRequestProblem,
  conflictProblem,
  notFoundProblem,
} from "@/lib/api/problem-details";
import type {
  AddProtocolTxInput,
  CatalogCategoryDTO,
  CatalogContactDTO,
  CatalogDTO,
  CatalogNeighborhoodDTO,
  ConfirmResolutionTxInput,
  CreatedFeedbackDTO,
  CreateFeedbackTxInput,
  CreateIncidentTxInput,
  IncidentEventDTO,
  IncidentQueryFilters,
  JoinIncidentTxInput,
  PersistenceStore,
  ProtocolDTO,
  PurgeExpiredResult,
  RecordEmailActionTxInput,
  StoredIncidentRecord,
} from "./store";

const DEDUP_WINDOW_MS = 12 * 60 * 60 * 1000;
const RETENTION_TWO_YEARS_MS = 2 * 365 * 24 * 60 * 60 * 1000;
const FEEDBACK_CONTACT_RETENTION_MS = 180 * 24 * 60 * 60 * 1000;
const FEEDBACK_RECORD_RETENTION_MS = 365 * 24 * 60 * 60 * 1000;
export const MINIMIZED_DESCRIPTION_TEXT =
  "Relato minimizado automaticamente após 2 anos da resolução, conforme política de retenção LGPD.";

function isPgUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const record = error as { code?: string; cause?: { code?: string } };
  return record.code === "23505" || record.cause?.code === "23505";
}

function createPgAntiAbuseTxStore(
  tx: Parameters<Parameters<AppDatabase["transaction"]>[0]>[0]
): AntiAbuseTxStore {
  return {
    async acquireAdvisoryLock(lockKey: string): Promise<void> {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`);
    },
    async countActiveEvents(
      actorHashes: readonly string[],
      scopeKey: QuotaScope,
      windowStart: Date,
      now: Date
    ): Promise<number> {
      const uniqueHashes = [...new Set(actorHashes)];
      const rows = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(antiAbuseEvents)
        .where(
          and(
            inArray(antiAbuseEvents.actor_hash, uniqueHashes),
            eq(antiAbuseEvents.scope_key, scopeKey),
            gte(antiAbuseEvents.occurred_at, windowStart),
            gte(antiAbuseEvents.expires_at, now)
          )
        );
      return rows[0]?.count ?? 0;
    },
    async hasActiveIncidentEvent(
      actorHashes: readonly string[],
      scopeKey: IdempotentActionScope,
      incidentId: string,
      windowStart: Date,
      now: Date
    ): Promise<boolean> {
      const uniqueHashes = [...new Set(actorHashes)];
      const rows = await tx
        .select({ id: antiAbuseEvents.id })
        .from(antiAbuseEvents)
        .where(
          and(
            inArray(antiAbuseEvents.actor_hash, uniqueHashes),
            eq(antiAbuseEvents.scope_key, scopeKey),
            eq(antiAbuseEvents.incident_id, incidentId),
            gte(antiAbuseEvents.occurred_at, windowStart),
            gte(antiAbuseEvents.expires_at, now)
          )
        )
        .limit(1);
      return rows.length > 0;
    },
    async recordEvent(entry: {
      actorHash: string;
      scopeKey: AntiAbuseScope;
      incidentId: string | null;
      occurredAt: Date;
      expiresAt: Date;
    }): Promise<void> {
      await tx.insert(antiAbuseEvents).values({
        actor_hash: entry.actorHash,
        scope_key: entry.scopeKey,
        incident_id: entry.incidentId,
        occurred_at: entry.occurredAt,
        expires_at: entry.expiresAt,
      });
    },
  };
}

function mapContactRow(
  row: typeof serviceContacts.$inferSelect,
  includeRules = false
): CatalogContactDTO {
  return {
    id: row.id,
    providerName: row.provider_name,
    departmentName: row.department_name,
    email: row.email,
    channelType: row.channel_type,
    channelValue: row.channel_value,
    sourceUrl: row.source_url,
    verifiedAt: row.verified_at.toISOString(),
    ...(includeRules
      ? {
          protocolRuleVersion: row.protocol_rule_version,
          protocolPattern: row.protocol_pattern,
        }
      : {}),
  };
}

async function hydrateIncidents(
  db: AppDatabase | Parameters<Parameters<AppDatabase["transaction"]>[0]>[0],
  incidentRows: IncidentRow[]
): Promise<StoredIncidentRecord[]> {
  if (incidentRows.length === 0) {
    return [];
  }

  const incidentIds = incidentRows.map((r) => r.id);
  const neighborhoodIds = [...new Set(incidentRows.map((r) => r.neighborhood_id))];
  const categoryIds = [...new Set(incidentRows.map((r) => r.category_id))];

  const [nbRows, catRows, contactRows, protocolRows, eventRows] = await Promise.all([
    db.select().from(neighborhoods).where(inArray(neighborhoods.id, neighborhoodIds)),
    db.select().from(serviceCategories).where(inArray(serviceCategories.id, categoryIds)),
    db
      .select()
      .from(serviceContacts)
      .where(and(inArray(serviceContacts.category_id, categoryIds), eq(serviceContacts.active, true))),
    db
      .select()
      .from(protocols)
      .where(inArray(protocols.incident_id, incidentIds))
      .orderBy(asc(protocols.created_at)),
    db
      .select()
      .from(incidentEvents)
      .where(inArray(incidentEvents.incident_id, incidentIds))
      .orderBy(asc(incidentEvents.occurred_at)),
  ]);

  const nbMap = new Map<string, CatalogNeighborhoodDTO>(
    nbRows.map((n) => [n.id, { id: n.id, name: n.name, zone: n.zone }])
  );
  const contactsByCat = new Map<string, CatalogContactDTO[]>();
  for (const contact of contactRows) {
    const list = contactsByCat.get(contact.category_id) ?? [];
    list.push(mapContactRow(contact));
    contactsByCat.set(contact.category_id, list);
  }
  const catMap = new Map<string, CatalogCategoryDTO>(
    catRows.map((c) => [
      c.id,
      {
        id: c.id,
        slug: c.slug,
        name: c.name,
        requiresProtocol: c.requires_protocol,
        contacts: contactsByCat.get(c.id) ?? [],
      },
    ])
  );

  const protocolsByIncident = new Map<string, ProtocolDTO[]>();
  for (const p of protocolRows) {
    const list = protocolsByIncident.get(p.incident_id) ?? [];
    list.push({
      id: p.id,
      serviceContactId: p.service_contact_id,
      protocolNumber: p.protocol_number,
      createdAt: p.created_at.toISOString(),
    });
    protocolsByIncident.set(p.incident_id, list);
  }

  const eventsByIncident = new Map<string, IncidentEventDTO[]>();
  for (const e of eventRows) {
    const list = eventsByIncident.get(e.incident_id) ?? [];
    list.push({
      id: e.id,
      eventType: e.event_type,
      occurredAt: e.occurred_at.toISOString(),
      safeMetadata: e.safe_metadata ?? {},
    });
    eventsByIncident.set(e.incident_id, list);
  }

  const hydrated: StoredIncidentRecord[] = [];
  for (const row of incidentRows) {
    const neighborhood = nbMap.get(row.neighborhood_id);
    const category = catMap.get(row.category_id);
    if (!neighborhood || !category) continue;
    hydrated.push({
      id: row.id,
      neighborhood,
      category,
      streetName: row.street_name,
      streetNameNormalized: row.street_name_normalized,
      description: row.description,
      status: row.status,
      affectedCount: row.affected_count,
      emailPressureCount: row.email_pressure_count,
      resolutionConfirmations: row.resolution_confirmations,
      createdAt: row.created_at,
      resolvedAt: row.resolved_at,
      protocols: protocolsByIncident.get(row.id) ?? [],
      events: eventsByIncident.get(row.id) ?? [],
    });
  }

  return hydrated;
}

export function createPostgresStore(dbOverride?: AppDatabase): PersistenceStore {
  const resolveDb = () => dbOverride ?? getDb();

  return {
    async getCatalog(): Promise<CatalogDTO> {
      const db = resolveDb();
      const [nbRows, catRows, contactRows] = await Promise.all([
        db
          .select()
          .from(neighborhoods)
          .where(eq(neighborhoods.active, true))
          .orderBy(asc(neighborhoods.name)),
        db
          .select()
          .from(serviceCategories)
          .where(eq(serviceCategories.active, true))
          .orderBy(asc(serviceCategories.name)),
        db
          .select()
          .from(serviceContacts)
          .where(eq(serviceContacts.active, true))
          .orderBy(asc(serviceContacts.provider_name)),
      ]);

      const contactsByCat = new Map<string, CatalogContactDTO[]>();
      for (const row of contactRows) {
        const list = contactsByCat.get(row.category_id) ?? [];
        list.push(mapContactRow(row));
        contactsByCat.set(row.category_id, list);
      }

      return {
        neighborhoods: nbRows.map((n) => ({ id: n.id, name: n.name, zone: n.zone })),
        categories: catRows.map((c) => ({
          id: c.id,
          slug: c.slug,
          name: c.name,
          requiresProtocol: c.requires_protocol,
          contacts: contactsByCat.get(c.id) ?? [],
        })),
      };
    },

    async getNeighborhoodById(id: string): Promise<CatalogNeighborhoodDTO | null> {
      const db = resolveDb();
      const rows = await db
        .select()
        .from(neighborhoods)
        .where(and(eq(neighborhoods.id, id), eq(neighborhoods.active, true)))
        .limit(1);
      const row = rows[0];
      return row ? { id: row.id, name: row.name, zone: row.zone } : null;
    },

    async getCategoryById(id: string): Promise<CatalogCategoryDTO | null> {
      const db = resolveDb();
      const rows = await db
        .select()
        .from(serviceCategories)
        .where(and(eq(serviceCategories.id, id), eq(serviceCategories.active, true)))
        .limit(1);
      const row = rows[0];
      if (!row) return null;
      const contacts = await db
        .select()
        .from(serviceContacts)
        .where(and(eq(serviceContacts.category_id, row.id), eq(serviceContacts.active, true)));
      return {
        id: row.id,
        slug: row.slug,
        name: row.name,
        requiresProtocol: row.requires_protocol,
        contacts: contacts.map((c) => mapContactRow(c)),
      };
    },

    async getServiceContactById(id: string) {
      const db = resolveDb();
      const rows = await db
        .select()
        .from(serviceContacts)
        .where(eq(serviceContacts.id, id))
        .limit(1);
      const row = rows[0];
      if (!row) return null;
      return {
        ...mapContactRow(row, true),
        categoryId: row.category_id,
        active: row.active,
      };
    },

    async listIncidents(filters?: IncidentQueryFilters): Promise<StoredIncidentRecord[]> {
      const db = resolveDb();
      const conditions = [];
      if (filters?.neighborhoodId) {
        conditions.push(eq(incidents.neighborhood_id, filters.neighborhoodId));
      }
      if (filters?.categoryId) {
        conditions.push(eq(incidents.category_id, filters.categoryId));
      }
      if (filters?.status) {
        conditions.push(eq(incidents.status, filters.status));
      }
      if (filters?.streetNameNormalized) {
        conditions.push(
          sql`${incidents.street_name_normalized} LIKE ${`%${filters.streetNameNormalized}%`}`
        );
      }
      if (filters?.from) {
        conditions.push(gte(incidents.created_at, filters.from));
      }
      if (filters?.to) {
        conditions.push(lte(incidents.created_at, filters.to));
      }

      const rows = await db
        .select()
        .from(incidents)
        .where(conditions.length > 0 ? and(...conditions) : undefined)
        .orderBy(desc(incidents.created_at));

      return hydrateIncidents(db, rows);
    },

    async getIncidentById(incidentId: string): Promise<StoredIncidentRecord | null> {
      const db = resolveDb();
      const rows = await db
        .select()
        .from(incidents)
        .where(eq(incidents.id, incidentId))
        .limit(1);
      if (rows.length === 0) return null;
      const hydrated = await hydrateIncidents(db, rows);
      return hydrated[0] ?? null;
    },

    async findSimilarActiveIncidents(params): Promise<StoredIncidentRecord[]> {
      const db = resolveDb();
      const rows = await db
        .select()
        .from(incidents)
        .where(
          and(
            eq(incidents.neighborhood_id, params.neighborhoodId),
            eq(incidents.category_id, params.categoryId),
            eq(incidents.street_name_normalized, params.streetNameNormalized),
            ne(incidents.status, "RESOLVED"),
            gte(incidents.created_at, params.since)
          )
        )
        .orderBy(desc(incidents.created_at));

      return hydrateIncidents(db, rows);
    },

    async createIncidentTx(input: CreateIncidentTxInput) {
      const db = resolveDb();
      const now = input.now ?? new Date();
      const dedupSince = new Date(now.getTime() - DEDUP_WINDOW_MS);

      return db.transaction(async (tx) => {
        const antiAbuseStore = createPgAntiAbuseTxStore(tx);

        // Verify catalog entities exist
        const [nb] = await tx
          .select({ id: neighborhoods.id })
          .from(neighborhoods)
          .where(and(eq(neighborhoods.id, input.neighborhoodId), eq(neighborhoods.active, true)))
          .limit(1);
        if (!nb) {
          throw new ApiProblemError(
            notFoundProblem("Bairro informado não encontrado no catálogo ativo.", input.instance)
          );
        }

        const [cat] = await tx
          .select({ id: serviceCategories.id })
          .from(serviceCategories)
          .where(
            and(eq(serviceCategories.id, input.categoryId), eq(serviceCategories.active, true))
          )
          .limit(1);
        if (!cat) {
          throw new ApiProblemError(
            notFoundProblem("Categoria informada não encontrada no catálogo ativo.", input.instance)
          );
        }

        // Acquire PostgreSQL transactional advisory lock on deduplication key
        const dedupLockKey = `dedup:${input.neighborhoodId}:${input.categoryId}:${input.streetNameNormalized}`;
        await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${dedupLockKey}, 0))`);

        // Re-query active matches within 12-hour window inside lock
        const existing = await tx
          .select({ id: incidents.id })
          .from(incidents)
          .where(
            and(
              eq(incidents.neighborhood_id, input.neighborhoodId),
              eq(incidents.category_id, input.categoryId),
              eq(incidents.street_name_normalized, input.streetNameNormalized),
              ne(incidents.status, "RESOLVED"),
              gte(incidents.created_at, dedupSince)
            )
          )
          .orderBy(desc(incidents.created_at))
          .limit(1);

        if (existing[0]) {
          throw new ApiProblemError(
            conflictProblem(
              "Já existe uma ocorrência aberta semelhante para esta rua nas últimas 12 horas. Adira à ocorrência existente para fortalecer o registro coletivo.",
              {
                existingIncidentId: existing[0].id,
                instance: input.instance,
                type: "https://voz-dos-bairros-vga.local/problems/duplicate-incident",
                title: "Ocorrência semelhante já registrada",
              }
            )
          );
        }

        // Enforce 3 creations / rolling 24h atomically
        await enforceQuotaInTransaction({
          store: antiAbuseStore,
          clientIp: input.clientIp,
          scopeKey: "INCIDENT_CREATE",
          now,
          instance: input.instance,
        });

        const [created] = await tx
          .insert(incidents)
          .values({
            neighborhood_id: input.neighborhoodId,
            category_id: input.categoryId,
            street_name: input.streetName,
            street_name_normalized: input.streetNameNormalized,
            description: input.description,
            status: "OPEN",
            affected_count: 1,
            email_pressure_count: 0,
            resolution_confirmations: 0,
            created_at: now,
          })
          .returning();

        if (!created) {
          throw new Error("Falha ao inserir ocorrência.");
        }

        await tx.insert(incidentParticipations).values({
          incident_id: created.id,
          token_digest: input.tokenDigest,
          digest_key_version: input.digestKeyVersion,
          kind: "AFFECTED",
          created_at: now,
          expires_at: input.participationExpiresAt,
        });

        await tx.insert(incidentEvents).values({
          incident_id: created.id,
          event_type: "INCIDENT_CREATED",
          occurred_at: now,
          safe_metadata: {
            affectedCount: 1,
          },
        });

        if (input.initialProtocol) {
          await tx.insert(protocols).values({
            incident_id: created.id,
            service_contact_id: input.initialProtocol.serviceContactId,
            protocol_number: input.initialProtocol.protocolNumber,
            protocol_number_normalized: input.initialProtocol.protocolNumberNormalized,
            validation_rule_version: input.initialProtocol.validationRuleVersion,
            created_at: now,
          });
          await tx.insert(incidentEvents).values({
            incident_id: created.id,
            event_type: "PROTOCOL_ADDED",
            occurred_at: now,
            safe_metadata: {
              protocolNumber: input.initialProtocol.protocolNumber,
              serviceContactId: input.initialProtocol.serviceContactId,
              validationRuleVersion: input.initialProtocol.validationRuleVersion,
            },
          });
        }

        const hydrated = await hydrateIncidents(tx, [created]);
        return {
          incident: hydrated[0]!,
          participantCounted: true as const,
        };
      });
    },

    async joinIncidentAffectedTx(input: JoinIncidentTxInput) {
      const db = resolveDb();
      const now = input.now ?? new Date();

      return db.transaction(async (tx) => {
        const antiAbuseStore = createPgAntiAbuseTxStore(tx);

        const [incident] = await tx
          .select()
          .from(incidents)
          .where(eq(incidents.id, input.incidentId))
          .limit(1);

        if (!incident) {
          throw new ApiProblemError(notFoundProblem("Ocorrência não encontrada.", input.instance));
        }

        await enforceIdempotentActionInTransaction({
          store: antiAbuseStore,
          clientIp: input.clientIp,
          scopeKey: "AFFECTED",
          incidentId: input.incidentId,
          now,
          instance: input.instance,
        });

        const existingParticipation = await tx
          .select({ id: incidentParticipations.id })
          .from(incidentParticipations)
          .where(
            and(
              eq(incidentParticipations.incident_id, input.incidentId),
              eq(incidentParticipations.token_digest, input.tokenDigest),
              eq(incidentParticipations.kind, "AFFECTED")
            )
          )
          .limit(1);

        if (existingParticipation.length > 0) {
          return {
            counted: false,
            affectedCount: incident.affected_count,
          };
        }

        try {
          await tx.insert(incidentParticipations).values({
            incident_id: input.incidentId,
            token_digest: input.tokenDigest,
            digest_key_version: input.digestKeyVersion,
            kind: "AFFECTED",
            created_at: now,
            expires_at: input.participationExpiresAt,
          });
        } catch (err) {
          if (isPgUniqueViolation(err)) {
            return {
              counted: false,
              affectedCount: incident.affected_count,
            };
          }
          throw err;
        }

        const [updated] = await tx
          .update(incidents)
          .set({ affected_count: sql`${incidents.affected_count} + 1` })
          .where(eq(incidents.id, input.incidentId))
          .returning();

        const nextCount = updated?.affected_count ?? incident.affected_count + 1;

        await tx.insert(incidentEvents).values({
          incident_id: input.incidentId,
          event_type: "AFFECTED_JOINED",
          occurred_at: now,
          safe_metadata: {
            affectedCount: nextCount,
          },
        });

        return {
          counted: true,
          affectedCount: nextCount,
        };
      });
    },

    async addProtocolTx(input: AddProtocolTxInput): Promise<ProtocolDTO> {
      const db = resolveDb();
      const now = input.now ?? new Date();

      return db.transaction(async (tx) => {
        const antiAbuseStore = createPgAntiAbuseTxStore(tx);

        const [incident] = await tx
          .select()
          .from(incidents)
          .where(eq(incidents.id, input.incidentId))
          .limit(1);

        if (!incident) {
          throw new ApiProblemError(notFoundProblem("Ocorrência não encontrada.", input.instance));
        }

        const [contact] = await tx
          .select()
          .from(serviceContacts)
          .where(eq(serviceContacts.id, input.serviceContactId))
          .limit(1);

        if (!contact || !contact.active) {
          throw new ApiProblemError(
            notFoundProblem("Prestador/órgão informado não encontrado no catálogo ativo.", input.instance)
          );
        }

        if (contact.category_id !== incident.category_id) {
          throw new ApiProblemError(
            badRequestProblem(
              "O prestador informado não corresponde à categoria desta ocorrência.",
              { serviceContactId: ["Prestador incompatível com a categoria da ocorrência."] },
              input.instance
            )
          );
        }

        // Check duplicate before consuming quota
        const existingProtocol = await tx
          .select({ id: protocols.id })
          .from(protocols)
          .where(
            and(
              eq(protocols.incident_id, input.incidentId),
              eq(protocols.protocol_number_normalized, input.protocolNumberNormalized)
            )
          )
          .limit(1);

        if (existingProtocol.length > 0) {
          throw new ApiProblemError(
            conflictProblem(
              "Este número de protocolo já está vinculado a esta ocorrência.",
              {
                instance: input.instance,
                type: "https://voz-dos-bairros-vga.local/problems/duplicate-protocol",
                title: "Protocolo já vinculado",
              }
            )
          );
        }

        await enforceQuotaInTransaction({
          store: antiAbuseStore,
          clientIp: input.clientIp,
          scopeKey: "PROTOCOL_CREATE",
          incidentId: input.incidentId,
          now,
          instance: input.instance,
        });

        try {
          const [inserted] = await tx
            .insert(protocols)
            .values({
              incident_id: input.incidentId,
              service_contact_id: input.serviceContactId,
              protocol_number: input.protocolNumber,
              protocol_number_normalized: input.protocolNumberNormalized,
              validation_rule_version: input.validationRuleVersion,
              created_at: now,
            })
            .returning();

          if (!inserted) {
            throw new Error("Falha ao vincular protocolo.");
          }

          await tx.insert(incidentEvents).values({
            incident_id: input.incidentId,
            event_type: "PROTOCOL_ADDED",
            occurred_at: now,
            safe_metadata: {
              protocolNumber: inserted.protocol_number,
              serviceContactId: inserted.service_contact_id,
              validationRuleVersion: inserted.validation_rule_version,
            },
          });

          return {
            id: inserted.id,
            serviceContactId: inserted.service_contact_id,
            protocolNumber: inserted.protocol_number,
            createdAt: inserted.created_at.toISOString(),
          };
        } catch (err) {
          if (isPgUniqueViolation(err)) {
            throw new ApiProblemError(
              conflictProblem(
                "Este número de protocolo já está vinculado a esta ocorrência.",
                {
                  instance: input.instance,
                  type: "https://voz-dos-bairros-vga.local/problems/duplicate-protocol",
                  title: "Protocolo já vinculado",
                }
              )
            );
          }
          throw err;
        }
      });
    },

    async recordEmailActionTx(input: RecordEmailActionTxInput) {
      const db = resolveDb();
      const now = input.now ?? new Date();

      return db.transaction(async (tx) => {
        const antiAbuseStore = createPgAntiAbuseTxStore(tx);

        const [incident] = await tx
          .select()
          .from(incidents)
          .where(eq(incidents.id, input.incidentId))
          .limit(1);

        if (!incident) {
          throw new ApiProblemError(notFoundProblem("Ocorrência não encontrada.", input.instance));
        }

        await enforceIdempotentActionInTransaction({
          store: antiAbuseStore,
          clientIp: input.clientIp,
          scopeKey: "EMAIL_PRESSURE",
          incidentId: input.incidentId,
          now,
          instance: input.instance,
        });

        const nextStatus = incident.status === "OPEN" ? "IN_COLLECTION" : incident.status;

        const [updated] = await tx
          .update(incidents)
          .set({
            email_pressure_count: sql`${incidents.email_pressure_count} + 1`,
            status: nextStatus,
          })
          .where(eq(incidents.id, input.incidentId))
          .returning();

        const updatedRow = updated ?? {
          ...incident,
          email_pressure_count: incident.email_pressure_count + 1,
          status: nextStatus,
        };

        try {
          await tx.insert(incidentEvents).values({
            incident_id: input.incidentId,
            event_type: "EMAIL_ACTION_STARTED",
            occurred_at: now,
            idempotency_key: input.idempotencyKey ?? null,
            safe_metadata: {
              action: input.action,
            },
          });
        } catch (err) {
          if (isPgUniqueViolation(err)) {
            throw new ApiProblemError(
              conflictProblem(
                "Esta ação de cobrança já foi registrada.",
                {
                  instance: input.instance,
                  type: "https://voz-dos-bairros-vga.local/problems/action-already-recorded",
                  title: "Ação já registrada",
                }
              )
            );
          }
          throw err;
        }

        const hydrated = await hydrateIncidents(tx, [updatedRow]);
        return {
          recorded: true as const,
          pressureCount: updatedRow.email_pressure_count,
          incident: hydrated[0]!,
        };
      });
    },

    async confirmResolutionTx(input: ConfirmResolutionTxInput) {
      const db = resolveDb();
      const now = input.now ?? new Date();

      return db.transaction(async (tx) => {
        const antiAbuseStore = createPgAntiAbuseTxStore(tx);

        const [incident] = await tx
          .select()
          .from(incidents)
          .where(eq(incidents.id, input.incidentId))
          .limit(1);

        if (!incident) {
          throw new ApiProblemError(notFoundProblem("Ocorrência não encontrada.", input.instance));
        }

        await enforceIdempotentActionInTransaction({
          store: antiAbuseStore,
          clientIp: input.clientIp,
          scopeKey: "RESOLVE_VOTE",
          incidentId: input.incidentId,
          now,
          instance: input.instance,
        });

        if (incident.status === "RESOLVED") {
          return {
            counted: false,
            resolutionConfirmations: incident.resolution_confirmations,
            affectedCount: incident.affected_count,
            status: "RESOLVED" as const,
            resolvedAt: incident.resolved_at,
          };
        }

        const existingVote = await tx
          .select({ id: incidentParticipations.id })
          .from(incidentParticipations)
          .where(
            and(
              eq(incidentParticipations.incident_id, input.incidentId),
              eq(incidentParticipations.token_digest, input.tokenDigest),
              eq(incidentParticipations.kind, "RESOLUTION")
            )
          )
          .limit(1);

        if (existingVote.length > 0) {
          return {
            counted: false,
            resolutionConfirmations: incident.resolution_confirmations,
            affectedCount: incident.affected_count,
            status: incident.status,
            resolvedAt: incident.resolved_at,
          };
        }

        await tx.insert(incidentParticipations).values({
          incident_id: input.incidentId,
          token_digest: input.tokenDigest,
          digest_key_version: input.digestKeyVersion,
          kind: "RESOLUTION",
          created_at: now,
          expires_at: input.participationExpiresAt,
        });

        const nextConfirmations = incident.resolution_confirmations + 1;
        const denominator = Math.max(1, incident.affected_count);
        const reachedThreshold = nextConfirmations * 100 >= denominator * 70;
        const nextStatus = reachedThreshold ? "RESOLVED" : incident.status;
        const nextResolvedAt = reachedThreshold ? incident.resolved_at ?? now : incident.resolved_at;

        await tx
          .update(incidents)
          .set({
            resolution_confirmations: nextConfirmations,
            status: nextStatus,
            resolved_at: nextResolvedAt,
          })
          .where(eq(incidents.id, input.incidentId));

        await tx.insert(incidentEvents).values({
          incident_id: input.incidentId,
          event_type: "RESOLUTION_CONFIRMED",
          occurred_at: now,
          safe_metadata: {
            resolutionConfirmations: nextConfirmations,
            affectedCount: incident.affected_count,
          },
        });

        if (reachedThreshold) {
          await tx.insert(incidentEvents).values({
            incident_id: input.incidentId,
            event_type: "INCIDENT_RESOLVED",
            occurred_at: now,
            safe_metadata: {
              resolutionConfirmations: nextConfirmations,
              affectedCount: incident.affected_count,
            },
          });
        }

        return {
          counted: true,
          resolutionConfirmations: nextConfirmations,
          affectedCount: incident.affected_count,
          status: nextStatus,
          resolvedAt: nextResolvedAt,
        };
      });
    },

    async createFeedbackTx(input: CreateFeedbackTxInput): Promise<CreatedFeedbackDTO> {
      const db = resolveDb();
      const now = input.now ?? new Date();
      const contactExpiresAt = input.returnContact
        ? new Date(now.getTime() + FEEDBACK_CONTACT_RETENTION_MS)
        : null;
      const expiresAt = new Date(now.getTime() + FEEDBACK_RECORD_RETENTION_MS);

      return db.transaction(async (tx) => {
        await enforceQuotaInTransaction({
          store: createPgAntiAbuseTxStore(tx),
          clientIp: input.clientIp,
          scopeKey: "FEEDBACK_CREATE",
          incidentId: null,
          now,
          instance: input.instance,
        });

        const [inserted] = await tx
          .insert(communityFeedback)
          .values({
            category: input.category,
            message: input.message,
            return_contact: input.returnContact,
            created_at: now,
            contact_expires_at: contactExpiresAt,
            expires_at: expiresAt,
          })
          .returning({
            id: communityFeedback.id,
            category: communityFeedback.category,
            created_at: communityFeedback.created_at,
          });

        if (!inserted) {
          throw new Error("Falha ao inserir sugestão da comunidade.");
        }

        return {
          id: inserted.id,
          category: inserted.category,
          createdAt: inserted.created_at.toISOString(),
        };
      });
    },

    async purgeExpiredData(now: Date = new Date()): Promise<PurgeExpiredResult> {
      const db = resolveDb();
      const retentionCutoff = new Date(now.getTime() - RETENTION_TWO_YEARS_MS);

      return db.transaction(async (tx) => {
        const deletedAntiAbuse = await tx
          .delete(antiAbuseEvents)
          .where(lte(antiAbuseEvents.expires_at, now))
          .returning({ id: antiAbuseEvents.id });

        const deletedParticipations = await tx
          .delete(incidentParticipations)
          .where(lte(incidentParticipations.expires_at, now))
          .returning({ id: incidentParticipations.id });

        const minimized = await tx
          .update(incidents)
          .set({ description: MINIMIZED_DESCRIPTION_TEXT })
          .where(
            and(
              eq(incidents.status, "RESOLVED"),
              lte(incidents.resolved_at, retentionCutoff),
              ne(incidents.description, MINIMIZED_DESCRIPTION_TEXT)
            )
          )
          .returning({ id: incidents.id });

        const redactedContacts = await tx
          .update(communityFeedback)
          .set({
            return_contact: null,
            contact_expires_at: null,
          })
          .where(
            and(
              isNotNull(communityFeedback.return_contact),
              lte(communityFeedback.contact_expires_at, now)
            )
          )
          .returning({ id: communityFeedback.id });

        const deletedFeedbackRows = await tx
          .delete(communityFeedback)
          .where(lte(communityFeedback.expires_at, now))
          .returning({ id: communityFeedback.id });

        return {
          deletedAntiAbuseEvents: deletedAntiAbuse.length,
          deletedParticipations: deletedParticipations.length,
          minimizedIncidents: minimized.length,
          redactedFeedbackContacts: redactedContacts.length,
          deletedFeedback: deletedFeedbackRows.length,
        };
      });
    },
  };
}
