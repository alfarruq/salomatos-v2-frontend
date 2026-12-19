import * as v from 'valibot'
import { pageSchema } from '@/shared/api/pagination'
import type { ArchivedPatient, ArchivedProcedure } from './types'

const optionalText = v.pipe(
  v.optional(v.nullable(v.string()), null),
  v.transform((value) => (value === null || value === '' ? null : value)),
)

/** DRF sends `DecimalField` as a string; so'm fit a double exactly. */
const money = v.pipe(
  v.union([v.string(), v.number()]),
  v.transform((value) => Number(value)),
  v.check((value: number) => Number.isFinite(value)),
)

/** `ArchivedPatientSerializer`, validated at runtime (ADR-006). */
export const archivedPatientSchema = v.object({
  id: v.pipe(v.string(), v.uuid()),
  clinic_name: optionalText,
  full_name: v.string(),
  phone_number: optionalText,
  archived_at: v.pipe(v.string(), v.isoTimestamp()),
  archived_by_name: optionalText,
  archive_reason: optionalText,
  days_left: v.number(),
  purged_at: v.optional(v.nullable(v.string()), null),
  procedures_count: v.optional(v.number(), 0),
  paid_total: v.optional(money, 0),
})

/** `ArchivedProcedureSerializer`. */
export const archivedProcedureSchema = v.object({
  id: v.pipe(v.string(), v.uuid()),
  patient: v.string(),
  patient_name: v.string(),
  service_name: v.string(),
  doctor_name: v.string(),
  tooth: v.optional(v.nullable(v.number()), null),
  performed_at: v.pipe(v.string(), v.isoTimestamp()),
  total: money,
  paid_total: v.optional(money, 0),
  archived_at: v.pipe(v.string(), v.isoTimestamp()),
  archived_by_name: optionalText,
  archive_reason: optionalText,
  days_left: v.number(),
  purged_at: v.optional(v.nullable(v.string()), null),
})

export const archivedPatientPageSchema = pageSchema(archivedPatientSchema)
export const archivedProcedurePageSchema = pageSchema(archivedProcedureSchema)

export function toArchivedPatient(
  response: v.InferOutput<typeof archivedPatientSchema>,
): ArchivedPatient {
  return {
    id: response.id,
    clinicName: response.clinic_name,
    fullName: response.full_name,
    phoneNumber: response.phone_number,
    archivedAt: response.archived_at,
    archivedByName: response.archived_by_name,
    archiveReason: response.archive_reason,
    daysLeft: response.days_left,
    isErased: response.purged_at !== null,
    proceduresCount: response.procedures_count,
    paidTotal: response.paid_total,
  }
}

export function toArchivedProcedure(
  response: v.InferOutput<typeof archivedProcedureSchema>,
): ArchivedProcedure {
  return {
    id: response.id,
    patientId: response.patient,
    patientName: response.patient_name,
    serviceName: response.service_name,
    doctorName: response.doctor_name,
    toothNumber: response.tooth,
    performedAt: response.performed_at,
    total: response.total,
    paidTotal: response.paid_total,
    archivedAt: response.archived_at,
    archivedByName: response.archived_by_name,
    archiveReason: response.archive_reason,
    daysLeft: response.days_left,
    isErased: response.purged_at !== null,
  }
}
