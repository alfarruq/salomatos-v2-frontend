import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PAYMENT_METHODS, type Payment, type PaymentMethod } from '@/entities/payment'
import { ApiError } from '@/shared/api/errors'
import { clinicDayOf, clinicInstantOf, clinicTimeOf } from '@/shared/lib/datetime'
import {
  Alert,
  Button,
  DatePicker,
  Dialog,
  digitsOf,
  Field,
  MoneyInput,
  RadioGroup,
  Textarea,
  toast,
} from '@/shared/ui'
import { type PaymentPatch, useUpdatePayment } from '../model/useUpdatePayment'

export interface EditPaymentDialogProps {
  clinicId: string
  payment: Payment
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Corrects a received payment. Every change needs a reason; the server keeps the old values. */
export function EditPaymentDialog({
  clinicId,
  payment,
  open,
  onOpenChange,
}: EditPaymentDialogProps) {
  const { t, i18n } = useTranslation(['finance', 'common', 'expenses'])
  const { mutate, isPending, error, reset } = useUpdatePayment(clinicId)

  const [amount, setAmount] = useState(String(payment.amount))
  const [method, setMethod] = useState<PaymentMethod>(payment.method)
  const [date, setDate] = useState(clinicDayOf(payment.paidAt))
  const [notes, setNotes] = useState(payment.notes ?? '')
  const [reason, setReason] = useState('')

  const amountError = error instanceof ApiError ? (error.fieldErrors.amount?.[0] ?? null) : null
  const errorMessage =
    error === null || amountError !== null
      ? null
      : error instanceof ApiError && error.kind === 'network'
        ? t('common:error.network')
        : error instanceof ApiError && error.kind === 'forbidden'
          ? t('finance:edit.forbidden')
          : t('finance:edit.failed')

  const newAmount = digitsOf(amount) || '0'

  function close() {
    reset()
    onOpenChange(false)
  }

  function save() {
    const patch: Partial<PaymentPatch> = {}
    if (Number(newAmount) !== payment.amount) patch.amount = newAmount
    if (method !== payment.method) patch.method = method
    if (date !== clinicDayOf(payment.paidAt)) {
      // Only the day changes; the time of day stays.
      patch.paid_at = clinicInstantOf(date, clinicTimeOf(payment.paidAt))
    }
    if (notes.trim() !== (payment.notes ?? '')) patch.notes = notes.trim()
    if (Object.keys(patch).length === 0) {
      close()
      return
    }
    mutate(
      { paymentId: payment.id, patch: { ...patch, reason: reason.trim() } },
      {
        onSuccess: () => {
          toast.success(t('finance:edit.done'))
          close()
        },
      },
    )
  }

  return (
    <Dialog
      description={t('finance:edit.description')}
      footer={
        <>
          <Button disabled={isPending} onClick={close} variant="secondary">
            {t('common:action.cancel')}
          </Button>
          <Button
            disabled={Number(newAmount) <= 0 || reason.trim().length < 3}
            isLoading={isPending}
            onClick={save}
            variant="primary"
          >
            {t('finance:edit.save')}
          </Button>
        </>
      }
      onOpenChange={onOpenChange}
      open={open}
      title={t('finance:edit.title')}
    >
      <div className="flex flex-col gap-4">
        {errorMessage === null ? null : <Alert title={errorMessage} tone="danger" />}
        <Field
          isRequired
          label={t('finance:edit.amount')}
          {...(amountError === null ? {} : { error: amountError })}
        >
          <MoneyInput onChange={setAmount} value={amount} />
        </Field>
        <Field label={t('finance:edit.method')}>
          <RadioGroup
            onValueChange={(value) => {
              const picked = PAYMENT_METHODS.find((option) => option === value)
              if (picked !== undefined) setMethod(picked)
            }}
            options={PAYMENT_METHODS.map((value) => ({
              value,
              label: t(`finance:methods.${value}`),
            }))}
            value={method}
          />
        </Field>
        <Field label={t('finance:edit.date')}>
          <DatePicker
            locale={i18n.language}
            nextMonthLabel={t('expenses:form.nextMonth')}
            onChange={setDate}
            placeholder={t('expenses:form.datePlaceholder')}
            previousMonthLabel={t('expenses:form.previousMonth')}
            value={date}
          />
        </Field>
        <Field label={t('finance:edit.notes')}>
          <Textarea onChange={(event) => setNotes(event.target.value)} rows={2} value={notes} />
        </Field>
        <Field
          isRequired
          description={t('finance:edit.reasonHint')}
          label={t('finance:edit.reason')}
        >
          <Textarea onChange={(event) => setReason(event.target.value)} rows={2} value={reason} />
        </Field>
      </div>
    </Dialog>
  )
}
