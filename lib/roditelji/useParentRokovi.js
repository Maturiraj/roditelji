// Rokovi državne mature, izvedeni iz službenog kalendara (content/termini).
// Vraća Deadline[] poredan po datumu uzlazno.

import { useMemo } from 'react'
import calendar from '@/content/termini/matura-2027.json'

const { prvi, drugi } = calendar.sessions

export const SCHOOL_YEAR = `${calendar.schoolYear.replace('/', './')}.`
export const SUMMER_EXAMS_START = prvi.exams[0]

export const formatLongDate = iso =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('hr-HR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Zagreb' })

const sessionDeadlines = (key, session, name) => [
  { id: `${key}-prijava`, date: session.registration[1], title: `Zadnji dan prijave za ${name} rok`, body: `Prijave traju od ${formatLongDate(session.registration[0])}`, type: 'deadline' },
  { id: `${key}-ispiti`, date: session.exams[0], title: `Početak ispita, ${name} rok`, body: `Ispiti traju do ${formatLongDate(session.exams[1])}`, type: 'exam' },
  { id: `${key}-rezultati`, date: session.preliminaryResults, title: `Privremeni rezultati, ${name} rok`, body: `Rok za prigovore: ${formatLongDate(session.objectionDeadline)}`, type: 'result' },
  { id: `${key}-konacni`, date: session.finalResults, title: `Konačni rezultati, ${name} rok`, body: `Podjela svjedodžbi: ${formatLongDate(session.certificateDistribution)}`, type: 'result' },
]

const DEADLINES = [
  ...sessionDeadlines('ljetni', prvi, 'ljetni'),
  ...sessionDeadlines('jesenski', drugi, 'jesenski'),
]

/**
 * @returns {{ id: string, date: string, title: string, body: string, type: string, daysLeft: number, urgency: 'passed'|'urgent'|'soon'|'ok' }[]}
 */
export function getDeadlines() {
  const now = new Date()
  return DEADLINES
    .map(d => {
      const date     = new Date(d.date)
      const daysLeft = Math.ceil((date - now) / (1000 * 60 * 60 * 24))
      const urgency  =
        daysLeft < 0    ? 'passed' :
        daysLeft <= 7   ? 'urgent' :
        daysLeft <= 30  ? 'soon'   : 'ok'
      return { ...d, daysLeft, urgency }
    })
    .sort((a, b) => new Date(a.date) - new Date(b.date))
}

export function useParentRokovi() {
  return useMemo(() => getDeadlines(), [])
}
