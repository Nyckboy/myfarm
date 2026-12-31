import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { AnimalDetail, PedigreeNode } from '../api'
import { STATUS_LABEL, api, formatAge, level } from '../api'
import BreedingPanel from '../components/BreedingPanel'
import Pedigree from '../components/Pedigree'
import { AnimalChip, Avatar, ErrorBox, SexIcon, fmtDate } from '../components/ui'

type Tab = 'pairing' | 'family' | 'babies'

/** An animal's character card: stats, parents, pairing, family tree and babies. */
export default function AnimalPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const [animal, setAnimal] = useState<AnimalDetail | null>(null)
  const [tree, setTree] = useState<PedigreeNode | null>(null)
  const [tab, setTab] = useState<Tab>('pairing')
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    api.getAnimal(id).then(setAnimal).catch((e) => setError(e.message))
    api.pedigree(id, 3).then(setTree).catch(() => {})
  }, [id])

  useEffect(() => {
    setAnimal(null)
    setError(null)
    load()
  }, [load])

  if (error) return <ErrorBox error={error} />
  if (!animal) return <p className="empty">Loading…</p>

  const release = async () => {
    if (!confirm(`Release #${animal.tag_number} from the game? Its pairings go too; its babies stay.`)) return
    await api.deleteAnimal(animal.id)
    navigate('/')
  }

  const lv = level(animal.age_months)

  return (
    <div className="stack">
      <Link to="/" className="back">← Barn</Link>

      <section className="panel profile">
        <div className="profile-head">
          <Avatar species={animal.species} size="lg" />
          <div className="profile-id">
            <h2>
              {animal.name ?? `${animal.species === 'sheep' ? 'Sheep' : 'Goat'} #${animal.tag_number}`} <SexIcon sex={animal.sex} />
            </h2>
            <div className="row-gap">
              <span className="badge">#{animal.tag_number}</span>
              <span className="pill">{animal.breed ?? 'Mixed'}</span>
              {animal.status !== 'alive' && <span className="pill pill-muted">{STATUS_LABEL[animal.status]}</span>}
              {animal.active_cycle && <span className="pill pill-love">💕 Expecting</span>}
            </div>
          </div>
          <div className="lvl-big">
            <small>Level</small>
            <b>{lv}</b>
          </div>
        </div>

        <div className="xp" title="Grows one level every 3 months">
          <span style={{ width: `${(((animal.age_months ?? 0) % 3) / 3) * 100}%` }} />
        </div>

        <div className="facts">
          <div><small>Birthday</small><b>{fmtDate(animal.birth_date)}</b></div>
          <div><small>Age</small><b>{formatAge(animal.age_months)}</b></div>
          <div><small>Dad</small><AnimalChip a={animal.sire} empty="???" /></div>
          <div><small>Mom</small><AnimalChip a={animal.dam} empty="???" /></div>
        </div>
        {animal.notes && <p className="notes">📝 {animal.notes}</p>}

        <div className="actions">
          <Link to={`/animals/${animal.id}/edit`} className="btn btn-ghost">✏️ Edit</Link>
          <button className="btn btn-ghost danger" onClick={release}>Release</button>
        </div>
      </section>

      <div className="tabs">
        <button className={tab === 'pairing' ? 'active' : ''} onClick={() => setTab('pairing')}>💕 Pairing</button>
        <button className={tab === 'family' ? 'active' : ''} onClick={() => setTab('family')}>🌳 Family</button>
        <button className={tab === 'babies' ? 'active' : ''} onClick={() => setTab('babies')}>
          🐣 Babies ({animal.children.length})
        </button>
      </div>

      {tab === 'pairing' && <BreedingPanel animal={animal} onChange={load} />}

      {tab === 'family' && tree && (
        <div className="panel">
          <Pedigree root={tree} />
        </div>
      )}

      {tab === 'babies' && (
        <div className="panel">
          {animal.children.length === 0 ? (
            <p className="muted">No babies yet.</p>
          ) : (
            <div className="chips">
              {animal.children.map((c) => <AnimalChip key={c.id} a={c} />)}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
