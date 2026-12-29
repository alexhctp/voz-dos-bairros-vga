import { z } from "zod";

export const incidentStatusSchema = z.enum(["OPEN", "IN_COLLECTION", "RESOLVED"]);

export const uuidParamSchema = z.string().uuid("Identificador UUID inválido.");

export const dashboardQuerySchema = z.object({
  neighborhoodId: z.string().uuid("neighborhoodId deve ser um UUID válido.").optional(),
  categoryId: z.string().uuid("categoryId deve ser um UUID válido.").optional(),
  status: incidentStatusSchema.optional(),
  streetName: z
    .string()
    .min(2, "streetName deve ter pelo menos 2 caracteres.")
    .max(120, "streetName deve ter no máximo 120 caracteres.")
    .optional(),
});

export const listIncidentsQuerySchema = z.object({
  neighborhoodId: z.string().uuid("neighborhoodId deve ser um UUID válido.").optional(),
  categoryId: z.string().uuid("categoryId deve ser um UUID válido.").optional(),
  status: incidentStatusSchema.optional(),
});

export const incidentMatchesQuerySchema = z.object({
  neighborhoodId: z.string().uuid("neighborhoodId obrigatório e deve ser UUID válido."),
  categoryId: z.string().uuid("categoryId obrigatório e deve ser UUID válido."),
  streetName: z
    .string()
    .min(2, "streetName deve ter pelo menos 2 caracteres.")
    .max(120, "streetName deve ter no máximo 120 caracteres."),
});

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

function isValidIsoCalendarDate(value: string): boolean {
  if (!isoDateRegex.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().startsWith(value);
}

export const reportQuerySchema = z
  .object({
    neighborhoodId: z.string().uuid("neighborhoodId deve ser um UUID válido.").optional(),
    from: z
      .string()
      .refine(isValidIsoCalendarDate, "from deve ser uma data válida no formato YYYY-MM-DD.")
      .optional(),
    to: z
      .string()
      .refine(isValidIsoCalendarDate, "to deve ser uma data válida no formato YYYY-MM-DD.")
      .optional(),
  })
  .refine(
    (data) => {
      if (data.from && data.to) {
        return data.from <= data.to;
      }
      return true;
    },
    {
      message: "A data inicial (from) não pode ser posterior à data final (to).",
      path: ["from"],
    }
  );
