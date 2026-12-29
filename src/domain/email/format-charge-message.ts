export interface FormatChargeMessageInput {
  incidentId: string;
  categoryName: string;
  neighborhoodName: string;
  streetName: string;
  description: string;
  createdAt: Date;
  now?: Date;
  affectedCount: number;
  protocolNumbers?: readonly string[];
  appUrl: string;
}

export interface FormattedChargeMessage {
  subject: string;
  body: string;
}

function formatDurationPtBr(createdAt: Date, now: Date): string {
  const diffMs = Math.max(0, now.getTime() - createdAt.getTime());
  const totalMinutes = Math.floor(diffMs / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    return `${days} dia(s) e ${remHours} hora(s) (${hours} horas no total)`;
  }
  if (hours >= 1) {
    return `${hours} hora(s) e ${minutes} minuto(s)`;
  }
  return `${Math.max(1, totalMinutes)} minuto(s)`;
}

function formatDatePtBr(date: Date): string {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(date);
}

export function formatChargeMessage(input: FormatChargeMessageInput): FormattedChargeMessage {
  const now = input.now ?? new Date();
  const incidentUrl = `${input.appUrl.replace(/\/$/, "")}/ocorrencia/${input.incidentId}`;
  const durationLabel = formatDurationPtBr(input.createdAt, now);
  const protocols = (input.protocolNumbers ?? []).filter((p) => p.trim().length > 0);

  const subject = `Solicitação de providência — ${input.categoryName} (${input.streetName}, ${input.neighborhoodName} — Varginha/MG)`;

  const lines = [
    "Prezados responsáveis,",
    "",
    `Solicitamos atenção e providências para uma ocorrência comunitária de ${input.categoryName} registrada por moradores de Varginha (MG):`,
    "",
    `- Bairro: ${input.neighborhoodName}`,
    `- Via pública (sem número residencial): ${input.streetName}`,
    `- Data/hora do primeiro registro: ${formatDatePtBr(input.createdAt)} (${input.createdAt.toISOString()})`,
    `- Tempo decorrido: ${durationLabel}`,
    `- Moradores afetados registrados: ${input.affectedCount}`,
  ];

  if (protocols.length > 0) {
    lines.push(`- Protocolos oficiais vinculados: ${protocols.join(", ")}`);
  }

  lines.push(
    `- Resumo público: ${input.description}`,
    `- Acompanhamento público da ocorrência: ${incidentUrl}`,
    "",
    "Solicitamos retorno com previsão de atendimento ou solução para a via afetada.",
    "",
    "Atenciosamente,",
    "Morador(a) da região afetada",
    "",
    "---",
    "Aviso: texto preparado pela plataforma Voz dos Bairros VGA, iniciativa cidadã independente sem vínculo oficial com órgãos públicos ou concessionárias. O envio desta mensagem é decidido e realizado diretamente pelo morador em seu próprio aplicativo de e-mail."
  );

  return {
    subject,
    body: lines.join("\n"),
  };
}
