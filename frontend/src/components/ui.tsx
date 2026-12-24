import { Link } from 'react-router-dom'
import type { AnimalRef, Sex, Species } from '../api'
import { label } from '../api'

export const SexIcon = ({ sex }: { sex: Sex }) => (
  <span className={`sex sex-${sex}`} title={sex}>{sex === 'female' ? '♀' : '♂'}</span>
)

export const SpeciesTag = ({ species }: { species: Species }) => (
  <span className={`pill pill-${species}`}>{species === 'sheep' ? 'Sheep' : 'Goat'}</span>
)

export function AnimalChip({ a, empty = 'Unknown' }: { a: AnimalRef | null; empty?: string }) {
  if (!a) return <span className="chip chip-empty">{empty}</span>
  return (
    <Link to={`/animals/${a.id}`} className="chip">
      <SexIcon sex={a.sex} /> {label(a)}
    </Link>
  )
}

export function ErrorBox({ error }: { error: string | null }) {
  return error ? <div className="error">{error}</div> : null
}

export const fmtDate = (iso: string | null) =>
  iso ? new Date(iso + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
