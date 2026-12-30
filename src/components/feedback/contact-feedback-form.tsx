"use client";

import { useCallback, useId, useRef, useState } from "react";
import { TurnstileField } from "@/components/anti-abuse/turnstile-field";
import {
  FEEDBACK_CATEGORIES,
  FEEDBACK_MESSAGE_MAX_LENGTH,
  FEEDBACK_MESSAGE_MIN_LENGTH,
  FEEDBACK_RETURN_CONTACT_MAX_LENGTH,
} from "@/domain/feedback/validate-feedback";
import type { FeedbackCategory } from "@/infrastructure/db/schema/feedback";

interface ContactFeedbackFormProps {
  turnstileSiteKey: string;
}

export function ContactFeedbackForm({ turnstileSiteKey }: ContactFeedbackFormProps) {
  const categoryId = useId();
  const messageId = useId();
  const messageHintId = useId();
  const messageErrorId = useId();
  const returnContactId = useId();
  const returnContactHintId = useId();
  const returnContactErrorId = useId();

  const errorBannerRef = useRef<HTMLDivElement | null>(null);
  const successBannerRef = useRef<HTMLDivElement | null>(null);

  const [category, setCategory] = useState<FeedbackCategory>("IMPROVEMENT");
  const [message, setMessage] = useState("");
  const [returnContact, setReturnContact] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [resetSignal, setResetSignal] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const handleTokenChange = useCallback((token: string) => {
    setTurnstileToken(token);
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorDetail(null);
    setFieldErrors({});
    setSuccessNotice(null);

    const trimmedMessage = message.trim();
    if (trimmedMessage.length < FEEDBACK_MESSAGE_MIN_LENGTH) {
      const msg = `Escreva pelo menos ${FEEDBACK_MESSAGE_MIN_LENGTH} caracteres na mensagem.`;
      setFieldErrors({ message: [msg] });
      setErrorDetail(msg);
      requestAnimationFrame(() => errorBannerRef.current?.focus());
      return;
    }

    if (!turnstileToken) {
      setErrorDetail("Conclua a verificação anti-spam antes de enviar sua sugestão.");
      requestAnimationFrame(() => errorBannerRef.current?.focus());
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Turnstile-Token": turnstileToken,
        },
        body: JSON.stringify({
          category,
          message: trimmedMessage,
          returnContact: returnContact.trim() ? returnContact.trim() : null,
        }),
      });

      const payload = (await response.json()) as {
        detail?: string;
        errors?: Record<string, string[]>;
        notice?: string;
      };

      if (!response.ok) {
        setErrorDetail(
          payload.detail ?? "Não foi possível enviar sua sugestão no momento. Tente novamente."
        );
        if (payload.errors && typeof payload.errors === "object") {
          setFieldErrors(payload.errors);
        }
        setResetSignal((n) => n + 1);
        requestAnimationFrame(() => errorBannerRef.current?.focus());
        return;
      }

      setSuccessNotice(
        payload.notice ??
          "Sugestão registrada com sucesso para análise dos mantenedores. Ela não será exibida publicamente."
      );
      setMessage("");
      setReturnContact("");
      setResetSignal((n) => n + 1);
      requestAnimationFrame(() => successBannerRef.current?.focus());
    } catch {
      setErrorDetail(
        "Falha de conexão ao enviar sua sugestão. Verifique sua internet e tente novamente."
      );
      setResetSignal((n) => n + 1);
      requestAnimationFrame(() => errorBannerRef.current?.focus());
    } finally {
      setSubmitting(false);
    }
  }

  const messageDescribedBy = fieldErrors.message
    ? `${messageHintId} ${messageErrorId}`
    : messageHintId;
  const returnContactDescribedBy = fieldErrors.returnContact
    ? `${returnContactHintId} ${returnContactErrorId}`
    : returnContactHintId;

  return (
    <section
      aria-labelledby="contact-form-heading"
      className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 space-y-5"
    >
      <div className="space-y-1">
        <h2 id="contact-form-heading" className="text-xl font-bold m-0">
          1. Formulário direto na plataforma
        </h2>
        <p className="text-sm text-[var(--text-muted)] m-0">
          Envie sua sugestão sem precisar criar conta nem abrir aplicativo de e-mail. As mensagens
          ficam restritas aos mantenedores e nunca aparecem no painel público.
        </p>
      </div>

      <div className="bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[var(--warning-text)] rounded-lg p-3 text-sm">
        <strong>Aviso de privacidade (LGPD):</strong> não informe CPF, endereço residencial
        completo ou dados sensíveis na sugestão. Ao sugerir um novo serviço municipal, você pode
        citar normalmente o canal institucional do órgão.
      </div>

      {errorDetail ? (
        <div
          ref={errorBannerRef}
          tabIndex={-1}
          role="alert"
          className="bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] rounded-lg p-3 text-sm"
        >
          <p className="font-semibold m-0">Não foi possível concluir o envio</p>
          <p className="m-0 mt-1">{errorDetail}</p>
        </div>
      ) : null}

      {successNotice ? (
        <div
          ref={successBannerRef}
          tabIndex={-1}
          role="status"
          aria-live="polite"
          className="bg-[var(--success-bg)] border border-[var(--success-border)] text-[var(--success-text)] rounded-lg p-3 text-sm"
        >
          <p className="font-semibold m-0">Sugestão recebida</p>
          <p className="m-0 mt-1">{successNotice}</p>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <label htmlFor={categoryId} className="block text-sm font-semibold">
            Assunto / Categoria <span aria-hidden="true">*</span>
          </label>
          <select
            id={categoryId}
            name="category"
            value={category}
            onChange={(e) => setCategory(e.target.value as FeedbackCategory)}
            aria-invalid={fieldErrors.category ? "true" : "false"}
            required
          >
            {FEEDBACK_CATEGORIES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
          {fieldErrors.category ? (
            <p className="text-sm text-[var(--danger-text)] m-0">{fieldErrors.category[0]}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label htmlFor={messageId} className="block text-sm font-semibold">
            Mensagem <span aria-hidden="true">*</span>
          </label>
          <textarea
            id={messageId}
            name="message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            minLength={FEEDBACK_MESSAGE_MIN_LENGTH}
            maxLength={FEEDBACK_MESSAGE_MAX_LENGTH}
            rows={5}
            placeholder="Descreva sua sugestão de melhoria, novo bairro/serviço ou relato de erro na plataforma..."
            aria-invalid={fieldErrors.message ? "true" : "false"}
            aria-describedby={messageDescribedBy}
            required
          />
          <div
            id={messageHintId}
            className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]"
          >
            <span>Mínimo de {FEEDBACK_MESSAGE_MIN_LENGTH} caracteres. Não inclua CPF nem endereço residencial.</span>
            <span>
              {message.length} / {FEEDBACK_MESSAGE_MAX_LENGTH}
            </span>
          </div>
          {fieldErrors.message ? (
            <p id={messageErrorId} className="text-sm text-[var(--danger-text)] m-0">
              {fieldErrors.message[0]}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label htmlFor={returnContactId} className="block text-sm font-semibold">
            Contato opcional para retorno
          </label>
          <input
            id={returnContactId}
            name="returnContact"
            type="text"
            value={returnContact}
            onChange={(e) => setReturnContact(e.target.value)}
            maxLength={FEEDBACK_RETURN_CONTACT_MAX_LENGTH}
            placeholder="Opcional: e-mail, telefone/WhatsApp ou @perfil se quiser resposta"
            aria-invalid={fieldErrors.returnContact ? "true" : "false"}
            aria-describedby={returnContactDescribedBy}
          />
          <p id={returnContactHintId} className="text-xs text-[var(--text-muted)] m-0">
            Campo opcional. Caso preenchido, será armazenado de forma restrita apenas para eventual
            retorno dos mantenedores, nunca será divulgado publicamente e será removido
            automaticamente em até 180 dias (LGPD). Não informe CPF nem endereço residencial.
          </p>
          {fieldErrors.returnContact ? (
            <p id={returnContactErrorId} className="text-sm text-[var(--danger-text)] m-0">
              {fieldErrors.returnContact[0]}
            </p>
          ) : null}
        </div>

        <TurnstileField
          siteKey={turnstileSiteKey}
          onTokenChange={handleTokenChange}
          resetSignal={resetSignal}
        />

        <div className="pt-1">
          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto px-5 py-3 rounded-lg font-semibold bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] disabled:opacity-60 border-0"
          >
            {submitting ? "Enviando sugestão…" : "Enviar sugestão"}
          </button>
          <p className="text-xs text-[var(--text-muted)] m-0 mt-2">
            Limite anti-abuso: até 3 envios de sugestão por dia.
          </p>
        </div>
      </form>
    </section>
  );
}
