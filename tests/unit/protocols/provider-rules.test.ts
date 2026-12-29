import { describe, expect, it } from "vitest";
import { validateProtocolForProvider } from "@/domain/protocols/validate-protocol";

describe("validateProtocolForProvider — canonical & versioned rules (US3)", () => {
  const copasaRule = {
    providerName: "COPASA",
    categoryId: "cat-agua",
    protocolRuleVersion: "copasa-v1",
    protocolPattern: "^(COPASA-)?[0-9]{8,20}$",
  };

  const genericRule = {
    providerName: "Prefeitura de Varginha — SOSUB",
    categoryId: "cat-vias",
    protocolRuleVersion: null,
    protocolPattern: null,
  };

  it("enforces base regex ^[A-Z0-9-]{6,30}$ before provider-specific rules", () => {
    const shortRes = validateProtocolForProvider({
      rawProtocol: "12345",
      incidentCategoryId: "cat-agua",
      contact: copasaRule,
    });
    expect(shortRes.valid).toBe(false);
    if (!shortRes.valid) {
      expect(shortRes.code).toBe("invalid_base_format");
    }

    const badChars = validateProtocolForProvider({
      rawProtocol: "COPASA#20261229",
      incidentCategoryId: "cat-agua",
      contact: copasaRule,
    });
    expect(badChars.valid).toBe(false);
    if (!badChars.valid) {
      expect(badChars.code).toBe("invalid_base_format");
    }
  });

  it("validates against versioned provider pattern and produces canonical & normalized forms", () => {
    const ok = validateProtocolForProvider({
      rawProtocol: "  copasa-202612290001  ",
      incidentCategoryId: "cat-agua",
      contact: copasaRule,
    });
    expect(ok).toEqual({
      valid: true,
      protocolNumber: "COPASA-202612290001",
      protocolNumberNormalized: "COPASA202612290001",
      validationRuleVersion: "copasa-v1",
    });

    const mismatch = validateProtocolForProvider({
      rawProtocol: "CEMIG-999888777",
      incidentCategoryId: "cat-agua",
      contact: copasaRule,
    });
    expect(mismatch.valid).toBe(false);
    if (!mismatch.valid) {
      expect(mismatch.code).toBe("provider_pattern_mismatch");
    }
  });

  it("rejects contact belonging to another category", () => {
    const wrongCategory = validateProtocolForProvider({
      rawProtocol: "202612290001",
      incidentCategoryId: "cat-energia",
      contact: copasaRule,
    });
    expect(wrongCategory.valid).toBe(false);
    if (!wrongCategory.valid) {
      expect(wrongCategory.code).toBe("provider_category_mismatch");
    }
  });

  it("falls back to canonical generic-v1 when contact has no provider-specific pattern", () => {
    const ok = validateProtocolForProvider({
      rawProtocol: "sosub-2026-0042",
      incidentCategoryId: "cat-vias",
      contact: genericRule,
    });
    expect(ok).toEqual({
      valid: true,
      protocolNumber: "SOSUB-2026-0042",
      protocolNumberNormalized: "SOSUB20260042",
      validationRuleVersion: "generic-v1",
    });
  });
});
