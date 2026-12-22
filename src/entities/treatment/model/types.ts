import type { CalendarDate } from '@/shared/lib/calendarDate'

/**
 * A standing procedure is finished (`done`) or spans more visits and is still
 * `inProgress`; either way it is charged. Money is append-only on the server:
 * a mistake is voided with a reason, never edited or deleted.
 */
export type TreatmentStatus = 'done' | 'inProgress' | 'voided'

/** A tooth surface, FDI convention: mesial, occlusal, distal, buccal, lingual, incisal. */
export type ToothSurface = 'M' | 'O' | 'D' | 'B' | 'L' | 'I'

/** Filters of the clinic-wide journal. Ids only: a patient's name never goes in a URL (§3). */
export interface TreatmentListFilters {
  page: number
  patientId: string | null
  doctorId: string | null
  /** A service id. */
  treatmentTypeId: string | null
  status: TreatmentStatus | null
  /** Clinic-calendar days, both inclusive. */
  dateFrom: CalendarDate | null
  dateTo: CalendarDate | null
  /** Only lines of patients who owe; the server ignores it without `patient:debt`. */
  hasDebt: boolean
}

export const defaultTreatmentListFilters: TreatmentListFilters = {
  page: 1,
  patientId: null,
  doctorId: null,
  treatmentTypeId: null,
  status: null,
  dateFrom: null,
  dateTo: null,
  hasDebt: false,
}

/** One performed procedure (`ProcedureSerializer`) — the slice keeps its old name. */
export interface Treatment {
  id: string
  patientId: string
  patientName: string | null
  doctorId: string | null
  doctorName: string | null
  serviceId: string
  treatmentTypeName: string | null
  /** FDI tooth number. */
  toothNumber: number | null
  surfaces: readonly ToothSurface[]
  quantity: number
  /** So'm, copied from the price list when the procedure was recorded. */
  unitPrice: number
  /** `quantity × unitPrice`, as the server computed it. */
  totalTreatmentCost: number
  /** What the line's patient owes in total; null when the caller may not see debt. */
  patientDebt: number | null
  /** This line's own unpaid part (payments go to the oldest line first); null without `patient:debt`. */
  lineDebt: number | null
  /** UTC ISO-8601 instant. */
  performedAt: string
  /** `performedAt` on the clinic's calendar. */
  startDate: CalendarDate
  notes: string | null
  status: TreatmentStatus
  /** UTC ISO-8601 instant; null while the work is in progress. */
  completedAt: string | null
  voidReason: string | null
}
