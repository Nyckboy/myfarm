import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Cycle } from '../api'
import { api } from '../api'
import { AnimalChip, Avatar, ErrorBox, fmtDate } from '../components/ui'

const GROUPS = ['Any moment now!', 'Within 2 weeks', 'Within 2 months', 'Later'] as const

function group(c: Cycle): (typeof GROUPS)[number] {
  const d = c.days_until_birth ?? 0
  if (d < 0) return 'Any moment now!'
  if (d <= 14) return 'Within 2 weeks'
  if (d <= 60) return 'Within 2 months'
  return 'Later'
}

/** The nursery: every pairing in progress, sorted by when the babies arrive. */
export default function Nursery() {
  const [pairings, setPairings] = useState<Cycle[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.listPairings('open').then(setPairings).catch((e) => setError(e.message))
  }, [])

  if (error) return <ErrorBox error={error} />
  if (!pairings) return <p className="empty">Loading the nursery…</p>

  if (pairings.length === 0)
    return (
      <section className="panel">
        <h2 className="panel-title">🍼 Nursery</h2>
        <p className="empty">No babies on the way. Open a girl's card and start a pairing 💕</p>
      </section>
    )

  return (
    <section className="panel stack">
      <h2 className="panel-title">🍼 Nursery: babies on the way</h2>
      {GROUPS.map((g) => {
        const items = pairings.filter((c) => group(c) === g)
        if (!items.length) return null
        return (
          <div key={g}>
            <h3 className={g === GROUPS[0] ? 'hot' : ''}>{g}</h3>
            <ul className="cards">
              {items.map((c) => {
                const total = c.days_since_heat + Math.max(c.days_until_birth ?? 0, 0)
                const pct = Math.min(100, (c.days_since_heat / Math.max(total, 1)) * 100)
                const d = c.days_until_birth ?? 0
                return (
                  <li key={c.id}>
                    <Link to={`/animals/${c.female.id}`} className="card-animal">
                      <Avatar species={c.female.species} />
                      <span className="card-main">
                        <span className="card-title">{c.female.name ?? `#${c.female.tag_number}`} is expecting</span>
                        <span className="egg-bar"><span style={{ width: `${pct}%` }} /></span>
                        <span className="muted small">day {c.days_since_heat} · arrives {fmtDate(c.expected_birth_date)}</span>
                      </span>
                      <span className={`timer ${d < 0 ? 'hot' : d <= 14 ? 'warm' : ''}`}>
                        {d < 0 ? 'now!' : `${d}d`}
                      </span>
                    </Link>
                    {c.male && (
                      <div className="card-sub muted small">
                        partner <AnimalChip a={c.male} />
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </section>
  )
}
