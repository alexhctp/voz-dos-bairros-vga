import { buildMailtoUri } from "@/domain/email/build-mailto";
import { getPublicContactEmail } from "@/lib/env";

export interface FeedbackMailtoResult {
  available: boolean;
  email: string | null;
  subject: string;
  body: string;
  mailtoUrl: string | null;
}

const DEFAULT_FEEDBACK_SUBJECT = "[Voz dos Bairros VGA] Sugestão ou contato da comunidade";
const DEFAULT_FEEDBACK_BODY = [
  "Olá equipe do Voz dos Bairros VGA,",
  "",
  "Assunto (melhoria, novo bairro/serviço, relato de erro ou outro):",
  "",
  "Mensagem:",
  "",
  "(Lembrete LGPD: não inclua CPF nem endereço residencial completo.)",
].join("\n");

export function buildFeedbackMailto(options?: {
  contactEmail?: string | null;
  subject?: string;
  body?: string;
}): FeedbackMailtoResult {
  const email = getPublicContactEmail(options?.contactEmail);
  const subject = options?.subject ?? DEFAULT_FEEDBACK_SUBJECT;
  const body = options?.body ?? DEFAULT_FEEDBACK_BODY;

  if (!email) {
    return {
      available: false,
      email: null,
      subject,
      body,
      mailtoUrl: null,
    };
  }

  const built = buildMailtoUri({
    to: [email],
    subject,
    body,
  });

  if (built.to.length === 0) {
    return {
      available: false,
      email: null,
      subject: built.subject,
      body: built.body,
      mailtoUrl: null,
    };
  }

  return {
    available: true,
    email: built.to[0]!,
    subject: built.subject,
    body: built.body,
    mailtoUrl: built.mailtoUrl,
  };
}
