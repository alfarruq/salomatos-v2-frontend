import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import * as v from 'valibot'
import { ArchiveTable } from '@/widgets/archive-table'

/** Shareable view state (§3): the tab and a page number — nothing here can identify anyone. */
const archiveSearchSchema = v.object({
  tab: v.optional(v.picklist(['patients', 'procedures'])),
  page: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1))),
})

type ArchiveSearch = v.InferOutput<typeof archiveSearchSchema>

export const Route = createFileRoute('/_auth/manage/archive')({
  // A hand-edited URL falls back to the first page rather than an error.
  validateSearch: (search): ArchiveSearch => {
    const result = v.safeParse(archiveSearchSchema, search)
    return result.success ? result.output : {}
  },
  // UX only: the archive is the owner's, and every endpoint behind it checks that again.
  beforeLoad: ({ context }) => {
    if (!context.session.permissions.has('archive:view')) {
      throw redirect({ to: '/manage' })
    }
  },
  component: ArchivePage,
})

function ArchivePage() {
  const { t } = useTranslation('admin')
  const { clinicId } = Route.useRouteContext()
  const search = Route.useSearch()
  const navigate = useNavigate()
  const kind = search.tab ?? 'patients'

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-title3 text-text">{t('archive.title')}</h2>
        <p className="text-callout text-text-secondary">{t('archive.description')}</p>
      </div>
      <ArchiveTable
        clinicId={clinicId}
        kind={kind}
        onKindChange={(next) =>
          void navigate({
            to: '/manage/archive',
            search: (): ArchiveSearch => (next === 'patients' ? {} : { tab: next }),
          })
        }
        onPageChange={(page) =>
          void navigate({
            to: '/manage/archive',
            search: (): ArchiveSearch => ({
              ...(kind === 'patients' ? {} : { tab: kind }),
              ...(page === 1 ? {} : { page }),
            }),
          })
        }
        page={search.page ?? 1}
      />
    </div>
  )
}
