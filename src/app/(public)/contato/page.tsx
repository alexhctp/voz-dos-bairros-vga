import type { Metadata } from "next";
import Link from "next/link";
import { ContactFeedbackForm } from "@/components/feedback/contact-feedback-form";
import { DirectEmailCard } from "@/components/feedback/direct-email-card";
import { buildFeedbackMailto } from "@/domain/email/build-feedback-mailto";
import {
  getPublicContactEmail,
  getPublicGithubRepoUrl,
  getPublicTurnstileSiteKey,
} from "@/lib/env";

export const metadata: Metadata = {
  title: "Contato e Sugestões",
  description:
    "Envie sugestões de melhoria, novos bairros ou categorias de serviço e relatos de problemas na plataforma Voz dos Bairros VGA.",
};

export const dynamic = "force-dynamic";

export default function ContatoPage() {
  const turnstileSiteKey = getPublicTurnstileSiteKey();
  const contactEmail = getPublicContactEmail();
  const githubRepoUrl = getPublicGithubRepoUrl();
  const mailtoInfo = buildFeedbackMailto({ contactEmail });

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold m-0">
          Contato e Sugestões da Comunidade
        </h1>
        <p className="text-base text-[var(--text-muted)] m-0">
          Use este canal para sugerir melhorias na plataforma, pedir a inclusão ou correção de
          bairros, categorias e canais oficiais de serviços em Varginha, relatar erros técnicos ou
          tirar dúvidas sobre o projeto.
        </p>
      </header>

      <aside
        aria-label="Aviso importante sobre ocorrências de serviços públicos"
        className="bg-[var(--surface-muted)] border border-[var(--border)] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
      >
        <div className="space-y-1 text-sm">
          <p className="font-semibold text-[var(--text)] m-0">
            Quer relatar falta de água, energia, buraco ou outro problema no seu bairro?
          </p>
          <p className="text-[var(--text-muted)] m-0">
            Este espaço é voltado a sugestões sobre a plataforma e não substitui atendimento de
            emergência nem canais oficiais da Prefeitura ou concessionárias.
          </p>
        </div>
        <Link
          href="/nova-ocorrencia"
          className="inline-flex items-center justify-center shrink-0 px-4 py-2.5 min-h-12 rounded-lg text-sm font-semibold bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] no-underline"
        >
          Registrar ocorrência no bairro
        </Link>
      </aside>

      <div className="grid grid-cols-1 gap-6">
        <ContactFeedbackForm turnstileSiteKey={turnstileSiteKey} />
        <DirectEmailCard mailtoInfo={mailtoInfo} githubRepoUrl={githubRepoUrl} />
      </div>
    </div>
  );
}
