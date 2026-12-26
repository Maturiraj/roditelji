'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useParentContext } from '@/lib/roditelji/parentContext'
import { familyFetch } from '@/lib/family/client'
import { PCard, PLabel, PEmptyState, PSkeleton } from '@/components/roditelji/ui'

export default function PostavkePage() {
  const router    = useRouter()
  const { linkedChildren, parentReady, loading, refetch } = useParentContext()
  const [removing, setRemoving] = useState(null) // childEmail being removed
  const [portalBusy, setPortalBusy] = useState(false)
  const [portalError, setPortalError] = useState(null)

  const supabase = createClient()

  const removeChild = async (child) => {
    const childEmail = child.email
    if (!confirm(`Jeste li sigurni da želite prekinuti praćenje za ${childEmail}?`)) return
    setRemoving(childEmail)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    // Član obitelji: ukloni i članstvo (zajednički plan), ne samo uvid.
    try {
      await familyFetch(`/api/family?user_id=${child.childId}`, { method: 'DELETE' })
    } catch (e) {
      alert(e.message)
      setRemoving(null)
      return
    }
    await supabase
      .from('parent_children')
      .delete()
      .eq('parent_id', user.id)
      .eq('child_email', childEmail)
    await refetch()
    setRemoving(null)
  }

  const openPortal = async () => {
    setPortalBusy(true)
    setPortalError(null)
    try {
      const res = await fetch('/api/stripe/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ returnTo: '/roditelji/postavke' }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.url) throw new Error(data.error || 'Portal pretplate trenutno nije dostupan.')
      window.location.assign(data.url)
    } catch (e) {
      setPortalError(e.message)
      setPortalBusy(false)
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.replace('/')
  }

  if (!parentReady || loading) {
    return <div>{[1,2].map(i => <PSkeleton key={i} height={100} />)}</div>
  }

  return (
    <div>
      <h1 style={styles.title}>Postavke</h1>

      {/* ── Moja djeca ─────────────────────────────────────────────── */}
      <PCard style={{ marginBottom: 16 }}>
        <PLabel>Moja djeca</PLabel>

        {linkedChildren.length === 0 ? (
          <PEmptyState icon="👤" title="Nema dodane djece" style={{ padding: '24px 0' }} />
        ) : (
          linkedChildren.map(child => (
            <div key={child.childId} style={styles.childRow}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={styles.avatar}>{child.name[0]?.toUpperCase()}</div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{child.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--muted)' }}>{child.email}</div>
                </div>
              </div>
              <button
                onClick={() => removeChild(child)}
                disabled={removing === child.email}
                style={styles.removeBtn}
              >
                {removing === child.email ? '...' : 'Ukloni'}
              </button>
            </div>
          ))
        )}

        <button
          onClick={() => router.push('/roditelji/povezi')}
          style={styles.addBtn}
        >
          + Dodaj dijete
        </button>
      </PCard>

      {/* ── Obavijesti ─────────────────────────────────────────────── */}
      <PCard style={{ marginBottom: 16 }}>
        <PLabel>Tjedni email digest</PLabel>
        <div style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.6 }}>
          Tjedni izvještaj na email još nije dostupan.
        </div>
      </PCard>

      {/* ── Pretplata ──────────────────────────────────────────────── */}
      <PCard style={{ marginBottom: 16 }}>
        <PLabel>Pretplata</PLabel>
        <div style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 12, lineHeight: 1.6 }}>
          Upravljajte trenutnom pretplatom — promjena plana, otkazivanje, fakture.
        </div>
        <button onClick={openPortal} disabled={portalBusy} style={styles.stripeLink}>
          {portalBusy ? 'Otvaram...' : 'Otvori portal pretplate →'}
        </button>
        {portalError && (
          <div role="alert" style={{ fontSize: 13, color: 'var(--red)', marginTop: 10 }}>{portalError}</div>
        )}
      </PCard>

      {/* ── Logout ─────────────────────────────────────────────────── */}
      <button onClick={handleLogout} style={styles.logoutBtn}>
        Odjava
      </button>
    </div>
  )
}

const styles = {
  title: {
    fontSize:     20,
    fontWeight:   900,
    letterSpacing: '-0.01em',
    color:        'var(--text)',
    marginBottom:  24,
  },
  childRow: {
    display:        'flex',
    alignItems:     'center',
    justifyContent: 'space-between',
    padding:        '12px 0',
    borderBottom:   '1px solid var(--bdr)',
  },
  avatar: {
    width:          36,
    height:         36,
    borderRadius:   '50%',
    background:     'rgba(75,123,255,0.15)',
    border:         '1px solid rgba(75,123,255,0.25)',
    display:        'flex',
    alignItems:     'center',
    justifyContent: 'center',
    fontWeight:     800,
    fontSize:       15,
    color:          'var(--blue)',
    flexShrink:     0,
  },
  removeBtn: {
    padding:      '5px 12px',
    borderRadius:  8,
    border:        '1px solid rgba(248,113,113,0.3)',
    background:   'rgba(248,113,113,0.06)',
    color:        'var(--red)',
    fontSize:      12,
    fontWeight:    600,
    cursor:        'pointer',
  },
  addBtn: {
    marginTop:    14,
    padding:      '9px 16px',
    borderRadius:  10,
    border:        '1px solid var(--bdr-hi)',
    background:   'rgba(255,255,255,0.04)',
    color:        'var(--text)',
    fontSize:      13,
    fontWeight:    600,
    cursor:        'pointer',
    width:         '100%',
  },
  stripeLink: {
    display:        'inline-block',
    padding:        '9px 18px',
    borderRadius:    10,
    border:          '1px solid var(--bdr-hi)',
    background:     'rgba(255,255,255,0.04)',
    color:          'var(--text)',
    fontSize:        13,
    fontWeight:      600,
    cursor:          'pointer',
  },
  logoutBtn: {
    display:     'block',
    width:       '100%',
    padding:     '11px',
    borderRadius: 10,
    border:      '1px solid rgba(248,113,113,0.25)',
    background:  'rgba(248,113,113,0.05)',
    color:       'var(--red)',
    fontSize:     14,
    fontWeight:   600,
    cursor:       'pointer',
    marginTop:    8,
  },
}
