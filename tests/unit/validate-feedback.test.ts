import { describe, expect, it } from "vitest";
import {
  FEEDBACK_CATEGORIES,
  validateFeedbackMessage,
  validateOptionalReturnContact,
} from "@/domain/feedback/validate-feedback";

describe("Community feedback domain validation & focused LGPD rules (US2)", () => {
  it("exposes all four canonical feedback categories", () => {
    expect(FEEDBACK_CATEGORIES.map((c) => c.value)).toEqual([
      "IMPROVEMENT",
      "NEW_NEIGHBORHOOD_OR_SERVICE",
      "BUG_REPORT",
      "OTHER",
    ]);
  });

  it("allows constructive suggestions including institutional agency email and phone numbers", () => {
    expect(
      validateFeedbackMessage(
        "Sugiro adicionar o bairro Jardim das Oliveiras e o canal da Secretaria de Obras (35) 3690-2000 ou ouvidoria@varginha.mg.gov.br."
      )
    ).toEqual({ valid: true });

    expect(
      validateFeedbackMessage(
        "Melhorar o filtro da Rua 15 de Novembro no painel para facilitar a busca no celular."
      )
    ).toEqual({ valid: true });
  });

  it("blocks CPF in feedback message without echoing the blocked value", () => {
    const cpf = "123.456.789-01";
    const result = validateFeedbackMessage(`Meu CPF é ${cpf} e gostaria de sugerir um novo filtro.`);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.code).toBe("feedback_message_cpf_detected");
      expect(result.message).not.toContain(cpf);
      expect(result.message).toContain("LGPD");
    }

    const plainCpf = "12345678901";
    const resultPlain = validateFeedbackMessage(`Documento ${plainCpf} para retorno.`);
    expect(resultPlain.valid).toBe(false);
    if (!resultPlain.valid) {
      expect(resultPlain.message).not.toContain(plainCpf);
    }
  });

  it("blocks residential numbers and personal address markers in feedback message", () => {
    const cases = [
      "Moro na Rua Paraná, 245 e quero sugerir melhoria no mapa.",
      "Favor incluir meu endereço casa 42 perto da praça.",
      "Sugestão de melhoria enviada do apto 302 bloco B.",
      "Meu endereço é Rua Tiradentes perto da escola.",
    ];

    for (const sample of cases) {
      const result = validateFeedbackMessage(sample);
      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.code).toBe("feedback_message_residential_address_detected");
      }
    }
  });

  it("accepts flexible optional return contact (empty, email, phone/WhatsApp, or social handle)", () => {
    expect(validateOptionalReturnContact(null)).toEqual({ valid: true });
    expect(validateOptionalReturnContact("")).toEqual({ valid: true });
    expect(validateOptionalReturnContact("morador@exemplo.org")).toEqual({ valid: true });
    expect(validateOptionalReturnContact("(35) 99999-1234")).toEqual({ valid: true });
    expect(validateOptionalReturnContact("@morador_vga")).toEqual({ valid: true });
  });

  it("blocks CPF and residential address inside optional return contact (Constitution Principle I)", () => {
    const cpf = "987.654.321-00";
    const cpfResult = validateOptionalReturnContact(cpf);
    expect(cpfResult.valid).toBe(false);
    if (!cpfResult.valid) {
      expect(cpfResult.code).toBe("return_contact_cpf_detected");
      expect(cpfResult.message).not.toContain(cpf);
    }

    const addrResult = validateOptionalReturnContact("Rua Paraná, 120 - casa 2");
    expect(addrResult.valid).toBe(false);
    if (!addrResult.valid) {
      expect(addrResult.code).toBe("return_contact_residential_address_detected");
    }
  });
});
