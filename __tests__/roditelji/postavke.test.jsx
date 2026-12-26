// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }))
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({}) }))
vi.mock('@/lib/roditelji/parentContext', () => ({
  useParentContext: () => ({ linkedChildren: [], parentReady: true, loading: false, refetch: vi.fn() }),
}))

import PostavkePage from '@/app/roditelji/(app)/postavke/page'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

describe('postavke roditelja', () => {
  it('portal pretplate otvara POST-om i prikazuje grešku poslužitelja', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, json: async () => ({ error: 'Nema aktivne pretplate.' }) })
    vi.stubGlobal('fetch', fetchMock)

    render(<PostavkePage />)
    fireEvent.click(screen.getByRole('button', { name: /portal pretplate/i }))

    expect((await screen.findByRole('alert')).textContent).toBe('Nema aktivne pretplate.')
    expect(fetchMock).toHaveBeenCalledWith('/api/stripe/portal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ returnTo: '/roditelji/postavke' }),
    })
  })

  it('otvara adresu portala koju vrati poslužitelj', async () => {
    const assign = vi.fn()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ url: 'https://billing.example/p' }) }))
    vi.stubGlobal('location', { assign })

    render(<PostavkePage />)
    fireEvent.click(screen.getByRole('button', { name: /portal pretplate/i }))

    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('https://billing.example/p'))
  })

  it('ne nudi prekidač za izvještaj koji se ne šalje', () => {
    render(<PostavkePage />)
    expect(screen.getByText(/još nije dostupan/i)).toBeTruthy()
    expect(screen.queryByRole('button', { name: /spremi postavke/i })).toBeNull()
  })
})
