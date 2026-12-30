import type { FeedbackCategory } from "@/infrastructure/db/schema/feedback";
import type { FieldValidationResult } from "@/domain/incidents/validate-public-fields";

export const FEEDBACK_MESSAGE_MIN_LENGTH = 10;
export const FEEDBACK_MESSAGE_MAX_LENGTH = 2000;
export const FEEDBACK_RETURN_CONTACT_MAX_LENGTH = 160;

export interface FeedbackCategoryOption {
  value: FeedbackCategory;
  label: string;
  subjectLabel: string;
}

export const FEEDBACK_CATEGORIES: readonly FeedbackCategoryOption[] = [
  {
    value: "IMPROVEMENT",
    label: "Sugestão de melhoria",
    subjectLabel: "Sugestão de melhoria",
  },
  {
    value: "NEW_NEIGHBORHOOD_OR_SERVICE",
    label: "Novo bairro/serviço",
    subjectLabel: "Novo bairro ou categoria/serviço",
  },
  {
    value: "BUG_REPORT",
    label: "Reportar erro",
    subjectLabel: "Relato de erro na plataforma",
  },
  {
    value: "OTHER",
    label: "Outro",
    subjectLabel: "Contato geral",
  },
] as const;

const DATE_NAMED_STREET_PATTERN =
  /\b\d{1,2}\s*[º°o]?\s+de\s+(?:janeiro|fevereiro|mar[cç]o|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b/gi;

const CPF_PATTERN = /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/;

const HOUSE_NUMBER_KEYWORD_PATTERN =
  /\b(?:n[º°]|n\.\s*(?=\d)|casa|cs\.?|apto?\.?|apartamento|lote|lt\.?|fundos|sobrado|n[uú]m(?:ero)?\s+(?:da\s+casa|da\s+resid[êe]ncia|do\s+im[óo]vel))\s*[:#-]?\s*\d+[a-z]?\b|\b(?:bloco|bl\.?)\s*[:#-]?\s*(?:\d+|[a-z])\b/i;

const STREET_WITH_RESIDENTIAL_NUMBER_PATTERN =
  /\b(?:rua|r\.|avenida|av\.?|travessa|tv\.?|alameda|pra[cç]a|estrada|rodovia)\s+[\p{L}\s.'-]{2,60}(?:,\s*|\s+n[º°o]?\s*)\d{1,5}[a-z]?(?=\s|$|[.,:;!?-])/iu;

const PERSONAL_ADDRESS_MARKER_PATTERN =
  /(?:^|[^\p{L}])(?:moro\s+(?:na|no)\s+(?:rua|av\.?|avenida|n[º°o]?)|minha\s+casa\s+(?:[eé]\s+)?(?:n[º°o]?\s*)?\d+|meu\s+endere[cç]o\s+(?:[eé]|fica))(?=\s|$|[.,:;!?])/iu;

const FEEDBACK_MESSAGE_PRIVACY_MESSAGE =
  "Por privacidade (LGPD), remova CPF ou endereço/número residencial da mensagem antes de enviar. Canais institucionais de órgãos públicos podem ser citados normalmente.";

const RETURN_CONTACT_PRIVACY_MESSAGE =
  "Por privacidade (LGPD), o campo de contato opcional não aceita CPF nem endereço residencial. Informe apenas um e-mail, telefone/WhatsApp ou perfil social se desejar retorno.";

export function validateFeedbackMessage(message: string): FieldValidationResult {
  const trimmed = message.trim();
  const withoutDateNames = trimmed.replace(DATE_NAMED_STREET_PATTERN, " ");

  if (CPF_PATTERN.test(trimmed)) {
    return {
      valid: false,
      code: "feedback_message_cpf_detected",
      message: FEEDBACK_MESSAGE_PRIVACY_MESSAGE,
    };
  }

  if (
    HOUSE_NUMBER_KEYWORD_PATTERN.test(withoutDateNames) ||
    STREET_WITH_RESIDENTIAL_NUMBER_PATTERN.test(withoutDateNames) ||
    PERSONAL_ADDRESS_MARKER_PATTERN.test(withoutDateNames)
  ) {
    return {
      valid: false,
      code: "feedback_message_residential_address_detected",
      message: FEEDBACK_MESSAGE_PRIVACY_MESSAGE,
    };
  }

  return { valid: true };
}

export function validateOptionalReturnContact(
  returnContact: string | null | undefined
): FieldValidationResult {
  const trimmed = returnContact?.trim() ?? "";
  if (!trimmed) {
    return { valid: true };
  }

  const withoutDateNames = trimmed.replace(DATE_NAMED_STREET_PATTERN, " ");

  if (CPF_PATTERN.test(trimmed)) {
    return {
      valid: false,
      code: "return_contact_cpf_detected",
      message: RETURN_CONTACT_PRIVACY_MESSAGE,
    };
  }

  if (
    HOUSE_NUMBER_KEYWORD_PATTERN.test(withoutDateNames) ||
    STREET_WITH_RESIDENTIAL_NUMBER_PATTERN.test(withoutDateNames) ||
    PERSONAL_ADDRESS_MARKER_PATTERN.test(withoutDateNames)
  ) {
    return {
      valid: false,
      code: "return_contact_residential_address_detected",
      message: RETURN_CONTACT_PRIVACY_MESSAGE,
    };
  }

  return { valid: true };
}
