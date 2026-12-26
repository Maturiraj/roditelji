// Mjere napretka po predmetu. Podatak koji nije zabilježen je null, a ne 0.
// Nula je stvaran rezultat i prikazuje se.

export const NEMA_PODATAKA = 'Još nema podataka'

const broj = v => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v))

/**
 * Mjere jednog retka user_predmet_progress, u postocima ili null.
 * Baza točnost vježbi upisuje kao 0 i prije prvog pokušaja, pa za redak iz baze
 * odlučuje broj pokušaja. Odgovor rute broj pokušaja nema i točnost je već null.
 */
export function mjere(p) {
  const ukupno = broj(p?.skripte_total_chapters)
  const udio = dio => (ukupno > 0 ? (broj(dio) ?? 0) / ukupno * 100 : null)
  return {
    gradivo: udio(p?.skripte_viewed_chapters),
    usvojeno: udio(p?.skripte_mastered_chapters),
    vjezbe: p && 'vjezbe_total_attempts' in p && !(broj(p.vjezbe_total_attempts) > 0) ? null : broj(p?.vjezbe_accuracy),
    simulator: broj(p?.simulator_best_score),
  }
}

export const imaMjera = p => Object.values(mjere(p)).some(v => v !== null)

export const formatPostotak = v => (v === null || v === undefined ? NEMA_PODATAKA : `${v}%`)
