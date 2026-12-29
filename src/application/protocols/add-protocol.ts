import { validateProtocolForProvider } from "@/domain/protocols/validate-protocol";
import {
  getPersistenceStore,
  type PersistenceStore,
  type ProtocolDTO,
} from "@/infrastructure/db/store";
import {
  ApiProblemError,
  badRequestProblem,
  notFoundProblem,
} from "@/lib/api/problem-details";

export interface AddProtocolUseCaseInput {
  incidentId: string;
  serviceContactId: string;
  protocolNumber: string;
  clientIp: string;
  now?: Date;
  instance?: string;
}

export async function addProtocolUseCase(
  input: AddProtocolUseCaseInput,
  store: PersistenceStore = getPersistenceStore()
): Promise<ProtocolDTO> {
  const [incident, contact] = await Promise.all([
    store.getIncidentById(input.incidentId),
    store.getServiceContactById(input.serviceContactId),
  ]);

  if (!incident) {
    throw new ApiProblemError(notFoundProblem("Ocorrência não encontrada.", input.instance));
  }

  if (!contact || !contact.active) {
    throw new ApiProblemError(
      notFoundProblem("Prestador/órgão informado não encontrado no catálogo ativo.", input.instance)
    );
  }

  const validation = validateProtocolForProvider({
    rawProtocol: input.protocolNumber,
    incidentCategoryId: incident.category.id,
    contact: {
      providerName: contact.providerName,
      categoryId: contact.categoryId,
      protocolRuleVersion: contact.protocolRuleVersion,
      protocolPattern: contact.protocolPattern,
    },
  });

  if (!validation.valid) {
    const fieldKey =
      validation.code === "provider_category_mismatch" ? "serviceContactId" : "protocolNumber";
    throw new ApiProblemError(
      badRequestProblem(validation.message, { [fieldKey]: [validation.message] }, input.instance)
    );
  }

  return store.addProtocolTx({
    incidentId: input.incidentId,
    serviceContactId: input.serviceContactId,
    protocolNumber: validation.protocolNumber,
    protocolNumberNormalized: validation.protocolNumberNormalized,
    validationRuleVersion: validation.validationRuleVersion,
    clientIp: input.clientIp,
    now: input.now,
    instance: input.instance,
  });
}
