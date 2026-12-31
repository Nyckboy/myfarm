import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { type Animal, type Stats, api, displayName, formatAge, level } from '../api'
import { Avatar, ErrorBox, SexIcon } from '../components/ui'

/** The barn: every animal you own, with a search bar and the farm's scoreboard. */
export default function Barn() {
  const [q, setQ] = useState('')
  const [species, setSpecies] = useState('')
  const [sex, setSex] = useState('')
  const [status, setStatus] = useState('alive')
  const [animals, setAnimals] = useState<Animal[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [error, setError] = useState<string | null>(null)
  const navigate = useNavigate()

  useEffect(() => {
    api.stats().then(setStats).catch(() => setStats(null)) // the scoreboard is optional
  }, [])

  useEffect(() => {
    const t = setTimeout(() => {
      api
        .listAnimals({ q: q || undefined, species: species || undefined, sex: sex || undefined, status: status || undefined })
        .then((list) => {
          setAnimals(list)
          setError(null)
        })
        .catch((e) => setError(e.message))
    }, 200)
    return () => clearTimeout(t)
  }, [q, species, sex, status])

  // Typing an exact number and pressing Enter jumps straight to that animal.
  const onSubmit = async (e: React.SubmitEvent) => {
    e.preventDefault()
    if (!q.trim()) return
    try {
      const a = await api.byTag(q.trim())
      navigate(`/animals/${a.id}`)
    } catch {
      setError(`No animal with number ${q.trim()} in your barn`)
    }
  }

  return (
    <>
      {stats && (
        <div className="hud">
          <div className="hud-item"><span>🐾</span><b>{stats.total}</b><small>animals</small></div>
          <div className="hud-item"><span>♀</span><b>{stats.females}</b><small>girls</small></div>
          <div className="hud-item"><span>💕</span><b>{stats.open_cycles}</b><small>pairings</small></div>
          <Link to="/nursery" className={`hud-item ${stats.due_in_14_days + stats.overdue ? 'hud-alert' : ''}`}>
            <span>🍼</span><b>{stats.due_in_14_days + stats.overdue}</b><small>babies soon</small>
          </Link>
        </div>
      )}

      <section className="panel">
        <h2 className="panel-title">🏠 Your barn</h2>
        <form className="search" onSubmit={onSubmit}>
          <input
            autoFocus
            inputMode="search"
            aria-label="Find an animal"
            placeholder="Find an animal by number or name…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <button className="btn">Go</button>
        </form>

        <div className="filters">
          <select aria-label="Species" value={species} onChange={(e) => setSpecies(e.target.value)}>
            <option value="">All animals</option>
            <option value="sheep">🐑 Sheep</option>
            <option value="goat">🐐 Goats</option>
          </select>
          <select aria-label="Girls or boys" value={sex} onChange={(e) => setSex(e.target.value)}>
            <option value="">Girls and boys</option>
            <option value="female">♀ Girls</option>
            <option value="male">♂ Boys</option>
          </select>
          <select aria-label="Where they are" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="alive">In the barn</option>
            <option value="sold">Sold at market</option>
            <option value="dead">Retired</option>
            <option value="">Everyone</option>
          </select>
        </div>

        <ErrorBox error={error} />

        {animals.length === 0 && !error ? (
          <p className="empty">The barn is empty. <Link to="/animals/new">Adopt your first animal</Link></p>
        ) : (
          <ul className="cards">
            {animals.map((a) => (
              <li key={a.id}>
                <Link to={`/animals/${a.id}`} className="card-animal">
                  <Avatar species={a.species} />
                  <span className="card-main">
                    <span className="card-title">
                      {displayName(a)} <SexIcon sex={a.sex} />
                    </span>
                    <span className="muted small">
                      {a.breed ?? 'Mixed'} · {formatAge(a.age_months)}
                      {a.dam && ` · mom #${a.dam.tag_number}`}
                    </span>
                  </span>
                  <span className="card-side">
                    <span className="badge">#{a.tag_number}</span>
                    <span className="lvl">Lv {level(a.age_months)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
