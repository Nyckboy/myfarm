import { useEffect, useState } from 'react'
import type { Animal, AnimalDetail, Cycle, Sex } from '../api'
import { api, label, today } from '../api'
import { AnimalChip, ErrorBox, fmtDate } from './ui'

const STATUS_TEXT: Record<Cycle['status'], string> = {
  open: 'In progress',
  birthed: 'Gave birth',
  failed: 'Did not take',
  closed: 'Closed',
}

function Progress({ c }: { c: Cycle }) {
  const total = c.days_since_heat + (c.days_until_birth ?? 0)
  const pct = Math.min(100, Math.max(0, (c.days_since_heat / total) * 100))
  const due = c.days_until_birth ?? 0
  return (
    <div className="progress-wrap">
      <div className="progress">
        <div className={`progress-bar ${due < 0 ? 'overdue' : due <= 14 ? 'soon' : ''}`} style={{ width: `${pct}%` }} />
      </div>
      <div className="progress-text">
        <span><b>{c.days_since_heat}</b> days since heat</span>
        <span>
          {due < 0 ? <b className="danger">{-due} days overdue</b> : due === 0 ? <b>Due today</b> : <>due in <b>{due}</b> days</>}
        </span>
      </div>
    </div>
  )
}

function LogHeatForm({ animal, onDone }: { animal: AnimalDetail; onDone: () => void }) {
  const [males, setMales] = useState<Animal[]>([])
  const [maleId, setMaleId] = useState('')
  const [heatDate, setHeatDate] = useState(today())
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api.listAnimals({ species: animal.species, sex: 'male', status: 'alive' }).then(setMales)
  }, [animal.species])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      await api.logHeat(animal.id, { male_id: maleId ? Number(maleId) : null, heat_date: heatDate, notes: notes || null })
      onDone()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="card form" onSubmit={submit}>
      <h3>Log heat / mating</h3>
      <label>
        Heat date
        <input type="date" value={heatDate} max={today()} onChange={(e) => setHeatDate(e.target.value)} required />
      </label>
      <label>
        Male
        <select value={maleId} onChange={(e) => setMaleId(e.target.value)}>
          <option value="">Unknown</option>
          {males.map((m) => (
            <option key={m.id} value={m.id}>{label(m)}</option>
          ))}
        </select>
      </label>
      <label>
        Notes
        <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="optional" />
      </label>
      <ErrorBox error={error} />
      <button className="btn" disabled={busy}>Save heat</button>
    </form>
  )
}

type Baby = { tag_number: string; sex: Sex; name: string }

function BirthForm({ cycle, onDone, onCancel }: { cycle: Cycle; onDone: () => void; onCancel: () => void }) {
  const [birthDate, setBirthDate] = useState(today())
  const [babies, setBabies] = useState<Baby[]>([{ tag_number: '', sex: 'female', name: '' }])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const update = (i: number, patch: Partial<Baby>) => setBabies((bs) => bs.map((b, j) => (j === i ? { ...b, ...patch } : b)))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      await api.recordBirth(cycle.id, {
        birth_date: birthDate,
        offspring: babies.map((b) => ({ tag_number: b.tag_number.trim(), sex: b.sex, name: b.name.trim() || null })),
      })
      onDone()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="card form" onSubmit={submit}>
      <h3>Record birth</h3>
      <label>
        Birth date
        <input type="date" value={birthDate} min={cycle.heat_date} max={today()} onChange={(e) => setBirthDate(e.target.value)} required />
      </label>
      {babies.map((b, i) => (
        <div className="baby" key={i}>
          <span className="muted small">Newborn {i + 1}</span>
          <input placeholder="Tag number" value={b.tag_number} onChange={(e) => update(i, { tag_number: e.target.value })} required />
          <select value={b.sex} onChange={(e) => update(i, { sex: e.target.value as Sex })}>
            <option value="female">♀ Female</option>
            <option value="male">♂ Male</option>
          </select>
          <input placeholder="Name (optional)" value={b.name} onChange={(e) => update(i, { name: e.target.value })} />
          {babies.length > 1 && (
            <button type="button" className="btn-link danger" onClick={() => setBabies((bs) => bs.filter((_, j) => j !== i))}>
              Remove
            </button>
          )}
        </div>
      ))}
      {babies.length < 6 && (
        <button type="button" className="btn-link" onClick={() => setBabies((bs) => [...bs, { tag_number: '', sex: 'female', name: '' }])}>
          + Add another newborn (twins, triplets…)
        </button>
      )}
      <p className="muted small">
        Each newborn is added to the herd with dam #{cycle.female.tag_number}
        {cycle.male ? ` and sire #${cycle.male.tag_number}` : ''}.
      </p>
      <ErrorBox error={error} />
      <div className="actions">
        <button className="btn" disabled={busy}>Save birth</button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}

export default function BreedingPanel({ animal, onChange }: { animal: AnimalDetail; onChange: () => void }) {
  const [history, setHistory] = useState<Cycle[]>([])
  const [showBirth, setShowBirth] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const reload = () => {
    api.animalCycles(animal.id).then(setHistory)
    onChange()
  }

  useEffect(() => {
    api.animalCycles(animal.id).then(setHistory)
  }, [animal.id])

  const active = animal.active_cycle
  const isFemale = animal.sex === 'female'

  const closeCycle = async (status: 'failed' | 'closed') => {
    if (!active) return
    if (!confirm(status === 'failed' ? 'Mark this cycle as not taken?' : 'Close this cycle?')) return
    try {
      await api.closeCycle(active.id, { status })
      reload()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <div className="stack">
      {isFemale && active && !showBirth && (
        <div className="card">
          <div className="card-head">
            <h3>Current cycle</h3>
            <span className="muted small">heat {fmtDate(active.heat_date)}</span>
          </div>
          <Progress c={active} />
          <div className="kv">
            <span>Male</span> <AnimalChip a={active.male} />
            <span>Expected birth</span> <b>{fmtDate(active.expected_birth_date)}</b>
          </div>
          <ErrorBox error={error} />
          <div className="actions">
            <button className="btn" onClick={() => setShowBirth(true)}>Record birth</button>
            <button className="btn btn-ghost" onClick={() => closeCycle('failed')}>Didn't take</button>
          </div>
        </div>
      )}

      {isFemale && active && showBirth && (
        <BirthForm
          cycle={active}
          onCancel={() => setShowBirth(false)}
          onDone={() => {
            setShowBirth(false)
            reload()
          }}
        />
      )}

      {isFemale && !active && animal.status === 'alive' && <LogHeatForm animal={animal} onDone={reload} />}

      <div className="card">
        <h3>{isFemale ? 'Breeding history' : 'Matings as sire'}</h3>
        {history.filter((c) => c.id !== active?.id).length === 0 ? (
          <p className="muted">Nothing yet.</p>
        ) : (
          <ul className="history">
            {history
              .filter((c) => c.id !== active?.id)
              .map((c) => (
                <li key={c.id}>
                  <div>
                    <b>{fmtDate(c.heat_date)}</b> · <span className={`status status-${c.status}`}>{STATUS_TEXT[c.status]}</span>
                  </div>
                  <div className="muted small">
                    {isFemale ? <>with <AnimalChip a={c.male} /></> : <>female <AnimalChip a={c.female} /></>}
                    {c.birth_date && <> · born {fmtDate(c.birth_date)}</>}
                    {c.status === 'open' && <> · due {fmtDate(c.expected_birth_date)}</>}
                  </div>
                  {c.offspring.length > 0 && (
                    <div className="chips">
                      {c.offspring.map((o) => <AnimalChip key={o.id} a={o} />)}
                    </div>
                  )}
                </li>
              ))}
          </ul>
        )}
      </div>
    </div>
  )
}
