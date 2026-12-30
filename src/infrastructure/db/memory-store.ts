import crypto from "node:crypto";
import {
  SEED_CATEGORIES,
  SEED_NEIGHBORHOODS,
  SEED_SERVICE_CONTACTS,
  type SeedCategory,
  type SeedNeighborhood,
  type SeedServiceContact,
} from "../../../drizzle/seed-data";
import {
  enforceIdempotentActionInTransaction,
  enforceQuotaInTransaction,
  type AntiAbuseTxStore,
  type IdempotentActionScope,
  type QuotaScope,
} from "@/infrastructure/anti-abuse/ip-rate-limiter";
import type { AntiAbuseScope } from "./schema/anti-abuse";
import type { IncidentEventType } from "./schema/events";
import type { FeedbackCategory } from "./schema/feedback";
import type { IncidentStatus, ParticipationKind } from "./schema/incidents";
import {
  ApiProblemError,
  badRequestProblem,
  conflictProblem,
  notFoundProblem,
} from "@/lib/api/problem-details";
import { MINIMIZED_DESCRIPTION_TEXT } from "./postgres-store";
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

interface MemoryIncident {
  id: string;
  neighborhoodId: string;
  categoryId: string;
  streetName: string;
  streetNameNormalized: string;
  description: string;
  status: IncidentStatus;
  affectedCount: number;
  emailPressureCount: number;
  resolutionConfirmations: number;
  createdAt: Date;
  resolvedAt: Date | null;
}

interface MemoryProtocol {
  id: string;
  incidentId: string;
  serviceContactId: string;
  protocolNumber: string;
  protocolNumberNormalized: string;
  validationRuleVersion: string;
  createdAt: Date;
}

interface MemoryParticipation {
  id: string;
  incidentId: string;
  tokenDigest: string;
  digestKeyVersion: string;
  kind: ParticipationKind;
  createdAt: Date;
  expiresAt: Date;
}

interface MemoryEvent {
  id: string;
  incidentId: string;
  eventType: IncidentEventType;
  occurredAt: Date;
  idempotencyKey: string | null;
  safeMetadata: Record<string, string | number | boolean | null>;
}

interface MemoryAntiAbuseEvent {
  id: string;
  actorHash: string;
  scopeKey: AntiAbuseScope;
  incidentId: string | null;
  occurredAt: Date;
  expiresAt: Date;
}

interface MemoryFeedback {
  id: string;
  category: FeedbackCategory;
  message: string;
  returnContact: string | null;
  createdAt: Date;
  contactExpiresAt: Date | null;
  expiresAt: Date;
}

class AsyncKeyedMutex {
  private queues = new Map<string, Promise<void>>();

  async runExclusive<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const previous = this.queues.get(key) ?? Promise.resolve();
    let release!: () => void;
    const next = new Promise<void>((resolve) => {
      release = resolve;
    });
    const chained = previous.then(() => next);
    this.queues.set(key, chained);

    await previous;
    try {
      return await fn();
    } finally {
      release();
      if (this.queues.get(key) === chained) {
        this.queues.delete(key);
      }
    }
  }
}

export interface InMemoryStoreInstance extends PersistenceStore {
  readonly tables: {
    neighborhoods: SeedNeighborhood[];
    categories: SeedCategory[];
    contacts: SeedServiceContact[];
    incidents: MemoryIncident[];
    protocols: MemoryProtocol[];
    participations: MemoryParticipation[];
    events: MemoryEvent[];
    antiAbuseEvents: MemoryAntiAbuseEvent[];
    feedback: MemoryFeedback[];
  };
  seedIncident(input: {
    id?: string;
    neighborhoodId: string;
    categoryId: string;
    streetName: string;
    streetNameNormalized: string;
    description: string;
    status?: IncidentStatus;
    affectedCount?: number;
    emailPressureCount?: number;
    resolutionConfirmations?: number;
    createdAt?: Date;
    resolvedAt?: Date | null;
    protocols?: Array<{
      id?: string;
      serviceContactId: string;
      protocolNumber: string;
      protocolNumberNormalized: string;
      validationRuleVersion?: string;
      createdAt?: Date;
    }>;
  }): string;
  clearMutableData(): void;
}

export function createInMemoryStore(options?: { seedCatalog?: boolean }): InMemoryStoreInstance {
  const seedCatalog = options?.seedCatalog ?? true;
  const mutex = new AsyncKeyedMutex();

  const tables = {
    neighborhoods: seedCatalog ? SEED_NEIGHBORHOODS.map((n) => ({ ...n })) : [],
    categories: seedCatalog ? SEED_CATEGORIES.map((c) => ({ ...c })) : [],
    contacts: seedCatalog ? SEED_SERVICE_CONTACTS.map((c) => ({ ...c })) : [],
    incidents: [] as MemoryIncident[],
    protocols: [] as MemoryProtocol[],
    participations: [] as MemoryParticipation[],
    events: [] as MemoryEvent[],
    antiAbuseEvents: [] as MemoryAntiAbuseEvent[],
    feedback: [] as MemoryFeedback[],
  };

  function mapContact(c: SeedServiceContact, includeRules = false): CatalogContactDTO {
    return {
      id: c.id,
      providerName: c.provider_name,
      departmentName: c.department_name,
      email: c.email,
      channelType: c.channel_type,
      channelValue: c.channel_value,
      sourceUrl: c.source_url,
      verifiedAt: c.verified_at.toISOString(),
      ...(includeRules
        ? {
            protocolRuleVersion: c.protocol_rule_version,
            protocolPattern: c.protocol_pattern,
          }
        : {}),
    };
  }

  function hydrate(inc: MemoryIncident): StoredIncidentRecord {
    const nb = tables.neighborhoods.find((n) => n.id === inc.neighborhoodId)!;
    const cat = tables.categories.find((c) => c.id === inc.categoryId)!;
    const contacts = tables.contacts
      .filter((c) => c.category_id === cat.id && c.active)
      .map((c) => mapContact(c));
    const incProtocols: ProtocolDTO[] = tables.protocols
      .filter((p) => p.incidentId === inc.id)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((p) => ({
        id: p.id,
        serviceContactId: p.serviceContactId,
        protocolNumber: p.protocolNumber,
        createdAt: p.createdAt.toISOString(),
      }));
    const incEvents: IncidentEventDTO[] = tables.events
      .filter((e) => e.incidentId === inc.id)
      .sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime())
      .map((e) => ({
        id: e.id,
        eventType: e.eventType,
        occurredAt: e.occurredAt.toISOString(),
        safeMetadata: { ...e.safeMetadata },
      }));

    return {
      id: inc.id,
      neighborhood: { id: nb.id, name: nb.name, zone: nb.zone },
      category: {
        id: cat.id,
        slug: cat.slug,
        name: cat.name,
        requiresProtocol: cat.requires_protocol,
        contacts,
      },
      streetName: inc.streetName,
      streetNameNormalized: inc.streetNameNormalized,
      description: inc.description,
      status: inc.status,
      affectedCount: inc.affectedCount,
      emailPressureCount: inc.emailPressureCount,
      resolutionConfirmations: inc.resolutionConfirmations,
      createdAt: inc.createdAt,
      resolvedAt: inc.resolvedAt,
      protocols: incProtocols,
      events: incEvents,
    };
  }

  function createStagedAntiAbuseStore(stagedEvents: MemoryAntiAbuseEvent[]): AntiAbuseTxStore {
    return {
      async acquireAdvisoryLock(): Promise<void> {
        // Lock serialization is enforced by mutex.runExclusive around the transaction
      },
      async countActiveEvents(
        actorHashes: readonly string[],
        scopeKey: QuotaScope,
        windowStart: Date,
        now: Date
      ): Promise<number> {
        const hashSet = new Set(actorHashes);
        return tables.antiAbuseEvents.filter(
          (e) =>
            hashSet.has(e.actorHash) &&
            e.scopeKey === scopeKey &&
            e.occurredAt.getTime() >= windowStart.getTime() &&
            e.expiresAt.getTime() >= now.getTime()
        ).length;
      },
      async hasActiveIncidentEvent(
        actorHashes: readonly string[],
        scopeKey: IdempotentActionScope,
        incidentId: string,
        windowStart: Date,
        now: Date
      ): Promise<boolean> {
        const hashSet = new Set(actorHashes);
        return tables.antiAbuseEvents.some(
          (e) =>
            hashSet.has(e.actorHash) &&
            e.scopeKey === scopeKey &&
            e.incidentId === incidentId &&
            e.occurredAt.getTime() >= windowStart.getTime() &&
            e.expiresAt.getTime() >= now.getTime()
        );
      },
      async recordEvent(entry): Promise<void> {
        stagedEvents.push({
          id: crypto.randomUUID(),
          actorHash: entry.actorHash,
          scopeKey: entry.scopeKey,
          incidentId: entry.incidentId,
          occurredAt: entry.occurredAt,
          expiresAt: entry.expiresAt,
        });
      },
    };
  }

  return {
    tables,

    seedIncident(input) {
      const id = input.id ?? crypto.randomUUID();
      const createdAt = input.createdAt ?? new Date();
      tables.incidents.push({
        id,
        neighborhoodId: input.neighborhoodId,
        categoryId: input.categoryId,
        streetName: input.streetName,
        streetNameNormalized: input.streetNameNormalized,
        description: input.description,
        status: input.status ?? "OPEN",
        affectedCount: input.affectedCount ?? 1,
        emailPressureCount: input.emailPressureCount ?? 0,
        resolutionConfirmations: input.resolutionConfirmations ?? 0,
        createdAt,
        resolvedAt: input.resolvedAt ?? null,
      });
      tables.events.push({
        id: crypto.randomUUID(),
        incidentId: id,
        eventType: "INCIDENT_CREATED",
        occurredAt: createdAt,
        idempotencyKey: null,
        safeMetadata: { affectedCount: input.affectedCount ?? 1 },
      });
      for (const p of input.protocols ?? []) {
        const pCreatedAt = p.createdAt ?? createdAt;
        tables.protocols.push({
          id: p.id ?? crypto.randomUUID(),
          incidentId: id,
          serviceContactId: p.serviceContactId,
          protocolNumber: p.protocolNumber,
          protocolNumberNormalized: p.protocolNumberNormalized,
          validationRuleVersion: p.validationRuleVersion ?? "generic-v1",
          createdAt: pCreatedAt,
        });
        tables.events.push({
          id: crypto.randomUUID(),
          incidentId: id,
          eventType: "PROTOCOL_ADDED",
          occurredAt: pCreatedAt,
          idempotencyKey: null,
          safeMetadata: {
            protocolNumber: p.protocolNumber,
            serviceContactId: p.serviceContactId,
          },
        });
      }
      return id;
    },

    clearMutableData() {
      tables.incidents.length = 0;
      tables.protocols.length = 0;
      tables.participations.length = 0;
      tables.events.length = 0;
      tables.antiAbuseEvents.length = 0;
      tables.feedback.length = 0;
    },

    async getCatalog(): Promise<CatalogDTO> {
      return {
        neighborhoods: tables.neighborhoods
          .filter((n) => n.active)
          .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
          .map((n) => ({ id: n.id, name: n.name, zone: n.zone })),
        categories: tables.categories
          .filter((c) => c.active)
          .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
          .map((c) => ({
            id: c.id,
            slug: c.slug,
            name: c.name,
            requiresProtocol: c.requires_protocol,
            contacts: tables.contacts
              .filter((ct) => ct.category_id === c.id && ct.active)
              .sort((a, b) => a.provider_name.localeCompare(b.provider_name, "pt-BR"))
              .map((ct) => mapContact(ct)),
          })),
      };
    },

    async getNeighborhoodById(id: string): Promise<CatalogNeighborhoodDTO | null> {
      const nb = tables.neighborhoods.find((n) => n.id === id && n.active);
      return nb ? { id: nb.id, name: nb.name, zone: nb.zone } : null;
    },

    async getCategoryById(id: string): Promise<CatalogCategoryDTO | null> {
      const cat = tables.categories.find((c) => c.id === id && c.active);
      if (!cat) return null;
      return {
        id: cat.id,
        slug: cat.slug,
        name: cat.name,
        requiresProtocol: cat.requires_protocol,
        contacts: tables.contacts
          .filter((c) => c.category_id === cat.id && c.active)
          .map((c) => mapContact(c)),
      };
    },

    async getServiceContactById(id: string) {
      const contact = tables.contacts.find((c) => c.id === id);
      if (!contact) return null;
      return {
        ...mapContact(contact, true),
        categoryId: contact.category_id,
        active: contact.active,
      };
    },

    async listIncidents(filters?: IncidentQueryFilters): Promise<StoredIncidentRecord[]> {
      return tables.incidents
        .filter((inc) => {
          if (filters?.neighborhoodId && inc.neighborhoodId !== filters.neighborhoodId) {
            return false;
          }
          if (filters?.categoryId && inc.categoryId !== filters.categoryId) {
            return false;
          }
          if (filters?.status && inc.status !== filters.status) {
            return false;
          }
          if (
            filters?.streetNameNormalized &&
            !inc.streetNameNormalized.includes(filters.streetNameNormalized)
          ) {
            return false;
          }
          if (filters?.from && inc.createdAt.getTime() < filters.from.getTime()) {
            return false;
          }
          if (filters?.to && inc.createdAt.getTime() > filters.to.getTime()) {
            return false;
          }
          return true;
        })
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .map(hydrate);
    },

    async getIncidentById(incidentId: string): Promise<StoredIncidentRecord | null> {
      const inc = tables.incidents.find((i) => i.id === incidentId);
      return inc ? hydrate(inc) : null;
    },

    async findSimilarActiveIncidents(params): Promise<StoredIncidentRecord[]> {
      return tables.incidents
        .filter(
          (inc) =>
            inc.neighborhoodId === params.neighborhoodId &&
            inc.categoryId === params.categoryId &&
            inc.streetNameNormalized === params.streetNameNormalized &&
            inc.status !== "RESOLVED" &&
            inc.createdAt.getTime() >= params.since.getTime()
        )
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .map(hydrate);
    },

    async createIncidentTx(input: CreateIncidentTxInput) {
      // Serialize globally across write transactions in memory to faithfully mirror
      // PostgreSQL advisory locks on both dedup key and actor quota without deadlock.
      return mutex.runExclusive("tx:write", async () => {
        // Yield once so concurrent callers genuinely contend on the lock
        await Promise.resolve();

        const now = input.now ?? new Date();
        const dedupSince = new Date(now.getTime() - DEDUP_WINDOW_MS);

        const nb = tables.neighborhoods.find((n) => n.id === input.neighborhoodId && n.active);
        if (!nb) {
          throw new ApiProblemError(
            notFoundProblem("Bairro informado não encontrado no catálogo ativo.", input.instance)
          );
        }
        const cat = tables.categories.find((c) => c.id === input.categoryId && c.active);
        if (!cat) {
          throw new ApiProblemError(
            notFoundProblem("Categoria informada não encontrada no catálogo ativo.", input.instance)
          );
        }

        const existing = tables.incidents
          .filter(
            (inc) =>
              inc.neighborhoodId === input.neighborhoodId &&
              inc.categoryId === input.categoryId &&
              inc.streetNameNormalized === input.streetNameNormalized &&
              inc.status !== "RESOLVED" &&
              inc.createdAt.getTime() >= dedupSince.getTime()
          )
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];

        if (existing) {
          throw new ApiProblemError(
            conflictProblem(
              "Já existe uma ocorrência aberta semelhante para esta rua nas últimas 12 horas. Adira à ocorrência existente para fortalecer o registro coletivo.",
              {
                existingIncidentId: existing.id,
                instance: input.instance,
                type: "https://voz-dos-bairros-vga.local/problems/duplicate-incident",
                title: "Ocorrência semelhante já registrada",
              }
            )
          );
        }

        const stagedAntiAbuse: MemoryAntiAbuseEvent[] = [];
        await enforceQuotaInTransaction({
          store: createStagedAntiAbuseStore(stagedAntiAbuse),
          clientIp: input.clientIp,
          scopeKey: "INCIDENT_CREATE",
          now,
          instance: input.instance,
        });

        const created: MemoryIncident = {
          id: crypto.randomUUID(),
          neighborhoodId: input.neighborhoodId,
          categoryId: input.categoryId,
          streetName: input.streetName,
          streetNameNormalized: input.streetNameNormalized,
          description: input.description,
          status: "OPEN",
          affectedCount: 1,
          emailPressureCount: 0,
          resolutionConfirmations: 0,
          createdAt: now,
          resolvedAt: null,
        };

        tables.antiAbuseEvents.push(...stagedAntiAbuse);
        tables.incidents.push(created);
        tables.participations.push({
          id: crypto.randomUUID(),
          incidentId: created.id,
          tokenDigest: input.tokenDigest,
          digestKeyVersion: input.digestKeyVersion,
          kind: "AFFECTED",
          createdAt: now,
          expiresAt: input.participationExpiresAt,
        });
        tables.events.push({
          id: crypto.randomUUID(),
          incidentId: created.id,
          eventType: "INCIDENT_CREATED",
          occurredAt: now,
          idempotencyKey: null,
          safeMetadata: { affectedCount: 1 },
        });

        if (input.initialProtocol) {
          tables.protocols.push({
            id: crypto.randomUUID(),
            incidentId: created.id,
            serviceContactId: input.initialProtocol.serviceContactId,
            protocolNumber: input.initialProtocol.protocolNumber,
            protocolNumberNormalized: input.initialProtocol.protocolNumberNormalized,
            validationRuleVersion: input.initialProtocol.validationRuleVersion,
            createdAt: now,
          });
          tables.events.push({
            id: crypto.randomUUID(),
            incidentId: created.id,
            eventType: "PROTOCOL_ADDED",
            occurredAt: now,
            idempotencyKey: null,
            safeMetadata: {
              protocolNumber: input.initialProtocol.protocolNumber,
              serviceContactId: input.initialProtocol.serviceContactId,
              validationRuleVersion: input.initialProtocol.validationRuleVersion,
            },
          });
        }

        return {
          incident: hydrate(created),
          participantCounted: true as const,
        };
      });
    },

    async joinIncidentAffectedTx(input: JoinIncidentTxInput) {
      return mutex.runExclusive("tx:write", async () => {
        await Promise.resolve();
        const now = input.now ?? new Date();
        const inc = tables.incidents.find((i) => i.id === input.incidentId);
        if (!inc) {
          throw new ApiProblemError(notFoundProblem("Ocorrência não encontrada.", input.instance));
        }

        const stagedAntiAbuse: MemoryAntiAbuseEvent[] = [];
        await enforceIdempotentActionInTransaction({
          store: createStagedAntiAbuseStore(stagedAntiAbuse),
          clientIp: input.clientIp,
          scopeKey: "AFFECTED",
          incidentId: input.incidentId,
          now,
          instance: input.instance,
        });

        const existingToken = tables.participations.find(
          (p) =>
            p.incidentId === input.incidentId &&
            p.tokenDigest === input.tokenDigest &&
            p.kind === "AFFECTED"
        );
        if (existingToken) {
          tables.antiAbuseEvents.push(...stagedAntiAbuse);
          return { counted: false, affectedCount: inc.affectedCount };
        }

        tables.antiAbuseEvents.push(...stagedAntiAbuse);
        tables.participations.push({
          id: crypto.randomUUID(),
          incidentId: input.incidentId,
          tokenDigest: input.tokenDigest,
          digestKeyVersion: input.digestKeyVersion,
          kind: "AFFECTED",
          createdAt: now,
          expiresAt: input.participationExpiresAt,
        });
        inc.affectedCount += 1;
        tables.events.push({
          id: crypto.randomUUID(),
          incidentId: input.incidentId,
          eventType: "AFFECTED_JOINED",
          occurredAt: now,
          idempotencyKey: null,
          safeMetadata: { affectedCount: inc.affectedCount },
        });

        return { counted: true, affectedCount: inc.affectedCount };
      });
    },

    async addProtocolTx(input: AddProtocolTxInput): Promise<ProtocolDTO> {
      return mutex.runExclusive("tx:write", async () => {
        await Promise.resolve();
        const now = input.now ?? new Date();
        const inc = tables.incidents.find((i) => i.id === input.incidentId);
        if (!inc) {
          throw new ApiProblemError(notFoundProblem("Ocorrência não encontrada.", input.instance));
        }

        const contact = tables.contacts.find((c) => c.id === input.serviceContactId && c.active);
        if (!contact) {
          throw new ApiProblemError(
            notFoundProblem(
              "Prestador/órgão informado não encontrado no catálogo ativo.",
              input.instance
            )
          );
        }

        if (contact.category_id !== inc.categoryId) {
          throw new ApiProblemError(
            badRequestProblem(
              "O prestador informado não corresponde à categoria desta ocorrência.",
              { serviceContactId: ["Prestador incompatível com a categoria da ocorrência."] },
              input.instance
            )
          );
        }

        const duplicate = tables.protocols.find(
          (p) =>
            p.incidentId === input.incidentId &&
            p.protocolNumberNormalized === input.protocolNumberNormalized
        );
        if (duplicate) {
          throw new ApiProblemError(
            conflictProblem("Este número de protocolo já está vinculado a esta ocorrência.", {
              instance: input.instance,
              type: "https://voz-dos-bairros-vga.local/problems/duplicate-protocol",
              title: "Protocolo já vinculado",
            })
          );
        }

        const stagedAntiAbuse: MemoryAntiAbuseEvent[] = [];
        await enforceQuotaInTransaction({
          store: createStagedAntiAbuseStore(stagedAntiAbuse),
          clientIp: input.clientIp,
          scopeKey: "PROTOCOL_CREATE",
          incidentId: input.incidentId,
          now,
          instance: input.instance,
        });

        const inserted: MemoryProtocol = {
          id: crypto.randomUUID(),
          incidentId: input.incidentId,
          serviceContactId: input.serviceContactId,
          protocolNumber: input.protocolNumber,
          protocolNumberNormalized: input.protocolNumberNormalized,
          validationRuleVersion: input.validationRuleVersion,
          createdAt: now,
        };
        tables.antiAbuseEvents.push(...stagedAntiAbuse);
        tables.protocols.push(inserted);
        tables.events.push({
          id: crypto.randomUUID(),
          incidentId: input.incidentId,
          eventType: "PROTOCOL_ADDED",
          occurredAt: now,
          idempotencyKey: null,
          safeMetadata: {
            protocolNumber: inserted.protocolNumber,
            serviceContactId: inserted.serviceContactId,
            validationRuleVersion: inserted.validationRuleVersion,
          },
        });

        return {
          id: inserted.id,
          serviceContactId: inserted.serviceContactId,
          protocolNumber: inserted.protocolNumber,
          createdAt: inserted.createdAt.toISOString(),
        };
      });
    },

    async recordEmailActionTx(input: RecordEmailActionTxInput) {
      return mutex.runExclusive("tx:write", async () => {
        await Promise.resolve();
        const now = input.now ?? new Date();
        const inc = tables.incidents.find((i) => i.id === input.incidentId);
        if (!inc) {
          throw new ApiProblemError(notFoundProblem("Ocorrência não encontrada.", input.instance));
        }

        if (
          input.idempotencyKey &&
          tables.events.some(
            (e) => e.incidentId === input.incidentId && e.idempotencyKey === input.idempotencyKey
          )
        ) {
          throw new ApiProblemError(
            conflictProblem("Esta ação de cobrança já foi registrada.", {
              instance: input.instance,
              type: "https://voz-dos-bairros-vga.local/problems/action-already-recorded",
              title: "Ação já registrada",
            })
          );
        }

        const stagedAntiAbuse: MemoryAntiAbuseEvent[] = [];
        await enforceIdempotentActionInTransaction({
          store: createStagedAntiAbuseStore(stagedAntiAbuse),
          clientIp: input.clientIp,
          scopeKey: "EMAIL_PRESSURE",
          incidentId: input.incidentId,
          now,
          instance: input.instance,
        });

        tables.antiAbuseEvents.push(...stagedAntiAbuse);
        inc.emailPressureCount += 1;
        if (inc.status === "OPEN") {
          inc.status = "IN_COLLECTION";
        }
        tables.events.push({
          id: crypto.randomUUID(),
          incidentId: input.incidentId,
          eventType: "EMAIL_ACTION_STARTED",
          occurredAt: now,
          idempotencyKey: input.idempotencyKey ?? null,
          safeMetadata: { action: input.action },
        });

        return {
          recorded: true as const,
          pressureCount: inc.emailPressureCount,
          incident: hydrate(inc),
        };
      });
    },

    async confirmResolutionTx(input: ConfirmResolutionTxInput) {
      return mutex.runExclusive("tx:write", async () => {
        await Promise.resolve();
        const now = input.now ?? new Date();
        const inc = tables.incidents.find((i) => i.id === input.incidentId);
        if (!inc) {
          throw new ApiProblemError(notFoundProblem("Ocorrência não encontrada.", input.instance));
        }

        const stagedAntiAbuse: MemoryAntiAbuseEvent[] = [];
        await enforceIdempotentActionInTransaction({
          store: createStagedAntiAbuseStore(stagedAntiAbuse),
          clientIp: input.clientIp,
          scopeKey: "RESOLVE_VOTE",
          incidentId: input.incidentId,
          now,
          instance: input.instance,
        });

        if (inc.status === "RESOLVED") {
          tables.antiAbuseEvents.push(...stagedAntiAbuse);
          return {
            counted: false,
            resolutionConfirmations: inc.resolutionConfirmations,
            affectedCount: inc.affectedCount,
            status: "RESOLVED" as const,
            resolvedAt: inc.resolvedAt,
          };
        }

        const existingVote = tables.participations.find(
          (p) =>
            p.incidentId === input.incidentId &&
            p.tokenDigest === input.tokenDigest &&
            p.kind === "RESOLUTION"
        );
        if (existingVote) {
          tables.antiAbuseEvents.push(...stagedAntiAbuse);
          return {
            counted: false,
            resolutionConfirmations: inc.resolutionConfirmations,
            affectedCount: inc.affectedCount,
            status: inc.status,
            resolvedAt: inc.resolvedAt,
          };
        }

        tables.antiAbuseEvents.push(...stagedAntiAbuse);
        tables.participations.push({
          id: crypto.randomUUID(),
          incidentId: input.incidentId,
          tokenDigest: input.tokenDigest,
          digestKeyVersion: input.digestKeyVersion,
          kind: "RESOLUTION",
          createdAt: now,
          expiresAt: input.participationExpiresAt,
        });
        inc.resolutionConfirmations += 1;

        const denominator = Math.max(1, inc.affectedCount);
        const reachedThreshold = inc.resolutionConfirmations * 100 >= denominator * 70;
        if (reachedThreshold) {
          inc.status = "RESOLVED";
          if (!inc.resolvedAt) {
            inc.resolvedAt = now;
          }
        }

        tables.events.push({
          id: crypto.randomUUID(),
          incidentId: input.incidentId,
          eventType: "RESOLUTION_CONFIRMED",
          occurredAt: now,
          idempotencyKey: null,
          safeMetadata: {
            resolutionConfirmations: inc.resolutionConfirmations,
            affectedCount: inc.affectedCount,
          },
        });

        if (reachedThreshold) {
          tables.events.push({
            id: crypto.randomUUID(),
            incidentId: input.incidentId,
            eventType: "INCIDENT_RESOLVED",
            occurredAt: now,
            idempotencyKey: null,
            safeMetadata: {
              resolutionConfirmations: inc.resolutionConfirmations,
              affectedCount: inc.affectedCount,
            },
          });
        }

        return {
          counted: true,
          resolutionConfirmations: inc.resolutionConfirmations,
          affectedCount: inc.affectedCount,
          status: inc.status,
          resolvedAt: inc.resolvedAt,
        };
      });
    },

    async createFeedbackTx(input: CreateFeedbackTxInput): Promise<CreatedFeedbackDTO> {
      return mutex.runExclusive("tx:write", async () => {
        await Promise.resolve();
        const now = input.now ?? new Date();
        const contactExpiresAt = input.returnContact
          ? new Date(now.getTime() + FEEDBACK_CONTACT_RETENTION_MS)
          : null;
        const expiresAt = new Date(now.getTime() + FEEDBACK_RECORD_RETENTION_MS);

        const stagedAntiAbuse: MemoryAntiAbuseEvent[] = [];
        await enforceQuotaInTransaction({
          store: createStagedAntiAbuseStore(stagedAntiAbuse),
          clientIp: input.clientIp,
          scopeKey: "FEEDBACK_CREATE",
          incidentId: null,
          now,
          instance: input.instance,
        });

        const inserted: MemoryFeedback = {
          id: crypto.randomUUID(),
          category: input.category,
          message: input.message,
          returnContact: input.returnContact,
          createdAt: now,
          contactExpiresAt,
          expiresAt,
        };

        tables.antiAbuseEvents.push(...stagedAntiAbuse);
        tables.feedback.push(inserted);

        return {
          id: inserted.id,
          category: inserted.category,
          createdAt: inserted.createdAt.toISOString(),
        };
      });
    },

    async purgeExpiredData(now: Date = new Date()): Promise<PurgeExpiredResult> {
      const retentionCutoff = new Date(now.getTime() - RETENTION_TWO_YEARS_MS);

      const beforeAntiAbuse = tables.antiAbuseEvents.length;
      for (let i = tables.antiAbuseEvents.length - 1; i >= 0; i -= 1) {
        if (tables.antiAbuseEvents[i]!.expiresAt.getTime() <= now.getTime()) {
          tables.antiAbuseEvents.splice(i, 1);
        }
      }
      const deletedAntiAbuseEvents = beforeAntiAbuse - tables.antiAbuseEvents.length;

      const beforeParticipations = tables.participations.length;
      for (let i = tables.participations.length - 1; i >= 0; i -= 1) {
        if (tables.participations[i]!.expiresAt.getTime() <= now.getTime()) {
          tables.participations.splice(i, 1);
        }
      }
      const deletedParticipations = beforeParticipations - tables.participations.length;

      let minimizedIncidents = 0;
      for (const inc of tables.incidents) {
        if (
          inc.status === "RESOLVED" &&
          inc.resolvedAt &&
          inc.resolvedAt.getTime() <= retentionCutoff.getTime() &&
          inc.description !== MINIMIZED_DESCRIPTION_TEXT
        ) {
          inc.description = MINIMIZED_DESCRIPTION_TEXT;
          minimizedIncidents += 1;
        }
      }

      let redactedFeedbackContacts = 0;
      for (const item of tables.feedback) {
        if (
          item.returnContact !== null &&
          item.contactExpiresAt &&
          item.contactExpiresAt.getTime() <= now.getTime()
        ) {
          item.returnContact = null;
          item.contactExpiresAt = null;
          redactedFeedbackContacts += 1;
        }
      }

      const beforeFeedback = tables.feedback.length;
      for (let i = tables.feedback.length - 1; i >= 0; i -= 1) {
        if (tables.feedback[i]!.expiresAt.getTime() <= now.getTime()) {
          tables.feedback.splice(i, 1);
        }
      }
      const deletedFeedback = beforeFeedback - tables.feedback.length;

      return {
        deletedAntiAbuseEvents,
        deletedParticipations,
        minimizedIncidents,
        redactedFeedbackContacts,
        deletedFeedback,
      };
    },
  };
}
