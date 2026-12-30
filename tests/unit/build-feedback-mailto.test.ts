import { describe, expect, it } from "vitest";
import { buildFeedbackMailto } from "@/domain/email/build-feedback-mailto";

describe("buildFeedbackMailto institutional email builder (US3)", () => {
  it("builds a valid RFC 6068 mailto URI with prefilled subject and body when contact email is configured", () => {
    const result = buildFeedbackMailto({
      contactEmail: "Sugestoes@VozDosBairrosVGA.org",
    });

    expect(result.available).toBe(true);
    expect(result.email).toBe("sugestoes@vozdosbairrosvga.org");
    expect(result.mailtoUrl).toMatch(/^mailto:sugestoes@vozdosbairrosvga\.org\?subject=/);
    expect(result.subject).toContain("Voz dos Bairros VGA");
    expect(result.body).toContain("LGPD");
  });

  it("sanitizes header injection attempts in email or subject", () => {
    const result = buildFeedbackMailto({
      contactEmail: "contato@projeto.org\r\nBcc: attacker@evil.com",
      subject: "Assunto\r\nBcc: evil@example.com",
    });

    expect(result.available).toBe(true);
    expect(result.email).toBe("contato@projeto.org");
    expect(result.subject).toBe("Assunto");
    expect(result.mailtoUrl).not.toContain("evil.com");
  });

  it("degrades gracefully without inventing an address when contact email is missing or invalid", () => {
    for (const candidate of [null, "", "   ", "nao-e-um-email", "@invalido"]) {
      const result = buildFeedbackMailto({ contactEmail: candidate });
      expect(result.available).toBe(false);
      expect(result.email).toBeNull();
      expect(result.mailtoUrl).toBeNull();
    }
  });
});
