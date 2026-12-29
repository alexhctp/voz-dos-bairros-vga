export const CANONICAL_BASE_PROTOCOL_REGEX = /^[A-Z0-9-]{6,30}$/;
export const FALLBACK_PROTOCOL_RULE_VERSION = "generic-v1";

export interface ProviderProtocolRuleInput {
  providerName: string;
  categoryId: string;
  protocolRuleVersion: string | null | undefined;
  protocolPattern: string | null | undefined;
}

export type ProtocolValidationResult =
  | {
      valid: true;
      protocolNumber: string;
      protocolNumberNormalized: string;
      validationRuleVersion: string;
    }
  | {
      valid: false;
      code:
        | "invalid_base_format"
        | "provider_category_mismatch"
        | "provider_pattern_mismatch";
      message: string;
    };

export function canonicalizeProtocolInput(raw: string): string {
  return raw.trim().replace(/\s+/g, "").toUpperCase();
}

export function normalizeProtocolKey(canonical: string): string {
  return canonical.replace(/[\s-]+/g, "").toUpperCase();
}

export function validateProtocolForProvider(params: {
  rawProtocol: string;
  incidentCategoryId: string;
  contact: ProviderProtocolRuleInput;
}): ProtocolValidationResult {
  if (params.contact.categoryId !== params.incidentCategoryId) {
    return {
      valid: false,
      code: "provider_category_mismatch",
      message: `O prestador ${params.contact.providerName} não corresponde à categoria desta ocorrência.`,
    };
  }

  const canonical = canonicalizeProtocolInput(params.rawProtocol);
  if (!CANONICAL_BASE_PROTOCOL_REGEX.test(canonical)) {
    return {
      valid: false,
      code: "invalid_base_format",
      message:
        "Número de protocolo inválido. Informe entre 6 e 30 caracteres usando apenas letras maiúsculas, números ou hífen.",
    };
  }

  if (params.contact.protocolPattern && params.contact.protocolRuleVersion) {
    let providerRegex: RegExp;
    try {
      providerRegex = new RegExp(params.contact.protocolPattern);
    } catch {
      return {
        valid: false,
        code: "provider_pattern_mismatch",
        message: "Regra de protocolo do prestador indisponível para validação.",
      };
    }

    if (!providerRegex.test(canonical)) {
      return {
        valid: false,
        code: "provider_pattern_mismatch",
        message: `O número de protocolo não corresponde ao formato canônico aceito para ${params.contact.providerName} (regra ${params.contact.protocolRuleVersion}). Revise e tente novamente.`,
      };
    }

    return {
      valid: true,
      protocolNumber: canonical,
      protocolNumberNormalized: normalizeProtocolKey(canonical),
      validationRuleVersion: params.contact.protocolRuleVersion,
    };
  }

  return {
    valid: true,
    protocolNumber: canonical,
    protocolNumberNormalized: normalizeProtocolKey(canonical),
    validationRuleVersion: FALLBACK_PROTOCOL_RULE_VERSION,
  };
}
