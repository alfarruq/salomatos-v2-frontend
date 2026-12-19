import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import * as v from 'valibot'
import { httpClient } from '@/shared/api/httpClient'
import type { Page } from '@/shared/api/pagination'
import { cachePolicy } from '@/shared/config/cache'
import {
  archivedPatientPageSchema,
  archivedProcedurePageSchema,
  toArchivedPatient,
  toArchivedProcedure,
} from '../model/schema'
import type { ArchivedPatient, ArchivedProcedure, ArchiveFilters } from '../model/types'

/** §6.2 — the tenant scope is inside every key. */
export const archiveKeys = {
  scope: (clinicId: string) => ['clinics', clinicId, 'archive'] as const,
  patients: (clinicId: string, filters: ArchiveFilters) =>
    [...archiveKeys.scope(clinicId), 'patients', filters] as const,
  procedures: (clinicId: string, filters: ArchiveFilters) =>
    [...archiveKeys.scope(clinicId), 'procedures', filters] as const,
}

function pageQuery(filters: ArchiveFilters): string {
  return filters.page > 1 ? `?page=${filters.page}` : ''
}

function withSignal(signal: AbortSignal | undefined) {
  return signal === undefined ? {} : { signal }
}

export async function fetchArchivedPatients(
  filters: ArchiveFilters,
  signal?: AbortSignal,
): Promise<Page<ArchivedPatient>> {
  const raw: unknown = await httpClient(
    `v1/archive/patients/${pageQuery(filters)}`,
    withSignal(signal),
  )
  const page = v.parse(archivedPatientPageSchema, raw)
  return { ...page, results: page.results.map(toArchivedPatient) }
}

export async function fetchArchivedProcedures(
  filters: ArchiveFilters,
  signal?: AbortSignal,
): Promise<Page<ArchivedProcedure>> {
  const raw: unknown = await httpClient(
    `v1/archive/procedures/${pageQuery(filters)}`,
    withSignal(signal),
  )
  const page = v.parse(archivedProcedurePageSchema, raw)
  return { ...page, results: page.results.map(toArchivedProcedure) }
}

export const archiveQueries = {
  patients: (clinicId: string, filters: ArchiveFilters) =>
    queryOptions({
      queryKey: archiveKeys.patients(clinicId, filters),
      queryFn: ({ signal }) => fetchArchivedPatients(filters, signal),
      ...cachePolicy.financial,
      placeholderData: keepPreviousData,
    }),

  procedures: (clinicId: string, filters: ArchiveFilters) =>
    queryOptions({
      queryKey: archiveKeys.procedures(clinicId, filters),
      queryFn: ({ signal }) => fetchArchivedProcedures(filters, signal),
      ...cachePolicy.financial,
      placeholderData: keepPreviousData,
    }),
}
