import { useMutation, useQueryClient } from '@tanstack/react-query'
import { treatmentKeys } from '@/entities/treatment'
import { httpClient } from '@/shared/api/httpClient'

export interface VoidTreatmentInput {
  treatmentId: string
  /** Optional: the front desk should not have to invent one. */
  reason?: string
}

/**
 * "Delete" archives the procedure: it and the money taken with it leave every
 * list and total, and the owner can restore or erase it (never a hard delete).
 */
async function voidTreatment({ treatmentId, reason }: VoidTreatmentInput): Promise<void> {
  await httpClient<unknown>(`v1/procedures/${treatmentId}/archive/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason: reason ?? '' }),
  })
}

/** ⛔ No optimistic update (§6.5): this changes what the patient owes. */
export function useVoidTreatment(clinicId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: voidTreatment,
    retry: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: treatmentKeys.scope(clinicId) })
      // The patient's balance and every report are derived from procedures on the server.
      void queryClient.invalidateQueries({ queryKey: ['clinics', clinicId, 'balances'] })
      void queryClient.invalidateQueries({ queryKey: ['clinics', clinicId, 'payments'] })
    },
  })
}
