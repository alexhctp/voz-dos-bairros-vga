import { z } from "zod";
import {
  FEEDBACK_MESSAGE_MAX_LENGTH,
  FEEDBACK_MESSAGE_MIN_LENGTH,
  FEEDBACK_RETURN_CONTACT_MAX_LENGTH,
} from "@/domain/feedback/validate-feedback";

export const feedbackCategorySchema = z.enum(
  ["IMPROVEMENT", "NEW_NEIGHBORHOOD_OR_SERVICE", "BUG_REPORT", "OTHER"],
  {
    error: "Selecione uma categoria válida para a sugestão.",
  }
);

export const createFeedbackRequestSchema = z
  .object({
    category: feedbackCategorySchema,
    message: z
      .string({ error: "A mensagem da sugestão é obrigatória." })
      .trim()
      .min(
        FEEDBACK_MESSAGE_MIN_LENGTH,
        `Escreva pelo menos ${FEEDBACK_MESSAGE_MIN_LENGTH} caracteres na mensagem.`
      )
      .max(
        FEEDBACK_MESSAGE_MAX_LENGTH,
        `A mensagem deve ter no máximo ${FEEDBACK_MESSAGE_MAX_LENGTH} caracteres.`
      ),
    returnContact: z
      .string({ error: "O contato opcional para retorno deve ser texto." })
      .trim()
      .max(
        FEEDBACK_RETURN_CONTACT_MAX_LENGTH,
        `O contato opcional deve ter no máximo ${FEEDBACK_RETURN_CONTACT_MAX_LENGTH} caracteres.`
      )
      .optional()
      .nullable()
      .transform((value) => (value && value.length > 0 ? value : null)),
  })
  .strict();

export type CreateFeedbackRequest = z.infer<typeof createFeedbackRequestSchema>;
