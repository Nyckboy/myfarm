import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { Animal, Stats } from '../api'
import { api, formatAge } from '../api'
import { ErrorBox, SexIcon, SpeciesTag } from '../components/ui'

export default function Herd() {
  const [q, setQ] = useState('')
  const [species, setSpecies] = useState('')
  const [sex, setSex] = useState('')
  const [status, setStatus] = useState('alive')
  const [animals, setAnimals] = useState<Animal[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [error, setError] = useState<string | null>(null)
  const navigate = useNavigate()

  useEffect(() => {
    api.stats().then(setStats).catch(() => {})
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
    }, 200) // small debounce while typing a tag
    return () => clearTimeout(t)
  }, [q, species, sex, status])

  // Enter on an exact tag jumps straight to the animal, like scanning the ear tag.
  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!q.trim()) return
    try {
      const a = await api.byTag(q.trim())
      navigate(`/animals/${a.id}`)
    } catch {
      setError(`No animal with tag ${q.trim()}`)
    }
  }

  return (
    <>
      {stats && (
        <div className="stats">
          <Link to="/" className="stat"><b>{stats.total}</b><span>in herd</span></Link>
          <Link to="/" className="stat"><b>{stats.females}</b><span>females</span></Link>
          <Link to="/births" className="stat"><b>{stats.open_cycles}</b><span>pregnant / in cycle</span></Link>
          <Link to="/births" className={`stat ${stats.due_in_14_days + stats.overdue ? 'stat-alert' : ''}`}>
            <b>{stats.due_in_14_days + stats.overdue}</b><span>due soon / overdue</span>
          </Link>
        </div>
      )}

      <form className="search" onSubmit={onSubmit}>
        <input
          autoFocus
          inputMode="search"
          placeholder="Ear tag number or name…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <button className="btn">Open</button>
      </form>

      <div className="filters">
        <select value={species} onChange={(e) => setSpecies(e.target.value)}>
          <option value="">All species</option>
          <option value="sheep">Sheep</option>
          <option value="goat">Goats</option>
        </select>
        <select value={sex} onChange={(e) => setSex(e.target.value)}>
          <option value="">Both sexes</option>
          <option value="female">Females</option>
          <option value="male">Males</option>
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="alive">In herd</option>
          <option value="sold">Sold</option>
          <option value="dead">Dead</option>
          <option value="">All</option>
        </select>
      </div>

      <ErrorBox error={error} />

      {animals.length === 0 && !error ? (
        <p className="muted center">No animals found. <Link to="/animals/new">Add one</Link></p>
      ) : (
        <ul className="list">
          {animals.map((a) => (
            <li key={a.id}>
              <Link to={`/animals/${a.id}`} className="row">
                <span className="tag-badge">{a.tag_number}</span>
                <span className="row-main">
                  <span className="row-title">
                    <SexIcon sex={a.sex} /> {a.name ?? a.breed ?? 'Unnamed'}
                  </span>
                  <span className="muted small">
                    {a.breed ?? '—'} · {formatAge(a.age_months)}
                    {a.dam && ` · dam #${a.dam.tag_number}`}
                  </span>
                </span>
                <SpeciesTag species={a.species} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
