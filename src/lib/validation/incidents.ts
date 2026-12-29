import { z } from "zod";

export const BASE_PROTOCOL_REGEX = /^[A-Z0-9-]{6,30}$/;

export const createIncidentRequestSchema = z
  .object({
    neighborhoodId: z.string().uuid("neighborhoodId deve ser um UUID válido."),
    categoryId: z.string().uuid("categoryId deve ser um UUID válido."),
    streetName: z
      .string()
      .trim()
      .min(2, "streetName deve ter pelo menos 2 caracteres.")
      .max(120, "streetName deve ter no máximo 120 caracteres."),
    description: z
      .string()
      .trim()
      .min(10, "description deve ter pelo menos 10 caracteres.")
      .max(1000, "description deve ter no máximo 1000 caracteres."),
  })
  .strict();

export type CreateIncidentRequestInput = z.infer<typeof createIncidentRequestSchema>;

export const addProtocolRequestSchema = z
  .object({
    serviceContactId: z.string().uuid("serviceContactId deve ser um UUID válido."),
    protocolNumber: z
      .string()
      .trim()
      .transform((v) => v.replace(/\s+/g, "").toUpperCase())
      .refine((v) => BASE_PROTOCOL_REGEX.test(v), {
        message:
          "protocolNumber deve conter entre 6 e 30 caracteres alfanuméricos maiúsculos ou hífen (^[A-Z0-9-]{6,30}$).",
      }),
  })
  .strict();

export type AddProtocolRequestInput = z.infer<typeof addProtocolRequestSchema>;

export const emailPressureRequestSchema = z
  .object({
    action: z.enum(["open_mailto", "copy_recipients", "copy_body"]),
    idempotencyKey: z.string().uuid("idempotencyKey deve ser um UUID válido.").optional(),
  })
  .strict();

export type EmailPressureRequestInput = z.infer<typeof emailPressureRequestSchema>;
