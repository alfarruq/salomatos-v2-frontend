import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { I18nextProvider } from 'react-i18next'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MOCK_PROCEDURES } from '@/shared/api/mocks/fixtures'
import { server } from '@/shared/api/mocks/server'
import { signInAs, signOut } from '@/shared/api/mocks/signIn'
import { createI18n } from '@/shared/i18n'
import { VoidTreatmentDialog } from './VoidTreatmentDialog'

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => {
  server.resetHandlers()
  signOut()
})
afterAll(() => server.close())

function renderDialog(onVoided = vi.fn()) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  render(
    <QueryClientProvider client={queryClient}>
      <I18nextProvider i18n={createI18n('uz-Latn')}>
        <VoidTreatmentDialog
          clinicId="clinic:test"
          onOpenChange={vi.fn()}
          onVoided={onVoided}
          open
          treatment={{
            id: MOCK_PROCEDURES[0]?.id ?? '',
            treatmentTypeName: 'Plomba',
            toothNumber: 36,
          }}
        />
      </I18nextProvider>
    </QueryClientProvider>,
  )
  return onVoided
}

describe('VoidTreatmentDialog', () => {
  beforeEach(() => signInAs('owner'))

  it('needs no reason', async () => {
    renderDialog()

    expect(await screen.findByRole('button', { name: "O'chirish" })).toBeEnabled()
  })

  it('sends the reason to the archive action', async () => {
    let body: unknown
    server.events.on('request:start', async ({ request }) => {
      if (request.method === 'POST') body = await request.clone().json()
    })
    const onVoided = renderDialog()

    await userEvent.type(await screen.findByRole('textbox'), "Noto'g'ri tish")
    await userEvent.click(screen.getByRole('button', { name: "O'chirish" }))

    await waitFor(() => expect(onVoided).toHaveBeenCalledTimes(1))
    expect(body).toEqual({ reason: "Noto'g'ri tish" })
  })

  it("explains a doctor's 403 instead of failing silently", async () => {
    server.use(
      http.post('/api/v1/procedures/:id/archive/', () => HttpResponse.json({}, { status: 403 })),
    )
    renderDialog()

    await userEvent.type(await screen.findByRole('textbox'), 'x')
    await userEvent.click(screen.getByRole('button', { name: "O'chirish" }))

    expect(await screen.findByText("Muolajani o'chirishga ruxsatingiz yo'q.")).toBeInTheDocument()
  })
})
