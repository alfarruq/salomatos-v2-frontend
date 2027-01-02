import { useMutation, useQueryClient } from '@tanstack/react-query'
import { balanceKeys, paymentKeys } from '@/entities/payment'
import { httpClient } from '@/shared/api/httpClient'

/** Only the fields that changed; the server keeps the old values with the reason. */
export interface PaymentPatch {
  amount?: string
  method?: string
  paid_at?: string
  notes?: string
  reason: string
}

export interface UpdatePaymentInput {
  paymentId: string
  patch: PaymentPatch
}

async function updatePayment({ paymentId, patch }: UpdatePaymentInput): Promise<void> {
  await httpClient<unknown>(`v1/payments/${paymentId}/`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  })
}

/** ⛔ No optimistic update (§6.5): this changes what the patient owes. */
export function useUpdatePayment(clinicId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: updatePayment,
    retry: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: paymentKeys.scope(clinicId) })
      void queryClient.invalidateQueries({ queryKey: balanceKeys.scope(clinicId) })
    },
  })
}
