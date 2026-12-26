'use client'

import { createClient } from '@/lib/supabase/client'

// Učenik može u svakom trenutku ukinuti uvid; ruta tada vraća 403.
export const NOT_LINKED = 'Ova veza više nije aktivna.'

// ── Fetches full detail data for one child ───────────────────────────────────
// Roditelj čita samo sažetak: aktivnost iz rute koja provjerava vezu, a plan
// preko funkcije u bazi. Tablice djeteta preglednik ne čita.
export async function fetchChildDetail(childId) {
  const res = await fetch(`/api/parent/child-dashboard/${childId}`, { cache: 'no-store' })
  if (!res.ok) throw new Error(res.status === 403 ? NOT_LINKED : 'Podaci djeteta trenutačno nisu dostupni.')
  const dashboard = await res.json()
  const activity = dashboard.activity ?? {}

  // Ruta šalje minute po danu, najstariji prvi, zadnji je danas.
  const minutes = activity.daily ?? []
  const daily = minutes.map((value, i) => {
    const d = new Date()
    d.setDate(d.getDate() - (minutes.length - 1 - i))
    return { date: d.toISOString().split('T')[0], minutes: value }
  })

  const supabase = createClient()
  const { data, error } = await supabase.rpc('parent_child_plan_summary', { p_child_id: childId })
  const summary = Array.isArray(data) ? data[0] : data
  // Greška plana ne ruši ostatak pregleda i ne prikazuje se kao »nema plana«.
  const plan = error ? { unavailable: true } : summary?.has_plan ? { pct: summary.pct ?? null } : null

  return {
    childId,
    sections: activity.sections ?? [],
    daily,
    plan,
    lastActiveAt: dashboard.last_active_at ?? null,
  }
}

// ── React hook wrapper ────────────────────────────────────────────────────────
import { useState, useEffect } from 'react'

export function useChildDetail(childId) {
  const [data, setData]     = useState(null)
  const [loading, setLoading] = useState(!!childId)
  const [error, setError]   = useState(null)
  const [previousChild, setPreviousChild] = useState(childId)
  if (previousChild !== childId) {
    setPreviousChild(childId)
    setData(null)
    setError(null)
    setLoading(!!childId)
  }

  useEffect(() => {
    if (!childId) return
    let cancelled = false
    fetchChildDetail(childId)
      .then(d => { if (!cancelled) { setData(d); setLoading(false) } })
      .catch(e => { if (!cancelled) { setError(e.message); setLoading(false) } })
    return () => { cancelled = true }
  }, [childId])

  return { data, loading, error }
}
