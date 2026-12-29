import { describe, expect, it } from "vitest";
import { buildMailtoUri, MAILTO_SAFE_MAX_LENGTH } from "@/domain/email/build-mailto";
import { formatChargeMessage } from "@/domain/email/format-charge-message";

describe("buildMailtoUri & formatChargeMessage (US4)", () => {
  it("encodes UTF-8 accents with RFC 6068 percent-encoding, includes to/cc, and strips CR/LF control chars", () => {
    const built = buildMailtoUri({
      to: ["limpezaurbana@varginha.mg.gov.br\r\nBcc:evil@example.com"],
      cc: ["sosub@varginha.mg.gov.br"],
      subject: "Solicitação de providência — Coleta de Lixo no Centro\r\nX-Inject: 1",
      body: "Prezados,\nSolicitamos atenção à Rua Paraná — São José.",
    });

    expect(built.exceedsSafeLimit).toBe(false);
    expect(built.mailtoUrl).not.toBeNull();
    expect(built.to).toEqual(["limpezaurbana@varginha.mg.gov.br"]);
    expect(built.cc).toEqual(["sosub@varginha.mg.gov.br"]);
    expect(built.mailtoUrl).toContain("mailto:limpezaurbana@varginha.mg.gov.br?");
    expect(built.mailtoUrl).toContain("cc=sosub%40varginha.mg.gov.br");
    expect(built.mailtoUrl).toContain(encodeURIComponent("Solicitação"));
    expect(built.mailtoUrl).not.toContain("evil@example.com");
    expect(built.mailtoUrl).not.toContain("X-Inject");
  });

  it("returns mailtoUrl=null without truncating content when URI exceeds 1800 characters", () => {
    const longBody = "Informação detalhada sobre o serviço essencial. ".repeat(60).trim();
    const built = buildMailtoUri({
      to: ["sosub@varginha.mg.gov.br"],
      cc: [],
      subject: "Cobrança comunitária de infraestrutura",
      body: longBody,
    });

    expect(longBody.length).toBeGreaterThan(MAILTO_SAFE_MAX_LENGTH);
    expect(built.exceedsSafeLimit).toBe(true);
    expect(built.mailtoUrl).toBeNull();
    expect(built.body).toBe(longBody);
  });

  it("returns mailtoUrl=null when no verified institutional email exists", () => {
    const built = buildMailtoUri({
      to: [],
      cc: [],
      subject: "Cobrança",
      body: "Texto padrão",
    });
    expect(built.mailtoUrl).toBeNull();
    expect(built.exceedsSafeLimit).toBe(false);
  });

  it("formats neutral civic charge message with neighborhood, street, timestamp, duration, affected count, link, and independence notice", () => {
    const msg = formatChargeMessage({
      incidentId: "11111111-1111-4111-8111-111111111111",
      categoryName: "Limpeza Urbana e Coleta de Lixo",
      neighborhoodName: "Centro",
      streetName: "Rua Paraná",
      description: "Acúmulo de resíduos sem coleta há 3 dias na via pública.",
      createdAt: new Date("2026-12-28T10:00:00.000Z"),
      now: new Date("2026-12-29T10:00:00.000Z"),
      affectedCount: 7,
      protocolNumbers: ["SOSUB-20260001"],
      appUrl: "https://voz.example.org",
    });

    expect(msg.subject).toContain("Limpeza Urbana");
    expect(msg.subject).toContain("Centro");
    expect(msg.body).toContain("Rua Paraná");
    expect(msg.body).toContain("Centro");
    expect(msg.body).toContain("24 hora");
    expect(msg.body).toContain("7");
    expect(msg.body).toContain("SOSUB-20260001");
    expect(msg.body).toContain("https://voz.example.org/ocorrencia/11111111-1111-4111-8111-111111111111");
    expect(msg.body).toMatch(/iniciativa cidadã independente/i);
    expect(msg.body).not.toMatch(/e-mail enviado automaticamente/i);
  });
});
