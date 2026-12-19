import { type UseQueryResult, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  type ArchivedPatient,
  type ArchivedProcedure,
  type ArchiveKind,
  archiveQueries,
} from '@/entities/archive'
import { Can, useSession } from '@/entities/session'
import { EraseArchivedDialog, useRestoreArchived } from '@/features/archive-manage'
import { ApiError } from '@/shared/api/errors'
import { PAGE_SIZE, type Page } from '@/shared/api/pagination'
import { formatDate } from '@/shared/lib/datetime'
import { formatSom } from '@/shared/lib/money'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Pagination,
  QueryBoundary,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
  Tabs,
  toast,
} from '@/shared/ui'

export interface ArchiveTableProps {
  clinicId: string
  kind: ArchiveKind
  page: number
  onKindChange: (kind: ArchiveKind) => void
  onPageChange: (page: number) => void
}

/** One archived row, reduced to what both tables show and act on. */
interface ArchiveRow {
  id: string
  title: string
  subtitle: string | null
  archivedAt: string
  archivedByName: string | null
  archiveReason: string | null
  daysLeft: number
  isErased: boolean
  paidTotal: number
}

function patientRow(patient: ArchivedPatient): ArchiveRow {
  return {
    id: patient.id,
    title: patient.fullName,
    subtitle: patient.phoneNumber,
    archivedAt: patient.archivedAt,
    archivedByName: patient.archivedByName,
    archiveReason: patient.archiveReason,
    daysLeft: patient.daysLeft,
    isErased: patient.isErased,
    paidTotal: patient.paidTotal,
  }
}

function procedureRow(procedure: ArchivedProcedure): ArchiveRow {
  return {
    id: procedure.id,
    title: procedure.serviceName,
    subtitle: procedure.patientName,
    archivedAt: procedure.archivedAt,
    archivedByName: procedure.archivedByName,
    archiveReason: procedure.archiveReason,
    daysLeft: procedure.daysLeft,
    isErased: procedure.isErased,
    paidTotal: procedure.paidTotal,
  }
}

/**
 * The owner's archive: what staff deleted, with the days left before its
 * personal data is erased. ⚠️ PHI on screen. Only the tab and page number reach
 * the URL; the rows are never cached past the page (`financial` policy).
 */
export function ArchiveTable({
  clinicId,
  kind,
  page,
  onKindChange,
  onPageChange,
}: ArchiveTableProps) {
  const { t } = useTranslation('admin')

  return (
    <Tabs
      items={[
        {
          value: 'patients',
          label: t('archive.tabPatients'),
          content: <PatientList clinicId={clinicId} onPageChange={onPageChange} page={page} />,
        },
        {
          value: 'procedures',
          label: t('archive.tabProcedures'),
          content: <ProcedureList clinicId={clinicId} onPageChange={onPageChange} page={page} />,
        },
      ]}
      onValueChange={(value) => onKindChange(value === 'procedures' ? 'procedures' : 'patients')}
      value={kind}
    />
  )
}

type ListProps = Pick<ArchiveTableProps, 'clinicId' | 'page' | 'onPageChange'>

function PatientList(props: ListProps) {
  const query = useQuery(archiveQueries.patients(props.clinicId, { page: props.page }))
  return <ArchiveList {...props} kind="patients" query={query} toRow={patientRow} />
}

function ProcedureList(props: ListProps) {
  const query = useQuery(archiveQueries.procedures(props.clinicId, { page: props.page }))
  return <ArchiveList {...props} kind="procedures" query={query} toRow={procedureRow} />
}

function ArchiveList<T>({
  clinicId,
  kind,
  page,
  onPageChange,
  query,
  toRow,
}: ListProps & {
  kind: ArchiveKind
  query: UseQueryResult<Page<T>>
  toRow: (item: T) => ArchiveRow
}) {
  const { t, i18n } = useTranslation(['admin', 'common'])
  const { mutate: restore, isPending: isRestoring } = useRestoreArchived(clinicId)
  const [erasing, setErasing] = useState<ArchiveRow | null>(null)
  // "All branches" only looks: a restore or an erase needs one branch, the server refuses otherwise.
  const canAct = !(useSession()?.isAllBranches ?? false)
  const money = (amount: number) => formatSom(amount, i18n.language, t('common:currency.som'))

  const restoreRow = (row: ArchiveRow) =>
    restore(
      { kind, id: row.id },
      {
        onSuccess: () => toast.success(t('admin:archive.restore.done')),
        onError: (error) =>
          toast.error(
            error instanceof ApiError && error.kind === 'network'
              ? t('common:error.network')
              : error instanceof ApiError && error.kind === 'validation'
                ? t('admin:archive.restore.patientFirst')
                : t('admin:archive.restore.failed'),
          ),
      },
    )

  return (
    <Card>
      <QueryBoundary
        empty={
          <EmptyState
            title={t(
              kind === 'patients' ? 'admin:archive.emptyPatients' : 'admin:archive.emptyProcedures',
            )}
          />
        }
        error={({ retry }) => (
          <ErrorState
            description={t('common:error.pageBody')}
            title={t('common:error.pageTitle')}
            {...(retry === undefined ? {} : { onRetry: retry })}
          />
        )}
        isEmpty={(data) => data.results.length === 0}
        loading={
          <Table>
            <TableSkeleton columns={6} rows={6} />
          </Table>
        }
        query={query}
      >
        {(data) => (
          <>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>
                      {t(
                        kind === 'patients'
                          ? 'admin:archive.colPatient'
                          : 'admin:archive.colProcedure',
                      )}
                    </TableHead>
                    <TableHead className="max-sm:hidden">
                      {t('admin:archive.colArchived')}
                    </TableHead>
                    <TableHead className="max-md:hidden">{t('admin:archive.colReason')}</TableHead>
                    <TableHead align="right" className="max-sm:hidden">
                      {t('admin:archive.colPaid')}
                    </TableHead>
                    <TableHead>{t('admin:archive.colDaysLeft')}</TableHead>
                    <TableHead align="right">
                      <span className="sr-only">{t('admin:archive.colActions')}</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.results.map(toRow).map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>
                        <div className="font-medium text-text">{row.title}</div>
                        {row.subtitle === null ? null : (
                          <div className="text-caption text-text-secondary">{row.subtitle}</div>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap max-sm:hidden">
                        <div>{formatDate(row.archivedAt, { locale: i18n.language })}</div>
                        {row.archivedByName === null ? null : (
                          <div className="text-caption text-text-secondary">
                            {row.archivedByName}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="max-md:hidden">{row.archiveReason ?? '—'}</TableCell>
                      <TableCell align="right" className="max-sm:hidden" isNumeric>
                        {money(row.paidTotal)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {row.isErased ? (
                          <Badge tone="neutral">{t('admin:archive.erased')}</Badge>
                        ) : (
                          t('admin:archive.daysLeft', { count: row.daysLeft })
                        )}
                      </TableCell>
                      <TableCell align="right">
                        {row.isErased || !canAct ? null : (
                          <Can permission="archive:manage">
                            <div className="flex justify-end gap-2">
                              <Button
                                disabled={isRestoring}
                                onClick={() => restoreRow(row)}
                                size="sm"
                                variant="secondary"
                              >
                                {t('admin:archive.restore.action')}
                              </Button>
                              <Button onClick={() => setErasing(row)} size="sm" variant="ghost">
                                {t('admin:archive.erase.action')}
                              </Button>
                            </div>
                          </Can>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <Pagination
              hasNext={data.next !== null}
              hasPrevious={page > 1}
              isLoading={query.isFetching}
              nextLabel={t('common:action.next')}
              onNext={() => onPageChange(page + 1)}
              onPrevious={() => onPageChange(page - 1)}
              previousLabel={t('common:action.previous')}
              summary={`${(page - 1) * PAGE_SIZE + 1}–${(page - 1) * PAGE_SIZE + data.results.length} / ${data.count}`}
            />
          </>
        )}
      </QueryBoundary>

      {erasing === null ? null : (
        <EraseArchivedDialog
          clinicId={clinicId}
          id={erasing.id}
          kind={kind}
          label={erasing.title}
          onOpenChange={(open) => {
            if (!open) setErasing(null)
          }}
          open
        />
      )}
    </Card>
  )
}
