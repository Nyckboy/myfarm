import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { AnimalDetail, PedigreeNode } from '../api'
import { api, formatAge } from '../api'
import BreedingPanel from '../components/BreedingPanel'
import Pedigree from '../components/Pedigree'
import { AnimalChip, ErrorBox, SexIcon, SpeciesTag, fmtDate } from '../components/ui'

type Tab = 'breeding' | 'lineage' | 'offspring'

export default function AnimalPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const [animal, setAnimal] = useState<AnimalDetail | null>(null)
  const [pedigree, setPedigree] = useState<PedigreeNode | null>(null)
  const [tab, setTab] = useState<Tab>('breeding')
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    api.getAnimal(id).then(setAnimal).catch((e) => setError(e.message))
    api.pedigree(id, 3).then(setPedigree).catch(() => {})
  }, [id])

  useEffect(() => {
    setAnimal(null)
    setError(null)
    load()
  }, [load])

  if (error) return <ErrorBox error={error} />
  if (!animal) return <p className="muted">Loading…</p>

  const remove = async () => {
    if (!confirm(`Delete #${animal.tag_number}? Its breeding records are deleted too; children keep existing but lose this parent link.`)) return
    await api.deleteAnimal(animal.id)
    navigate('/')
  }

  return (
    <div className="stack">
      <Link to="/" className="back">← Herd</Link>

      <section className="card profile">
        <div className="profile-head">
          <span className="tag-big">{animal.tag_number}</span>
          <div>
            <h2>
              {animal.breed ?? 'Unknown breed'} <span className="muted">({animal.sex === 'female' ? 'female' : 'male'})</span>
            </h2>
            {animal.name && <div className="muted">{animal.name}</div>}
            <div className="row-gap">
              <SpeciesTag species={animal.species} />
              {animal.status !== 'alive' && <span className={`pill pill-${animal.status}`}>{animal.status}</span>}
              {animal.active_cycle && <span className="pill pill-cycle">In cycle</span>}
            </div>
          </div>
          <SexIcon sex={animal.sex} />
        </div>

        <div className="facts">
          <div><small>Birth date</small><b>{fmtDate(animal.birth_date)}</b></div>
          <div><small>Age</small><b>{formatAge(animal.age_months)}</b></div>
          <div><small>Sire</small><AnimalChip a={animal.sire} /></div>
          <div><small>Dam</small><AnimalChip a={animal.dam} /></div>
        </div>
        {animal.notes && <p className="notes">{animal.notes}</p>}

        <div className="actions">
          <Link to={`/animals/${animal.id}/edit`} className="btn btn-ghost">Edit</Link>
          <button className="btn btn-ghost danger" onClick={remove}>Delete</button>
        </div>
      </section>

      <div className="tabs">
        <button className={tab === 'breeding' ? 'active' : ''} onClick={() => setTab('breeding')}>Breeding</button>
        <button className={tab === 'lineage' ? 'active' : ''} onClick={() => setTab('lineage')}>Lineage</button>
        <button className={tab === 'offspring' ? 'active' : ''} onClick={() => setTab('offspring')}>
          Offspring ({animal.children.length})
        </button>
      </div>

      {tab === 'breeding' && <BreedingPanel animal={animal} onChange={load} />}

      {tab === 'lineage' && pedigree && (
        <div className="card">
          <Pedigree root={pedigree} />
        </div>
      )}

      {tab === 'offspring' && (
        <div className="card">
          {animal.children.length === 0 ? (
            <p className="muted">No offspring recorded.</p>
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
