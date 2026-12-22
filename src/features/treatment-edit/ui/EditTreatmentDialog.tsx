import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { doctorQueries } from '@/entities/doctor'
import { useActsOnlyAs, useCan } from '@/entities/session'
import type { Treatment } from '@/entities/treatment'
import { servicesForSpecialty, treatmentTypeQueries } from '@/entities/treatment-type'
import { ApiError } from '@/shared/api/errors'
import { clinicInstantOf, clinicTimeOf } from '@/shared/lib/datetime'
import {
  Alert,
  Button,
  DatePicker,
  Dialog,
  digitsOf,
  Field,
  MoneyInput,
  Select,
  Textarea,
  toast,
} from '@/shared/ui'
import { type TreatmentPatch, useUpdateTreatment } from '../model/useUpdateTreatment'

export interface EditTreatmentDialogProps {
  clinicId: string
  treatment: Treatment
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** FDI numbering: quadrants 1-4, teeth 1-8. */
const TEETH = [1, 2, 3, 4].flatMap((quadrant) =>
  [1, 2, 3, 4, 5, 6, 7, 8].map((index) => quadrant * 10 + index),
)
const NO_TOOTH = 'none'

/** Edits a recorded procedure. A new price needs a reason; payments are never touched. */
export function EditTreatmentDialog({
  clinicId,
  treatment,
  open,
  onOpenChange,
}: EditTreatmentDialogProps) {
  const { t, i18n } = useTranslation(['treatments', 'common', 'expenses'])
  const { mutate, isPending, error, reset } = useUpdateTreatment(clinicId)
  const canSeeMoney = useCan('money:view')
  // A doctor edits their own lines only and cannot hand one to a colleague.
  const onlyMe = useActsOnlyAs('patient:view_all')

  const [tooth, setTooth] = useState(
    treatment.toothNumber === null ? NO_TOOTH : String(treatment.toothNumber),
  )
  const [serviceId, setServiceId] = useState(treatment.serviceId)
  const [doctorId, setDoctorId] = useState(treatment.doctorId ?? '')
  const [price, setPrice] = useState(String(treatment.unitPrice))
  const [date, setDate] = useState(treatment.startDate)
  const [status, setStatus] = useState<'in_progress' | 'completed'>(
    treatment.status === 'inProgress' ? 'in_progress' : 'completed',
  )
  const [notes, setNotes] = useState(treatment.notes ?? '')
  const [reason, setReason] = useState('')

  const doctorsQuery = useQuery(doctorQueries.list(clinicId))
  const servicesQuery = useQuery(treatmentTypeQueries.list(clinicId))
  const doctors = doctorsQuery.data ?? []
  const specialty = doctors.find((doctor) => doctor.id === doctorId)?.doctorTypeId ?? null
  const serviceOptions = servicesForSpecialty(servicesQuery.data ?? [], specialty)
    .filter((service) => service.id !== treatment.serviceId)
    .map((service) => ({ value: service.id, label: service.name }))
  // The current service stays selectable even if the doctor's specialty no longer lists it.
  serviceOptions.unshift({
    value: treatment.serviceId,
    label: treatment.treatmentTypeName ?? '—',
  })

  const priceChanged = canSeeMoney && Number(digitsOf(price) || '0') !== treatment.unitPrice
  const reasonMissing = priceChanged && reason.trim().length < 3

  const errorMessage =
    error === null
      ? null
      : error instanceof ApiError && error.kind === 'network'
        ? t('common:error.network')
        : error instanceof ApiError && error.kind === 'forbidden'
          ? t('treatments:edit.forbidden')
          : error instanceof ApiError && error.fieldErrors.service !== undefined
            ? t('treatments:edit.planLocked')
            : t('treatments:edit.failed')

  function close() {
    reset()
    onOpenChange(false)
  }

  function save() {
    const patch: TreatmentPatch = {}
    const currentTooth = treatment.toothNumber === null ? NO_TOOTH : String(treatment.toothNumber)
    if (tooth !== currentTooth) patch.tooth = tooth === NO_TOOTH ? null : Number(tooth)
    if (serviceId !== treatment.serviceId) patch.service = serviceId
    if (doctorId !== '' && doctorId !== treatment.doctorId) patch.doctor = doctorId
    if (priceChanged) {
      patch.unit_price = digitsOf(price) || '0'
      patch.reason = reason.trim()
    }
    if (date !== treatment.startDate) {
      // Only the day changes; the visit's time of day stays.
      patch.performed_at = clinicInstantOf(date, clinicTimeOf(treatment.performedAt))
    }
    if (status !== (treatment.status === 'inProgress' ? 'in_progress' : 'completed')) {
      patch.status = status
    }
    if (notes.trim() !== (treatment.notes ?? '')) patch.notes = notes.trim()
    if (Object.keys(patch).length === 0) {
      close()
      return
    }
    mutate(
      { treatmentId: treatment.id, patch },
      {
        onSuccess: () => {
          toast.success(t('treatments:edit.done'))
          close()
        },
      },
    )
  }

  return (
    <Dialog
      description={t('treatments:edit.description')}
      footer={
        <>
          <Button disabled={isPending} onClick={close} variant="secondary">
            {t('common:action.cancel')}
          </Button>
          <Button isLoading={isPending} disabled={reasonMissing} onClick={save} variant="primary">
            {t('common:action.save')}
          </Button>
        </>
      }
      onOpenChange={onOpenChange}
      open={open}
      title={t('treatments:edit.title')}
    >
      <div className="flex flex-col gap-3">
        <Field label={t('treatments:edit.tooth')}>
          <Select
            onValueChange={setTooth}
            options={[
              { value: NO_TOOTH, label: t('treatments:edit.noTooth') },
              ...TEETH.map((number) => ({ value: String(number), label: String(number) })),
            ]}
            value={tooth}
          />
        </Field>
        <Field label={t('treatments:edit.service')}>
          <Select onValueChange={setServiceId} options={serviceOptions} value={serviceId} />
        </Field>
        <Field label={t('treatments:edit.doctor')}>
          <Select
            onValueChange={setDoctorId}
            options={doctors
              .filter((doctor) => onlyMe === null || doctor.id === onlyMe)
              .map((doctor) => ({ value: doctor.id, label: doctor.fullName }))}
            value={doctorId}
          />
        </Field>
        {canSeeMoney ? (
          <Field label={t('treatments:edit.price')}>
            <MoneyInput onChange={setPrice} value={price} />
          </Field>
        ) : null}
        {priceChanged ? (
          <Field description={t('treatments:edit.reasonHint')} label={t('treatments:edit.reason')}>
            <Textarea onChange={(event) => setReason(event.target.value)} value={reason} />
          </Field>
        ) : null}
        <Field label={t('treatments:edit.date')}>
          <DatePicker
            locale={i18n.language}
            nextMonthLabel={t('expenses:form.nextMonth')}
            onChange={setDate}
            placeholder={t('expenses:form.datePlaceholder')}
            previousMonthLabel={t('expenses:form.previousMonth')}
            value={date}
          />
        </Field>
        <Field label={t('treatments:edit.status')}>
          <Select
            onValueChange={(value) =>
              setStatus(value === 'in_progress' ? 'in_progress' : 'completed')
            }
            options={[
              { value: 'completed', label: t('treatments:edit.statusDone') },
              { value: 'in_progress', label: t('treatments:edit.statusInProgress') },
            ]}
            value={status}
          />
        </Field>
        <Field label={t('treatments:edit.notes')}>
          <Textarea onChange={(event) => setNotes(event.target.value)} value={notes} />
        </Field>
        {errorMessage === null ? null : <Alert title={errorMessage} tone="danger" />}
      </div>
    </Dialog>
  )
}
