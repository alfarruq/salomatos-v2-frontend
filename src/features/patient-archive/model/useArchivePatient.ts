import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { PatientId } from '@/entities/patient'
import { httpClient } from '@/shared/api/httpClient'

export interface ArchivePatientInput {
  patientId: PatientId
  /** Optional: the front desk should not have to invent one. */
  reason?: string
}

/**
 * "Delete" archives: the patient, their procedures, payments and future
 * bookings go to the owner's archive. Patients are never hard-deleted.
 */
async function archivePatient({ patientId, reason }: ArchivePatientInput): Promise<void> {
  await httpClient<unknown>(`v1/patients/${patientId}/archive/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason: reason ?? '' }),
  })
}

/** ⛔ No optimistic update (§6.5): a refused archive should not vanish the card first. */
export function useArchivePatient(clinicId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: archivePatient,
    retry: false,
    onSuccess: () => {
      // The patient's money and bookings leave every list and report, not only the patient list.
      void queryClient.invalidateQueries({ queryKey: ['clinics', clinicId] })
    },
  })
}
