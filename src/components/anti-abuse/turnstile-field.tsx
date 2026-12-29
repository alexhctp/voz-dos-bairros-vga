"use client";

import { useEffect, useId, useRef, useState } from "react";

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          callback: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: () => void;
          theme?: "light" | "dark" | "auto";
        }
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

interface TurnstileFieldProps {
  siteKey: string;
  onTokenChange: (token: string) => void;
  resetSignal?: number;
}

export function TurnstileField({
  siteKey,
  onTokenChange,
  resetSignal = 0,
}: TurnstileFieldProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>(
    "Carregando verificação anti-spam…"
  );
  const labelId = useId();

  useEffect(() => {
    if (!siteKey) {
      setStatusMessage(
        "Verificação anti-spam não configurada neste ambiente (NEXT_PUBLIC_TURNSTILE_SITE_KEY ausente)."
      );
      return;
    }

    let cancelled = false;

    const mountWidget = () => {
      if (cancelled || !containerRef.current || !window.turnstile) return;
      if (widgetIdRef.current) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        theme: "light",
        callback: (token: string) => {
          onTokenChange(token);
          setStatusMessage("Verificação anti-spam concluída.");
        },
        "expired-callback": () => {
          onTokenChange("");
          setStatusMessage("Verificação expirada. Conclua novamente antes de enviar.");
        },
        "error-callback": () => {
          onTokenChange("");
          setStatusMessage("Não foi possível validar o desafio anti-spam. Tente recarregar.");
        },
      });
      setStatusMessage("Conclua a verificação anti-spam abaixo para continuar.");
    };

    if (window.turnstile) {
      mountWidget();
    } else {
      const existingScript = document.querySelector<HTMLScriptElement>(
        'script[src*="challenges.cloudflare.com/turnstile/v0/api.js"]'
      );
      if (existingScript) {
        existingScript.addEventListener("load", mountWidget, { once: true });
      } else {
        const script = document.createElement("script");
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.defer = true;
        script.addEventListener("load", mountWidget, { once: true });
        script.addEventListener(
          "error",
          () => {
            if (!cancelled) {
              setStatusMessage(
                "Não foi possível carregar o desafio Cloudflare Turnstile. Verifique sua conexão."
              );
            }
          },
          { once: true }
        );
        document.head.appendChild(script);
      }
    }

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [siteKey, onTokenChange]);

  useEffect(() => {
    if (resetSignal > 0 && widgetIdRef.current && window.turnstile) {
      window.turnstile.reset(widgetIdRef.current);
      onTokenChange("");
    }
  }, [resetSignal, onTokenChange]);

  return (
    <div className="space-y-2">
      <p id={labelId} className="text-sm font-medium m-0">
        Proteção anti-spam (Cloudflare Turnstile)
      </p>
      <div ref={containerRef} aria-labelledby={labelId} className="min-h-16" />
      <p role="status" aria-live="polite" className="text-xs text-[var(--text-muted)] m-0">
        {statusMessage}
      </p>
    </div>
  );
}
