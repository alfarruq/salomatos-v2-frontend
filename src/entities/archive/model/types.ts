/**
 * A patient staff deleted. The row is the owner's to restore or erase; once
 * `isErased`, the name and phone are already gone and it only keeps the money
 * and audit rows pointing at it.
 */
export interface ArchivedPatient {
  id: string
  clinicName: string | null
  fullName: string
  phoneNumber: string | null
  archivedAt: string
  archivedByName: string | null
  archiveReason: string | null
  daysLeft: number
  isErased: boolean
  /** Lines that went to the archive together with the patient. */
  proceduresCount: number
  /** Money that left the statistics with the patient. */
  paidTotal: number
}

/** A procedure deleted on its own (one that went with its patient is listed under the patient). */
export interface ArchivedProcedure {
  id: string
  patientId: string
  patientName: string
  serviceName: string
  doctorName: string
  toothNumber: number | null
  performedAt: string
  total: number
  paidTotal: number
  archivedAt: string
  archivedByName: string | null
  archiveReason: string | null
  daysLeft: number
  isErased: boolean
}

export type ArchiveKind = 'patients' | 'procedures'

export interface ArchiveFilters {
  page: number
}
