import { getPersistenceStore } from "@/infrastructure/db/store";
import { getPublicTurnstileSiteKey } from "@/lib/env";
import { IncidentForm } from "@/components/incidents/incident-form";

export const dynamic = "force-dynamic";

export default async function NewIncidentPage() {
  const catalog = await getPersistenceStore().getCatalog();
  const turnstileSiteKey = getPublicTurnstileSiteKey();

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold m-0">Registrar ocorrência comunitária</h1>
        <p className="mt-1 mb-0 text-[var(--text-muted)]">
          Relate um problema em via pública de Varginha sem criar conta. O registro leva menos de
          dois minutos e verifica duplicatas nas últimas 12 horas.
        </p>
      </div>

      <IncidentForm catalog={catalog} turnstileSiteKey={turnstileSiteKey} />
    </div>
  );
}
