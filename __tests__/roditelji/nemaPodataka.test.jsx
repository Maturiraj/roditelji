// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'

const mocks = vi.hoisted(() => ({ activeChild: null, progress: [] }))
const ids = vi.hoisted(() => ({ parent: '11111111-1111-4111-8111-111111111111', child: '22222222-2222-4222-8222-222222222222' }))

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/lib/roditelji/parentContext', () => ({ useParentContext: () => ({ activeChild: mocks.activeChild }) }))
vi.mock('@/lib/config/featureFlags', () => ({ isParentLinkingV2Enabled: () => true }))
vi.mock('@/lib/billing/getEffectiveTier', () => ({ getEffectiveTier: () => 'free' }))
vi.mock('@/lib/family/familyTier', () => ({ mergeFamilyTier: tier => tier }))

// Lanac upita koji se razriješi u zadane retke.
function query(data) {
  const chain = new Proxy({}, {
    get: (_, key) => {
      if (key === 'then') return resolve => resolve({ data, error: null })
      if (key === 'maybeSingle') return async () => ({ data: Array.isArray(data) ? data[0] ?? null : data, error: null })
      return () => chain
    },
  })
  return chain
}
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: ids.parent } } }) },
    from: () => query({ child_id: ids.child, status: 'linked', consent_version: 'v2', consent_decided_at: '2026-12-01T00:00:00Z' }),
  }),
}))
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    rpc: async () => ({ data: null }),
    from: table => query({
      user_target_studiji: [{ studij_id: 's1', priority: 1, active: true }],
      studiji_view: [{ id: 's1', predmeti: ['Kemija', 'Biologija'] }],
      user_predmet_progress: mocks.progress,
      profiles: [],
    }[table] ?? []),
  }),
}))

import { GET } from '@/app/api/parent/child-dashboard/[childId]/route'
import { adaptChild } from '@/lib/roditelji/parentAdapter'
import { childScore, childStatus } from '@/lib/roditelji/roditeljiUtils'
import PregledPage from '@/app/roditelji/(app)/pregled/page'
import DijetePage from '@/app/roditelji/(app)/dijete/page'
import UvidiPage from '@/app/roditelji/(app)/uvidi/page'

afterEach(cleanup)

// Redak kakav baza upiše prije prvog pokušaja: točnost 0 uz 0 pokušaja.
const prazan = predmet => ({ predmet, skripte_total_chapters: 0, skripte_viewed_chapters: 0, skripte_mastered_chapters: 0, vjezbe_total_attempts: 0, vjezbe_accuracy: 0, simulator_best_score: null })
const nula = predmet => ({ ...prazan(predmet), vjezbe_total_attempts: 4 })
const stvarna = predmet => ({ ...prazan(predmet), vjezbe_total_attempts: 10, vjezbe_accuracy: 80 })
const adapt = (...progress) => adaptChild({ child: { id: ids.child, name: 'Ana' }, progress, days_inactive: 0 })

async function spremnost(...progress) {
  mocks.progress = progress
  const res = await GET(new Request('http://localhost'), { params: Promise.resolve({ childId: ids.child }) })
  return (await res.json()).targets[0].putting_rate
}

describe('bez ijedne mjere', () => {
  it('nema postotka, rizika, upozorenja, preporuke ni prosjeka', () => {
    const c = adapt(prazan('kemija'))
    expect(c.predmeti[0]).toMatchObject({ prog: null, rizik: null })
    expect(c.ukupno).toBeNull()
    expect(childScore(c)).toBeNull()
    expect(childStatus(c).label).toBe('Još nema podataka')
    expect(c.obavijesti).toEqual([])
    expect(c.preporuke).toEqual([])
  })

  it('predmet bez mjera ne ruši prosjek i ide na kraj', () => {
    const c = adapt(prazan('kemija'), stvarna('biologija'))
    expect(c.ukupno).toBe(80)
    expect(c.predmeti.map(p => p.prog)).toEqual([80, null])
  })

  it('ruta vraća null za spremnost', async () => {
    expect(await spremnost(prazan('kemija'))).toBeNull()
    expect(await spremnost()).toBeNull()
  })
})

describe('stvarna nula i stvarna vrijednost', () => {
  it('0 nakon pokušaja ostaje 0 i nosi rizik', () => {
    const c = adapt(nula('kemija'))
    expect(c.predmeti[0]).toMatchObject({ prog: 0, rizik: 'kritično' })
    expect(c.ukupno).toBe(0)
  })

  it('0 na simulatoru ulazi u izračun', () => {
    expect(adapt({ ...stvarna('kemija'), simulator_best_score: 0 }).predmeti[0].prog).toBe(40)
  })

  it('ruta vraća postotak vježbi bez broja točnih i pokušaja', async () => {
    mocks.progress = [{ ...stvarna('kemija'), vjezbe_correct: 8 }, prazan('biologija')]
    const res = await GET(new Request('http://localhost'), { params: Promise.resolve({ childId: ids.child }) })
    const body = await res.json()

    expect(body.progress.map(p => p.vjezbe_accuracy)).toEqual([80, null])
    expect(JSON.stringify(body)).not.toMatch(/vjezbe_total_attempts|vjezbe_correct/)
    expect(Object.keys(body.progress[0]).sort()).toEqual(['predmet', 'simulator_best_score', 'skripte_mastered_chapters', 'skripte_total_chapters', 'skripte_viewed_chapters', 'vjezbe_accuracy'])
    expect(adaptChild(body).predmeti.map(p => p.prog)).toEqual([80, null])
  })

  it('ruta: 0 ostaje 0, stvarna vrijednost se računa samo iz predmeta s mjerama', async () => {
    expect(await spremnost(nula('kemija'))).toBe(0)
    expect(await spremnost(stvarna('kemija'), prazan('biologija'))).toBe(20)
  })
})

describe('prikaz', () => {
  it('bez mjera stranice pišu »Još nema podataka«, bez 0 % i pohvala', () => {
    mocks.activeChild = adapt(prazan('kemija'))
    for (const Page of [PregledPage, DijetePage, UvidiPage]) {
      const { container } = render(<Page />)
      expect(screen.getAllByText(/Još nema podataka/).length).toBeGreaterThan(0)
      expect(container.textContent).not.toMatch(/(^|[^\d.])0%|Sve u redu|Sve je na dobrom putu/)
      cleanup()
    }
    render(<DijetePage />)
    fireEvent.click(screen.getByRole('button', { name: /Analiza/ }))
    expect(screen.queryByText(/iznad 75%/)).toBeNull()
  })

  it('stvarna 0 prikazuje se kao 0 %', () => {
    mocks.activeChild = adapt(nula('kemija'))
    const { container } = render(<PregledPage />)
    expect(container.textContent).toContain('0%')
    expect(container.textContent).not.toContain('Još nema podataka')
  })
})
