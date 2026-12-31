import { useEffect, useState } from 'react'
import { type Animal, type AnimalDetail, type Cycle, type Sex, api, label, today, urgency } from '../api'
import { AnimalChip, ErrorBox, fmtDate } from './ui'

const STATUS_TEXT: Record<Cycle['status'], string> = {
  open: 'Expecting',
  birthed: 'Babies born',
  failed: 'No luck',
  closed: 'Ended',
}

function ArrivalText({ days }: Readonly<{ days: number }>) {
  if (days < 0) return <b className="hot">Babies any moment! 🎉</b>
  if (days === 0) return <b>Arriving today!</b>
  return <>babies in <b>{days}</b> days</>
}

function Countdown({ c }: Readonly<{ c: Cycle }>) {
  const total = c.days_since_heat + Math.max(c.days_until_birth ?? 0, 0)
  const pct = Math.min(100, Math.max(0, (c.days_since_heat / Math.max(total, 1)) * 100))
  const due = c.days_until_birth ?? 0
  return (
    <div className="countdown">
      <div className="egg-bar big">
        <span className={urgency(due)} style={{ width: `${pct}%` }} />
      </div>
      <div className="countdown-text">
        <span>Day <b>{c.days_since_heat}</b></span>
        <span><ArrivalText days={due} /></span>
      </div>
    </div>
  )
}

function StartPairingForm({ animal, onDone }: Readonly<{ animal: AnimalDetail; onDone: () => void }>) {
  const [partners, setPartners] = useState<Animal[]>([])
  const [partnerId, setPartnerId] = useState('')
  const [day, setDay] = useState(today())
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api.listAnimals({ species: animal.species, sex: 'male', status: 'alive' }).then(setPartners)
  }, [animal.species])

  const submit = async (e: React.SubmitEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      await api.startPairing(animal.id, { male_id: partnerId ? Number(partnerId) : null, heat_date: day, notes: notes || null })
      onDone()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="panel form" onSubmit={submit}>
      <h3>💕 Start a pairing</h3>
      <label>
        <span>Partner</span>
        <select value={partnerId} onChange={(e) => setPartnerId(e.target.value)}>
          <option value="">Mystery partner</option>
          {partners.map((m) => (
            <option key={m.id} value={m.id}>{label(m)}</option>
          ))}
        </select>
      </label>
      <label>
        <span>Pairing day</span>
        <input type="date" value={day} max={today()} onChange={(e) => setDay(e.target.value)} required />
      </label>
      <label>
        <span>Note</span>
        <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="optional" />
      </label>
      <ErrorBox error={error} />
      <button className="btn" disabled={busy}>Pair them up</button>
    </form>
  )
}

type Baby = { key: number; tag_number: string; sex: Sex; name: string }

const newBaby = (key: number): Baby => ({ key, tag_number: '', sex: 'female', name: '' })

function WelcomeBabiesForm({ pairing, onDone, onCancel }: Readonly<{ pairing: Cycle; onDone: () => void; onCancel: () => void }>) {
  const [day, setDay] = useState(today())
  const [babies, setBabies] = useState<Baby[]>([newBaby(0)])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const update = (key: number, patch: Partial<Baby>) => setBabies((bs) => bs.map((b) => (b.key === key ? { ...b, ...patch } : b)))
  const remove = (key: number) => setBabies((bs) => bs.filter((b) => b.key !== key))
  const addBaby = () => setBabies((bs) => [...bs, newBaby(Math.max(...bs.map((b) => b.key)) + 1)])

  const submit = async (e: React.SubmitEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      await api.welcomeBabies(pairing.id, {
        birth_date: day,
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
    <form className="panel form" onSubmit={submit}>
      <h3>🍼 Welcome the babies</h3>
      <label>
        <span>Birthday</span>
        <input type="date" value={day} min={pairing.heat_date} max={today()} onChange={(e) => setDay(e.target.value)} required />
      </label>
      {babies.map((b, i) => (
        <div className="baby" key={b.key}>
          <span className="muted small">Baby {i + 1}</span>
          <input placeholder="Number" value={b.tag_number} onChange={(e) => update(b.key, { tag_number: e.target.value })} required />
          <select value={b.sex} onChange={(e) => update(b.key, { sex: e.target.value as Sex })}>
            <option value="female">♀ Girl</option>
            <option value="male">♂ Boy</option>
          </select>
          <input placeholder="Name (optional)" value={b.name} onChange={(e) => update(b.key, { name: e.target.value })} />
          {babies.length > 1 && (
            <button type="button" className="btn-link danger" onClick={() => remove(b.key)}>
              Remove
            </button>
          )}
        </div>
      ))}
      {babies.length < 6 && (
        <button type="button" className="btn-link" onClick={addBaby}>
          + Another baby (twins! triplets!)
        </button>
      )}
      <p className="muted small">
        The babies join your barn with mom #{pairing.female.tag_number}
        {pairing.male ? ` and dad #${pairing.male.tag_number}` : ''} in their family tree.
      </p>
      <ErrorBox error={error} />
      <div className="actions">
        <button className="btn" disabled={busy}>Welcome them 🎉</button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Not yet</button>
      </div>
    </form>
  )
}

export default function PairingPanel({ animal, onChange }: Readonly<{ animal: AnimalDetail; onChange: () => void }>) {
  const [history, setHistory] = useState<Cycle[]>([])
  const [showBabies, setShowBabies] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const reload = () => {
    api.animalPairings(animal.id).then(setHistory)
    onChange()
  }

  useEffect(() => {
    api.animalPairings(animal.id).then(setHistory)
  }, [animal.id])

  const active = animal.active_cycle
  const isGirl = animal.sex === 'female'
  const past = history.filter((c) => c.id !== active?.id)

  const noLuck = async () => {
    if (!active) return
    if (!confirm('End this pairing with no babies?')) return
    try {
      await api.endPairing(active.id, { status: 'failed' })
      reload()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <div className="stack">
      {isGirl && active && !showBabies && (
        <div className="panel">
          <div className="panel-head">
            <h3>💕 Expecting</h3>
            <span className="muted small">paired {fmtDate(active.heat_date)}</span>
          </div>
          <Countdown c={active} />
          <div className="kv">
            <span>Partner</span> <AnimalChip a={active.male} empty="Mystery partner" />
            <span>Arrives</span> <b>{fmtDate(active.expected_birth_date)}</b>
          </div>
          <ErrorBox error={error} />
          <div className="actions">
            <button className="btn" onClick={() => setShowBabies(true)}>🍼 Babies are here!</button>
            <button className="btn btn-ghost" onClick={noLuck}>💔 No luck</button>
          </div>
        </div>
      )}

      {isGirl && active && showBabies && (
        <WelcomeBabiesForm
          pairing={active}
          onCancel={() => setShowBabies(false)}
          onDone={() => {
            setShowBabies(false)
            reload()
          }}
        />
      )}

      {isGirl && !active && animal.status === 'alive' && <StartPairingForm animal={animal} onDone={reload} />}

      <div className="panel">
        <h3>📜 {isGirl ? 'Pairing history' : 'Pairings as a dad'}</h3>
        {past.length === 0 ? (
          <p className="muted">Nothing yet.</p>
        ) : (
          <ul className="history">
            {past.map((c) => (
              <li key={c.id}>
                <div>
                  <b>{fmtDate(c.heat_date)}</b> · <span className={`status status-${c.status}`}>{STATUS_TEXT[c.status]}</span>
                </div>
                <div className="muted small">
                  with <AnimalChip a={isGirl ? c.male : c.female} empty="Mystery partner" />
                  {c.birth_date && <> · born {fmtDate(c.birth_date)}</>}
                  {c.status === 'open' && <> · arrives {fmtDate(c.expected_birth_date)}</>}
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
