import { describe, expect, it } from "vitest";
import { normalizeStreetName } from "@/domain/incidents/normalize-street";

describe("normalizeStreetName (US2)", () => {
  it("normalizes accents, case, punctuation, extra whitespace, and thoroughfare prefixes", () => {
    expect(normalizeStreetName("Rua Paraná")).toBe("parana");
    expect(normalizeStreetName("R. PARANÁ")).toBe("parana");
    expect(normalizeStreetName("  r.   Paraná  ")).toBe("parana");
    expect(normalizeStreetName("Avenida   Rio Branco")).toBe("rio branco");
    expect(normalizeStreetName("Av. Rio Branco")).toBe("rio branco");
    expect(normalizeStreetName("Travessa São José")).toBe("sao jose");
    expect(normalizeStreetName("Tv. São José")).toBe("sao jose");
    expect(normalizeStreetName("Praça Getúlio Vargas")).toBe("getulio vargas");
  });

  it("produces identical keys across equivalent user spellings", () => {
    const a = normalizeStreetName("Rua Presidente Antônio Carlos");
    const b = normalizeStreetName("r. presidente antonio carlos");
    const c = normalizeStreetName("PRESIDENTE ANTÔNIO CARLOS");
    expect(a).toBe(b);
    expect(b).toBe(c);
  });
});
