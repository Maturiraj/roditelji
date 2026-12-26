import { describe, it, expect } from 'vitest'
import calendar from '@/content/termini/matura-2027.json'
import { getDeadlines, SCHOOL_YEAR } from '@/lib/roditelji/useParentRokovi'

describe('rokovi za roditelje', () => {
  it('uzima datume iz službenog kalendara, ljetni prije jesenskog', () => {
    const byId = Object.fromEntries(getDeadlines().map(d => [d.id, d]))
    const { prvi, drugi } = calendar.sessions

    expect(byId['ljetni-prijava'].date).toBe(prvi.registration[1])
    expect(byId['ljetni-ispiti'].date).toBe(prvi.exams[0])
    expect(byId['jesenski-ispiti'].date).toBe(drugi.exams[0])
    expect(byId['ljetni-ispiti'].title).toContain('ljetni')
    expect(byId['jesenski-ispiti'].title).toContain('jesenski')
    expect(SCHOOL_YEAR).toBe('2026./2027.')
  })
})
