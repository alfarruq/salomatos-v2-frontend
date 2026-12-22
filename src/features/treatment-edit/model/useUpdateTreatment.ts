import { useMutation, useQueryClient } from '@tanstack/react-query'
import { treatmentKeys } from '@/entities/treatment'
import { httpClient } from '@/shared/api/httpClient'

/** Only the fields that changed; the server keeps every price change with its reason. */
export interface TreatmentPatch {
  notes?: string
  tooth?: number | null
  service?: string
  doctor?: string
  unit_price?: string
  performed_at?: string
  status?: 'in_progress' | 'completed'
  reason?: string
}

export interface UpdateTreatmentInput {
  treatmentId: string
  patch: TreatmentPatch
}

async function updateTreatment({ treatmentId, patch }: UpdateTreatmentInput): Promise<void> {
  await httpClient<unknown>(`v1/procedures/${treatmentId}/`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  })
}

/** ⛔ No optimistic update (§6.5): a new price changes what the patient owes. */
export function useUpdateTreatment(clinicId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: updateTreatment,
    retry: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: treatmentKeys.scope(clinicId) })
      // The patient's balance and every report are derived from procedures on the server.
      void queryClient.invalidateQueries({ queryKey: ['clinics', clinicId, 'balances'] })
      void queryClient.invalidateQueries({ queryKey: ['clinics', clinicId, 'payments'] })
    },
  })
}
