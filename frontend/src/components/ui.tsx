import { Link } from 'react-router-dom'
import type { AnimalRef, Sex, Species } from '../api'
import { avatar, label } from '../api'

export const SexIcon = ({ sex }: { sex: Sex }) => (
  <span className={`sex sex-${sex}`} title={sex}>{sex === 'female' ? '♀' : '♂'}</span>
)

export const SpeciesTag = ({ species }: { species: Species }) => (
  <span className={`pill pill-${species}`}>{species === 'sheep' ? 'Sheep' : 'Goat'}</span>
)

export const Avatar = ({ species, size = 'md' }: { species: Species; size?: 'sm' | 'md' | 'lg' }) => (
  <span className={`avatar avatar-${size} avatar-${species}`} aria-hidden>{avatar(species)}</span>
)

export function AnimalChip({ a, empty = 'Unknown' }: { a: AnimalRef | null; empty?: string }) {
  if (!a) return <span className="chip chip-empty">{empty}</span>
  return (
    <Link to={`/animals/${a.id}`} className="chip">
      {avatar(a.species)} {label(a)} <SexIcon sex={a.sex} />
    </Link>
  )
}

export function ErrorBox({ error }: { error: string | null }) {
  return error ? <div className="error">⚠️ {error}</div> : null
}

export const fmtDate = (iso: string | null) =>
  iso ? new Date(iso + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
