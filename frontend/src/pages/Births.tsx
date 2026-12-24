import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Cycle } from '../api'
import { api } from '../api'
import { AnimalChip, ErrorBox, SexIcon, fmtDate } from '../components/ui'

function group(c: Cycle) {
  const d = c.days_until_birth ?? 0
  if (d < 0) return 'Overdue'
  if (d <= 14) return 'Due in the next 2 weeks'
  if (d <= 60) return 'Due in the next 2 months'
  return 'Later'
}

const ORDER = ['Overdue', 'Due in the next 2 weeks', 'Due in the next 2 months', 'Later']

export default function Births() {
  const [cycles, setCycles] = useState<Cycle[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.listCycles('open').then(setCycles).catch((e) => setError(e.message))
  }, [])

  if (error) return <ErrorBox error={error} />
  if (!cycles) return <p className="muted">Loading…</p>

  if (cycles.length === 0)
    return <p className="muted center">No open breeding cycles. Log a heat from a female's page.</p>

  return (
    <div className="stack">
      <h2>Expected births</h2>
      {ORDER.map((g) => {
        const items = cycles.filter((c) => group(c) === g)
        if (!items.length) return null
        return (
          <section key={g}>
            <h3 className={g === 'Overdue' ? 'danger' : ''}>{g}</h3>
            <ul className="list">
              {items.map((c) => (
                <li key={c.id}>
                  <Link to={`/animals/${c.female.id}`} className="row">
                    <span className="tag-badge">{c.female.tag_number}</span>
                    <span className="row-main">
                      <span className="row-title">
                        <SexIcon sex="female" /> {c.female.name ?? c.female.breed ?? 'Female'}
                      </span>
                      <span className="muted small">
                        heat {fmtDate(c.heat_date)} · day {c.days_since_heat} · due {fmtDate(c.expected_birth_date)}
                      </span>
                    </span>
                    <span className={`due ${(c.days_until_birth ?? 0) < 0 ? 'overdue' : (c.days_until_birth ?? 0) <= 14 ? 'soon' : ''}`}>
                      {(c.days_until_birth ?? 0) < 0 ? `+${-(c.days_until_birth ?? 0)}d` : `${c.days_until_birth}d`}
                    </span>
                  </Link>
                  {c.male && (
                    <div className="row-sub muted small">
                      sire <AnimalChip a={c.male} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
