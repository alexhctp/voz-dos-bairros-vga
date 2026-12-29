import { describe, expect, it } from "vitest";
import {
  validatePublicDescription,
  validatePublicStreetName,
} from "@/domain/incidents/validate-public-fields";

describe("validatePublicFields — LGPD & Privacy semantic rules (US2)", () => {
  it("allows clean street names including Brazilian date-named streets without house numbers", () => {
    expect(validatePublicStreetName("Rua Paraná").valid).toBe(true);
    expect(validatePublicStreetName("Rua 15 de Novembro").valid).toBe(true);
    expect(validatePublicStreetName("Rua 7 de Setembro").valid).toBe(true);
    expect(validatePublicStreetName("Avenida 31 de Março").valid).toBe(true);
    expect(validatePublicStreetName("Rua 1º de Maio").valid).toBe(true);
  });

  it("rejects residential house numbers in streetName with educational message and never echoes the blocked value", () => {
    const cases = [
      "Rua Paraná, 123",
      "Rua Paraná nº 45",
      "Rua Paraná numero 89",
      "Av. Rio Branco 540",
      "Rua Tiradentes casa 12",
      "Rua São Paulo apto 302",
    ];
    for (const input of cases) {
      const result = validatePublicStreetName(input);
      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.message).toMatch(/número|residência|público/i);
        expect(result.message).not.toContain(input);
        expect(result.message).not.toMatch(/123|45|89|540|302/);
      }
    }
  });

  it("rejects CPF, phone, email, residential address, and personal identification markers in description without echoing PII", () => {
    const blockedSamples = [
      { value: "Falta de água, meu CPF é 123.456.789-01 para contato.", secret: "123.456.789-01" },
      { value: "Sem luz aqui, ligue para (35) 99876-5432 urgente.", secret: "99876-5432" },
      { value: "Podem responder em morador.silva@exemplo.com por favor.", secret: "morador.silva@exemplo.com" },
      { value: "Meu nome é Carlos Alberto e estou sem água na rua.", secret: "Carlos Alberto" },
      { value: "Sou a Maria Fernanda e a coleta não passou hoje.", secret: "Maria Fernanda" },
      { value: "Falar com João Pedro sobre o buraco na via.", secret: "João Pedro" },
      { value: "Vazamento bem na frente da casa 412 da rua.", secret: "412" },
    ];

    for (const sample of blockedSamples) {
      const result = validatePublicDescription(sample.value);
      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.message).toMatch(/impessoal|pessoais|privacidade/i);
        expect(result.message).not.toContain(sample.secret);
      }
    }
  });

  it("allows impersonal public incident descriptions", () => {
    const ok = validatePublicDescription(
      "Falta de abastecimento de água em toda a extensão da via desde ontem à noite."
    );
    expect(ok.valid).toBe(true);
  });
});
