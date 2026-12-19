import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { ArchiveKind } from '@/entities/archive'
import { httpClient } from '@/shared/api/httpClient'

export interface ArchiveActionInput {
  kind: ArchiveKind
  id: string
}

async function post(action: 'restore' | 'erase', { kind, id }: ArchiveActionInput): Promise<void> {
  await httpClient<unknown>(`v1/archive/${kind}/${id}/${action}/`, { method: 'POST' })
}

/**
 * A restore brings money back into the statistics and an erase empties a card,
 * so everything cached for the clinic is stale, not only the archive lists.
 * ⛔ No optimistic update (§6.5): this moves money.
 */
function useArchiveAction(clinicId: string, action: 'restore' | 'erase') {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: ArchiveActionInput) => post(action, input),
    retry: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['clinics', clinicId] })
    },
  })
}

export const useRestoreArchived = (clinicId: string) => useArchiveAction(clinicId, 'restore')
export const useEraseArchived = (clinicId: string) => useArchiveAction(clinicId, 'erase')
