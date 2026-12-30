import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SiteFooter } from "@/components/layout/site-footer";
import { DEFAULT_GITHUB_REPOSITORY_URL, FOOTER_CREDIT_TEXT } from "@/lib/env";

describe("SiteFooter institutional global footer (US1)", () => {
  it("renders the exact required project credit text, constitutional notices, GitHub link, and /contato link", () => {
    const html = renderToStaticMarkup(React.createElement(SiteFooter));

    expect(html).toContain(FOOTER_CREDIT_TEXT);
    expect(html).toContain("Voz dos Bairros VGA - Feito com IA, café e indignação");
    expect(html).toContain("Iniciativa cidadã independente");
    expect(html).toContain("Prefeitura de Varginha");
    expect(html).toContain("LGPD");
    expect(html).toContain("best-effort");

    // Accessible external GitHub link opening in new tab safely
    expect(html).toContain(`href="${DEFAULT_GITHUB_REPOSITORY_URL}"`);
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain("GitHub do projeto");
    expect(html).toContain("(abre em nova aba)");

    // Quick link to Contact/Suggestions area
    expect(html).toContain('href="/contato"');
    expect(html).toContain("Contato e sugestões");
  });
});
