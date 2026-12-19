import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Patient } from '@/entities/patient'
import { ApiError } from '@/shared/api/errors'
import { Alert, Button, Dialog, Field, Textarea } from '@/shared/ui'
import { useArchivePatient } from '../model/useArchivePatient'

export interface ArchivePatientDialogProps {
  clinicId: string
  patient: Pick<Patient, 'id' | 'fullName'>
  open: boolean
  onOpenChange: (open: boolean) => void
  onArchived: () => void
}

/**
 * The patient "Delete" button. It archives: the owner can restore the patient
 * (and their money) or erase the personal data later, so no countdown and no
 * red button — nothing is destroyed here.
 */
export function ArchivePatientDialog({
  clinicId,
  patient,
  open,
  onOpenChange,
  onArchived,
}: ArchivePatientDialogProps) {
  const { t } = useTranslation(['patients', 'common'])
  const { mutate, isPending, error, reset } = useArchivePatient(clinicId)
  const [reason, setReason] = useState('')

  const errorMessage =
    error === null
      ? null
      : !(error instanceof ApiError) || error.kind === 'network'
        ? t('common:error.network')
        : error.kind === 'forbidden'
          ? t('patients:archive.forbidden')
          : t('patients:archive.failed')

  return (
    <Dialog
      description={t('patients:archive.description', { name: patient.fullName })}
      footer={
        <>
          <Button
            disabled={isPending}
            onClick={() => {
              reset()
              setReason('')
              onOpenChange(false)
            }}
            variant="secondary"
          >
            {t('common:action.cancel')}
          </Button>
          <Button
            isLoading={isPending}
            onClick={() =>
              mutate({ patientId: patient.id, reason: reason.trim() }, { onSuccess: onArchived })
            }
            variant="primary"
          >
            {t('patients:archive.confirm')}
          </Button>
        </>
      }
      onOpenChange={onOpenChange}
      open={open}
      title={t('patients:archive.title')}
    >
      <div className="flex flex-col gap-3">
        <Field label={t('patients:archive.reason')}>
          <Textarea onChange={(event) => setReason(event.target.value)} value={reason} />
        </Field>
        {errorMessage === null ? null : <Alert title={errorMessage} tone="danger" />}
      </div>
    </Dialog>
  )
}
