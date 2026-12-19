import { useTranslation } from 'react-i18next'
import type { ArchiveKind } from '@/entities/archive'
import { ApiError } from '@/shared/api/errors'
import { Alert, Button, Dialog } from '@/shared/ui'
import { useEraseArchived } from '../model/useArchiveActions'

export interface EraseArchivedDialogProps {
  clinicId: string
  kind: ArchiveKind
  id: string
  /** Shown in the question so the owner sees whom they are about to erase. */
  label: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * Wipes the personal data of an archived item for good. Destructive and not
 * undoable, hence the red button (§13) — the empty row itself stays, because
 * patients are never deleted and the money rows still point at it.
 */
export function EraseArchivedDialog({
  clinicId,
  kind,
  id,
  label,
  open,
  onOpenChange,
}: EraseArchivedDialogProps) {
  const { t } = useTranslation(['admin', 'common'])
  const { mutate, isPending, error, reset } = useEraseArchived(clinicId)

  const errorMessage =
    error === null
      ? null
      : error instanceof ApiError && error.kind === 'network'
        ? t('common:error.network')
        : error instanceof ApiError && error.kind === 'forbidden'
          ? t('admin:archive.erase.forbidden')
          : t('admin:archive.erase.failed')

  const close = () => {
    reset()
    onOpenChange(false)
  }

  return (
    <Dialog
      description={t(
        kind === 'patients'
          ? 'admin:archive.erase.patientBody'
          : 'admin:archive.erase.procedureBody',
        { name: label },
      )}
      footer={
        <>
          <Button disabled={isPending} onClick={close} variant="secondary">
            {t('common:action.cancel')}
          </Button>
          <Button
            isLoading={isPending}
            onClick={() => mutate({ kind, id }, { onSuccess: close })}
            variant="danger"
          >
            {t('admin:archive.erase.confirm')}
          </Button>
        </>
      }
      onOpenChange={onOpenChange}
      open={open}
      title={t('admin:archive.erase.title')}
    >
      {errorMessage === null ? null : <Alert title={errorMessage} tone="danger" />}
    </Dialog>
  )
}
