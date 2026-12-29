import { type UseQueryResult, useQuery } from '@tanstack/react-query'
import { Users, Wallet } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { defaultPatientFilters, patientQueries } from '@/entities/patient'
import { paymentQueries } from '@/entities/payment'
import { useCan } from '@/entities/session'
import type { Page } from '@/shared/api/pagination'
import { cn } from '@/shared/lib/cn'
import { Skeleton } from '@/shared/ui'

/**
 * Two counts above the patient list.
 *
 * Every figure is the `count` of a first page the list endpoints already
 * serve, so no stats endpoint is needed. The active count shares its cache
 * entry with the table's own first page.
 */
export interface PatientSummaryProps {
  clinicId: string
  /** Which tile is selected; the list below follows it. */
  view: PatientListView
  onViewChange: (view: PatientListView) => void
}

export type PatientListView = 'all' | 'debtors'

export function PatientSummary({ clinicId, view, onViewChange }: PatientSummaryProps) {
  const { t } = useTranslation('patients')
  const canSeeMoney = useCan('finance:view')

  const total = useQuery(patientQueries.list(clinicId, defaultPatientFilters))
  // A doctor without billing rights would only get a 403 for this one.
  const debtors = useQuery({
    ...paymentQueries.debtors(clinicId, { page: 1 }),
    enabled: canSeeMoney,
  })

  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-2">
      <SummaryTile
        icon={<Users className="size-5" />}
        isActive={view === 'all'}
        label={t('summary.total')}
        onSelect={() => onViewChange('all')}
        query={total}
      />
      {canSeeMoney ? (
        <SummaryTile
          icon={<Wallet className="size-5" />}
          isActive={view === 'debtors'}
          label={t('summary.debtors')}
          onSelect={() => onViewChange('debtors')}
          query={debtors}
        />
      ) : null}
    </dl>
  )
}

function SummaryTile({
  icon,
  isActive,
  label,
  onSelect,
  query,
}: {
  icon: ReactNode
  isActive: boolean
  label: string
  onSelect: () => void
  query: UseQueryResult<Page<unknown>>
}) {
  const { i18n } = useTranslation()

  return (
    <button
      aria-pressed={isActive}
      className={cn(
        'flex min-h-11 items-center gap-3 rounded-card border bg-surface p-3 text-left transition-colors duration-150 ease-out-apple focus-visible:outline-2 focus-visible:outline-accent',
        isActive ? 'border-accent' : 'border-border hover:border-border-strong',
      )}
      onClick={onSelect}
      type="button"
    >
      <span
        aria-hidden="true"
        className="flex size-10 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent-text"
      >
        {icon}
      </span>
      <div className="flex min-w-0 flex-col">
        <dt className="text-caption text-text-secondary">{label}</dt>
        <dd className="text-title2 text-text tabular-nums">
          {query.isPending ? (
            <Skeleton className="my-1 h-6 w-12" />
          ) : query.isError ? (
            // A tile is a convenience; the table below carries its own error state.
            '—'
          ) : (
            new Intl.NumberFormat(i18n.language).format(query.data.count)
          )}
        </dd>
      </div>
    </button>
  )
}
