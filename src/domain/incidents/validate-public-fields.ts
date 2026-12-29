export type FieldValidationResult =
  | { valid: true }
  | { valid: false; code: string; message: string };

const DATE_NAMED_STREET_PATTERN =
  /\b\d{1,2}\s*[º°o]?\s+de\s+(?:janeiro|fevereiro|mar[cç]o|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b/gi;

const HOUSE_NUMBER_KEYWORD_PATTERN =
  /\b(?:n[º°]|n\.\s*(?=\d)|n[uú]m(?:ero)?|casa|cs\.?|apto?\.?|apartamento|lote|lt\.?|fundos|sobrado)\s*[:#-]?\s*\d+[a-z]?\b|\b(?:bloco|bl\.?)\s*[:#-]?\s*(?:\d+|[a-z])\b/i;

const TRAILING_OR_COMMA_NUMBER_PATTERN = /(?:,\s*|\s+)\d{1,5}[a-z]?\b/i;
const STANDALONE_DIGIT_PATTERN = /\b\d+\b/;

const CPF_PATTERN = /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/;
const EMAIL_PATTERN = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
const PHONE_PATTERN =
  /(?:\+?55\s*)?(?:\(?\d{2}\)?\s*)?(?:9\s?\d{4}|\d{4})[\s.-]?\d{4}\b/;
const PERSONAL_MARKER_PATTERN =
  /(?:^|[^\p{L}])(?:meu\s+nome\s+[eé]\s+\p{L}{2,}|me\s+chamo\s+\p{L}{2,}|sou\s+[oa]\s+\p{L}{2,}|falar\s+com\s+\p{L}{2,}|procurar\s+(?:por\s+)?\p{L}{2,}|assinado\s+por\s+\p{L}{2,}|atenciosamente,?\s+\p{L}{2,}|moro\s+no\s+n[º°o]?|minha\s+casa\s+(?:[eé]\s+)?(?:n[º°o]?\s*)?\d+)/iu;

const STREET_PRIVACY_MESSAGE =
  "Informe apenas o nome público da rua, sem número de residência, apartamento, bloco ou complemento. Isso protege a privacidade dos moradores (LGPD).";

const DESCRIPTION_PRIVACY_MESSAGE =
  "Por privacidade (LGPD), reescreva o relato de forma impessoal, sem incluir número de residência, CPF, telefone, e-mail ou nomes próprios.";

export function validatePublicStreetName(streetName: string): FieldValidationResult {
  const trimmed = streetName.trim();

  // Strip legitimate date-based Brazilian street names (e.g., "Rua 15 de Novembro")
  const withoutDateNames = trimmed.replace(DATE_NAMED_STREET_PATTERN, " ");

  if (HOUSE_NUMBER_KEYWORD_PATTERN.test(withoutDateNames)) {
    return {
      valid: false,
      code: "street_residential_number",
      message: STREET_PRIVACY_MESSAGE,
    };
  }

  if (
    TRAILING_OR_COMMA_NUMBER_PATTERN.test(withoutDateNames) ||
    STANDALONE_DIGIT_PATTERN.test(withoutDateNames)
  ) {
    return {
      valid: false,
      code: "street_residential_number",
      message: STREET_PRIVACY_MESSAGE,
    };
  }

  if (EMAIL_PATTERN.test(trimmed) || CPF_PATTERN.test(trimmed) || PHONE_PATTERN.test(trimmed)) {
    return {
      valid: false,
      code: "street_personal_data",
      message: STREET_PRIVACY_MESSAGE,
    };
  }

  return { valid: true };
}

export function validatePublicDescription(description: string): FieldValidationResult {
  const trimmed = description.trim();

  if (CPF_PATTERN.test(trimmed)) {
    return {
      valid: false,
      code: "description_cpf_detected",
      message: DESCRIPTION_PRIVACY_MESSAGE,
    };
  }

  if (EMAIL_PATTERN.test(trimmed)) {
    return {
      valid: false,
      code: "description_email_detected",
      message: DESCRIPTION_PRIVACY_MESSAGE,
    };
  }

  if (PHONE_PATTERN.test(trimmed)) {
    return {
      valid: false,
      code: "description_phone_detected",
      message: DESCRIPTION_PRIVACY_MESSAGE,
    };
  }

  if (HOUSE_NUMBER_KEYWORD_PATTERN.test(trimmed)) {
    return {
      valid: false,
      code: "description_address_detected",
      message: DESCRIPTION_PRIVACY_MESSAGE,
    };
  }

  if (PERSONAL_MARKER_PATTERN.test(trimmed)) {
    return {
      valid: false,
      code: "description_personal_marker_detected",
      message: DESCRIPTION_PRIVACY_MESSAGE,
    };
  }

  return { valid: true };
}
