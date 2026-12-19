import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nextProvider } from 'react-i18next'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchSession, useSessionStore } from '@/entities/session'
import { httpClient } from '@/shared/api/httpClient'
import { MOCK_PATIENTS } from '@/shared/api/mocks/fixtures'
import { server } from '@/shared/api/mocks/server'
import { signInAs, signOut } from '@/shared/api/mocks/signIn'
import { createI18n } from '@/shared/i18n'
import { ArchiveTable } from './ArchiveTable'

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => {
  server.resetHandlers()
  signOut()
})
afterAll(() => server.close())

const PATIENT = MOCK_PATIENTS[0]

/** The mock server keeps its tables between tests, so each one archives and restores its own row. */
async function archivePatient() {
  await httpClient<unknown>(`v1/patients/${PATIENT?.id}/archive/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason: 'Ikki marta kiritilgan' }),
  })
}

function renderTable(kind: 'patients' | 'procedures' = 'patients') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const onKindChange = vi.fn()
  render(
    <QueryClientProvider client={queryClient}>
      <I18nextProvider i18n={createI18n('uz-Latn')}>
        <ArchiveTable
          clinicId="clinic:test"
          kind={kind}
          onKindChange={onKindChange}
          onPageChange={vi.fn()}
          page={1}
        />
      </I18nextProvider>
    </QueryClientProvider>,
  )
  return { onKindChange }
}

describe('ArchiveTable', () => {
  beforeEach(async () => {
    signInAs('owner')
    useSessionStore.getState().setSession(await fetchSession())
  })

  it('says so when nothing was deleted', async () => {
    renderTable()

    expect(await screen.findByText("Arxivda bemor yo'q")).toBeInTheDocument()
  })

  it('lists a deleted patient with the days left and restores it', async () => {
    await archivePatient()
    renderTable()

    expect(await screen.findByText('Ikki marta kiritilgan')).toBeInTheDocument()
    expect(screen.getByText('30 kun qoldi')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Tiklash' }))

    await waitFor(() => expect(screen.getByText("Arxivda bemor yo'q")).toBeInTheDocument())
  })

  it('asks before erasing for good', async () => {
    await archivePatient()
    renderTable()

    await userEvent.click(await screen.findByRole('button', { name: "Butunlay o'chirish" }))

    expect(await screen.findByRole('dialog')).toHaveTextContent('Qaytarib bo')
    await userEvent.click(screen.getByRole('button', { name: 'Bekor qilish' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('switches to the procedures tab through the parent', async () => {
    const { onKindChange } = renderTable()

    await userEvent.click(await screen.findByRole('tab', { name: 'Muolajalar' }))

    expect(onKindChange).toHaveBeenCalledWith('procedures')
  })
})
