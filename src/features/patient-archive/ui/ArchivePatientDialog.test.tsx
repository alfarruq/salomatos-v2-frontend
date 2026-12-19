import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { I18nextProvider } from 'react-i18next'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MOCK_PATIENTS } from '@/shared/api/mocks/fixtures'
import { server } from '@/shared/api/mocks/server'
import { signInAs, signOut } from '@/shared/api/mocks/signIn'
import { createI18n } from '@/shared/i18n'
import { ArchivePatientDialog } from './ArchivePatientDialog'

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => {
  server.resetHandlers()
  signOut()
})
afterAll(() => server.close())

const PATIENT = { id: MOCK_PATIENTS[0]?.id ?? '', fullName: 'Aziza Karimova' }

function renderDialog(onArchived = vi.fn()) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  render(
    <QueryClientProvider client={queryClient}>
      <I18nextProvider i18n={createI18n('uz-Latn')}>
        <ArchivePatientDialog
          clinicId="clinic:test"
          onArchived={onArchived}
          onOpenChange={vi.fn()}
          open
          patient={PATIENT}
        />
      </I18nextProvider>
    </QueryClientProvider>,
  )
  return onArchived
}

describe('ArchivePatientDialog', () => {
  beforeEach(() => signInAs('owner'))

  it('archives through the archive action, never a DELETE', async () => {
    const methods: string[] = []
    server.events.on('request:start', ({ request }) => {
      methods.push(`${request.method} ${new URL(request.url).pathname}`)
    })
    const onArchived = renderDialog()

    await userEvent.click(await screen.findByRole('button', { name: "O'chirish" }))

    await waitFor(() => expect(onArchived).toHaveBeenCalledTimes(1))
    expect(methods).toEqual([`POST /api/v1/patients/${PATIENT.id}/archive/`])
  })

  it('sends the optional reason, and nothing is required', async () => {
    let body: unknown
    server.events.on('request:start', async ({ request }) => {
      if (request.method === 'POST') body = await request.clone().json()
    })
    const onArchived = renderDialog()

    await userEvent.type(await screen.findByRole('textbox'), 'Ikki marta kiritilgan')
    await userEvent.click(screen.getByRole('button', { name: "O'chirish" }))

    await waitFor(() => expect(onArchived).toHaveBeenCalledTimes(1))
    expect(body).toEqual({ reason: 'Ikki marta kiritilgan' })
  })

  it('says so when the server refuses', async () => {
    server.use(
      http.post('/api/v1/patients/:id/archive/', () => HttpResponse.json({}, { status: 403 })),
    )
    const onArchived = renderDialog()

    await userEvent.click(await screen.findByRole('button', { name: "O'chirish" }))

    expect(await screen.findByText("Bemorlarni o'chirishga ruxsatingiz yo'q.")).toBeInTheDocument()
    expect(onArchived).not.toHaveBeenCalled()
  })

  it('reports a server failure and stays open', async () => {
    server.use(
      http.post('/api/v1/patients/:id/archive/', () => HttpResponse.json({}, { status: 500 })),
    )
    renderDialog()

    await userEvent.click(await screen.findByRole('button', { name: "O'chirish" }))

    expect(await screen.findByRole('alert')).toBeInTheDocument()
  })
})
