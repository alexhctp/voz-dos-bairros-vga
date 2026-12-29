import { buildMailtoUri } from "@/domain/email/build-mailto";
import { formatChargeMessage } from "@/domain/email/format-charge-message";
import { recordEmailActionTransactionally } from "@/infrastructure/db/transactions/record-email-action";
import type { PersistenceStore } from "@/infrastructure/db/store";
import { getPublicAppUrl } from "@/lib/env";

export interface StartEmailActionInput {
  incidentId: string;
  action: "open_mailto" | "copy_recipients" | "copy_body";
  idempotencyKey?: string;
  clientIp: string;
  now?: Date;
  instance?: string;
}

export interface StartEmailActionResult {
  recorded: true;
  pressureCount: number;
  to: string[];
  cc: string[];
  subject: string;
  body: string;
  mailtoUrl: string | null;
}

export async function startEmailActionUseCase(
  input: StartEmailActionInput,
  store?: PersistenceStore
): Promise<StartEmailActionResult> {
  const now = input.now ?? new Date();
  const txResult = await recordEmailActionTransactionally(
    {
      incidentId: input.incidentId,
      action: input.action,
      idempotencyKey: input.idempotencyKey,
      clientIp: input.clientIp,
      now,
      instance: input.instance,
    },
    store
  );

  const incident = txResult.incident;
  const verifiedEmails = incident.category.contacts
    .map((c) => c.email)
    .filter((email): email is string => typeof email === "string" && email.trim().length > 0);

  const to = verifiedEmails.length > 0 ? [verifiedEmails[0]!] : [];
  const cc = verifiedEmails.length > 1 ? verifiedEmails.slice(1) : [];

  const formatted = formatChargeMessage({
    incidentId: incident.id,
    categoryName: incident.category.name,
    neighborhoodName: incident.neighborhood.name,
    streetName: incident.streetName,
    description: incident.description,
    createdAt: incident.createdAt,
    now,
    affectedCount: incident.affectedCount,
    protocolNumbers: incident.protocols.map((p) => p.protocolNumber),
    appUrl: getPublicAppUrl(),
  });

  const built = buildMailtoUri({
    to,
    cc,
    subject: formatted.subject,
    body: formatted.body,
  });

  return {
    recorded: true,
    pressureCount: txResult.pressureCount,
    to: built.to,
    cc: built.cc,
    subject: built.subject,
    body: built.body,
    mailtoUrl: built.mailtoUrl,
  };
}
