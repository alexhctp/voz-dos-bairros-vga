import type { IncidentStatus } from "./schema/incidents";
import type { IncidentEventType } from "./schema/events";
import type { FeedbackCategory } from "./schema/feedback";

export interface CatalogContactDTO {
  id: string;
  providerName: string;
  departmentName: string | null;
  email: string | null;
  channelType: "email" | "phone" | "web" | "other";
  channelValue: string | null;
  sourceUrl: string;
  verifiedAt: string;
  protocolRuleVersion?: string | null;
  protocolPattern?: string | null;
}

export interface CatalogNeighborhoodDTO {
  id: string;
  name: string;
  zone: string | null;
}

export interface CatalogCategoryDTO {
  id: string;
  slug: string;
  name: string;
  requiresProtocol: boolean;
  contacts: CatalogContactDTO[];
}

export interface CatalogDTO {
  neighborhoods: CatalogNeighborhoodDTO[];
  categories: CatalogCategoryDTO[];
}

export interface ProtocolDTO {
  id: string;
  serviceContactId: string;
  protocolNumber: string;
  createdAt: string;
}

export interface IncidentEventDTO {
  id: string;
  eventType: IncidentEventType;
  occurredAt: string;
  safeMetadata: Record<string, string | number | boolean | null>;
}

export interface StoredIncidentRecord {
  id: string;
  neighborhood: CatalogNeighborhoodDTO;
  category: CatalogCategoryDTO;
  streetName: string;
  streetNameNormalized: string;
  description: string;
  status: IncidentStatus;
  affectedCount: number;
  emailPressureCount: number;
  resolutionConfirmations: number;
  createdAt: Date;
  resolvedAt: Date | null;
  protocols: ProtocolDTO[];
  events: IncidentEventDTO[];
}

export interface IncidentQueryFilters {
  neighborhoodId?: string;
  categoryId?: string;
  status?: IncidentStatus;
  streetNameNormalized?: string;
  from?: Date;
  to?: Date;
}

export interface CreateIncidentTxInput {
  neighborhoodId: string;
  categoryId: string;
  streetName: string;
  streetNameNormalized: string;
  description: string;
  clientIp: string;
  tokenDigest: string;
  digestKeyVersion: string;
  participationExpiresAt: Date;
  now?: Date;
  instance?: string;
  initialProtocol?: {
    serviceContactId: string;
    protocolNumber: string;
    protocolNumberNormalized: string;
    validationRuleVersion: string;
  };
}

export interface JoinIncidentTxInput {
  incidentId: string;
  clientIp: string;
  tokenDigest: string;
  digestKeyVersion: string;
  participationExpiresAt: Date;
  now?: Date;
  instance?: string;
}

export interface AddProtocolTxInput {
  incidentId: string;
  serviceContactId: string;
  protocolNumber: string;
  protocolNumberNormalized: string;
  validationRuleVersion: string;
  clientIp: string;
  now?: Date;
  instance?: string;
}

export interface RecordEmailActionTxInput {
  incidentId: string;
  action: "open_mailto" | "copy_recipients" | "copy_body";
  idempotencyKey?: string;
  clientIp: string;
  now?: Date;
  instance?: string;
}

export interface ConfirmResolutionTxInput {
  incidentId: string;
  clientIp: string;
  tokenDigest: string;
  digestKeyVersion: string;
  participationExpiresAt: Date;
  now?: Date;
  instance?: string;
}

export interface CreateFeedbackTxInput {
  category: FeedbackCategory;
  message: string;
  returnContact: string | null;
  clientIp: string;
  now?: Date;
  instance?: string;
}

export interface CreatedFeedbackDTO {
  id: string;
  category: FeedbackCategory;
  createdAt: string;
}

export interface PurgeExpiredResult {
  deletedAntiAbuseEvents: number;
  deletedParticipations: number;
  minimizedIncidents: number;
  redactedFeedbackContacts: number;
  deletedFeedback: number;
}

export interface PersistenceStore {
  getCatalog(): Promise<CatalogDTO>;
  getNeighborhoodById(id: string): Promise<CatalogNeighborhoodDTO | null>;
  getCategoryById(id: string): Promise<CatalogCategoryDTO | null>;
  getServiceContactById(id: string): Promise<
    (CatalogContactDTO & { categoryId: string; active: boolean }) | null
  >;
  listIncidents(filters?: IncidentQueryFilters): Promise<StoredIncidentRecord[]>;
  getIncidentById(incidentId: string): Promise<StoredIncidentRecord | null>;
  findSimilarActiveIncidents(params: {
    neighborhoodId: string;
    categoryId: string;
    streetNameNormalized: string;
    since: Date;
  }): Promise<StoredIncidentRecord[]>;
  createIncidentTx(input: CreateIncidentTxInput): Promise<{
    incident: StoredIncidentRecord;
    participantCounted: true;
  }>;
  joinIncidentAffectedTx(input: JoinIncidentTxInput): Promise<{
    counted: boolean;
    affectedCount: number;
  }>;
  addProtocolTx(input: AddProtocolTxInput): Promise<ProtocolDTO>;
  recordEmailActionTx(input: RecordEmailActionTxInput): Promise<{
    recorded: true;
    pressureCount: number;
    incident: StoredIncidentRecord;
  }>;
  confirmResolutionTx(input: ConfirmResolutionTxInput): Promise<{
    counted: boolean;
    resolutionConfirmations: number;
    affectedCount: number;
    status: IncidentStatus;
    resolvedAt: Date | null;
  }>;
  createFeedbackTx(input: CreateFeedbackTxInput): Promise<CreatedFeedbackDTO>;
  purgeExpiredData(now?: Date): Promise<PurgeExpiredResult>;
}

import { createPostgresStore } from "./postgres-store";
import { createInMemoryStore } from "./memory-store";

let overrideStore: PersistenceStore | null = null;
let defaultStore: PersistenceStore | null = null;

export function setPersistenceStoreForTest(store: PersistenceStore | null): void {
  overrideStore = store;
}

export function getPersistenceStore(): PersistenceStore {
  if (overrideStore) {
    return overrideStore;
  }
  if (!defaultStore) {
    if (process.env.DATABASE_URL?.trim()) {
      defaultStore = createPostgresStore();
    } else {
      defaultStore = createInMemoryStore({ seedCatalog: true });
    }
  }
  return defaultStore;
}

export function resetDefaultPersistenceStore(): void {
  defaultStore = null;
}
