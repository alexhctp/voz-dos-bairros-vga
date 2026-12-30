import {
  validateFeedbackMessage,
  validateOptionalReturnContact,
} from "@/domain/feedback/validate-feedback";
import type { FeedbackCategory } from "@/infrastructure/db/schema/feedback";
import {
  getPersistenceStore,
  type CreatedFeedbackDTO,
  type PersistenceStore,
} from "@/infrastructure/db/store";
import { throwPrivacyViolation } from "@/lib/api/validation";

export interface SubmitFeedbackInput {
  category: FeedbackCategory;
  message: string;
  returnContact: string | null;
  clientIp: string;
  now?: Date;
  instance?: string;
}

export interface SubmitFeedbackOutput extends CreatedFeedbackDTO {
  notice: string;
}

export async function submitFeedbackUseCase(
  input: SubmitFeedbackInput,
  store: PersistenceStore = getPersistenceStore()
): Promise<SubmitFeedbackOutput> {
  const messageCheck = validateFeedbackMessage(input.message);
  if (!messageCheck.valid) {
    throwPrivacyViolation(
      messageCheck.message,
      { message: [messageCheck.message] },
      input.instance
    );
  }

  const contactCheck = validateOptionalReturnContact(input.returnContact);
  if (!contactCheck.valid) {
    throwPrivacyViolation(
      contactCheck.message,
      { returnContact: [contactCheck.message] },
      input.instance
    );
  }

  const created = await store.createFeedbackTx({
    category: input.category,
    message: input.message.trim(),
    returnContact: input.returnContact ? input.returnContact.trim() : null,
    clientIp: input.clientIp,
    now: input.now,
    instance: input.instance,
  });

  return {
    ...created,
    notice:
      "Sugestão registrada com sucesso para análise dos mantenedores. Ela não será exibida publicamente.",
  };
}
