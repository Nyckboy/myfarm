import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { type Animal, type AnimalInput, api, avatar, label, today } from '../api'
import { ErrorBox } from '../components/ui'

const EMPTY: AnimalInput = {
  tag_number: '',
  name: null,
  species: 'sheep',
  breed: null,
  sex: 'female',
  birth_date: null,
  status: 'alive',
  notes: null,
  sire_id: null,
  dam_id: null,
}

// Suggestions only: players can type any breed they like.
const BREEDS = {
  sheep: ['Fluffy Cloud', 'Black Face', 'Merino', 'Suffolk', 'Dorper', 'Mountain'],
  goat: ['Pygmy', 'Nubian', 'Alpine', 'Boer', 'Snowy', 'Mountain'],
}

const text = (v: string) => (v.trim() === '' ? null : v)

/** Adopt a new animal, or edit one you already have. */
export default function AnimalForm() {
  const { id } = useParams()
  const editing = id !== undefined
  const navigate = useNavigate()
  const [form, setForm] = useState<AnimalInput>(EMPTY)
  const [candidates, setCandidates] = useState<Animal[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!editing) return
    api.getAnimal(Number(id)).then((a) => {
      const { tag_number, name, species, breed, sex, birth_date, status, notes, sire_id, dam_id } = a
      setForm({ tag_number, name, species, breed, sex, birth_date, status, notes, sire_id, dam_id })
    })
  }, [editing, id])

  // Possible parents: same species, any status (a retired animal can still be a parent).
  useEffect(() => {
    api.listAnimals({ species: form.species }).then((list) => setCandidates(list.filter((a) => String(a.id) !== id)))
  }, [form.species, id])

  const set = <K extends keyof AnimalInput>(k: K, v: AnimalInput[K]) => setForm((f) => ({ ...f, [k]: v }))

  const submit = async (e: React.SubmitEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const saved = editing ? await api.updateAnimal(Number(id), form) : await api.createAnimal(form)
      navigate(`/animals/${saved.id}`)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const dads = candidates.filter((a) => a.sex === 'male')
  const moms = candidates.filter((a) => a.sex === 'female')

  const submitLabel = editing ? 'Save changes' : 'Welcome to the barn! 🎉'

  return (
    <form className="panel form" onSubmit={submit}>
      <Link to={editing ? `/animals/${id}` : '/'} className="back">← Back</Link>
      <h2 className="panel-title">{editing ? `✏️ Edit #${form.tag_number}` : `${avatar(form.species)} Adopt an animal`}</h2>

      <div className="species-pick">
        {(['sheep', 'goat'] as const).map((s) => (
          <button
            type="button"
            key={s}
            className={form.species === s ? 'active' : ''}
            onClick={() => setForm((f) => ({ ...f, species: s, sire_id: null, dam_id: null }))}
          >
            <span>{avatar(s)}</span>{' '}
            {s === 'sheep' ? 'Sheep' : 'Goat'}
          </button>
        ))}
      </div>

      <div className="grid2">
        <label>
          <span>Number *</span>
          <input value={form.tag_number} onChange={(e) => set('tag_number', e.target.value)} required autoFocus={!editing} />
        </label>
        <label>
          <span>Name</span>
          <input value={form.name ?? ''} onChange={(e) => set('name', text(e.target.value))} placeholder="e.g. Biscuit" />
        </label>
        <label>
          <span>Girl or boy *</span>
          <select value={form.sex} onChange={(e) => set('sex', e.target.value as AnimalInput['sex'])}>
            <option value="female">♀ Girl</option>
            <option value="male">♂ Boy</option>
          </select>
        </label>
        <label>
          <span>Breed</span>
          <input list="breeds" value={form.breed ?? ''} onChange={(e) => set('breed', text(e.target.value))} />
          <datalist id="breeds">
            {BREEDS[form.species].map((b) => <option key={b} value={b} />)}
          </datalist>
        </label>
        <label>
          <span>Birthday</span>
          <input type="date" max={today()} value={form.birth_date ?? ''} onChange={(e) => set('birth_date', e.target.value || null)} />
        </label>
        {editing && (
          <label>
            <span>Where is it now?</span>
            <select value={form.status} onChange={(e) => set('status', e.target.value as AnimalInput['status'])}>
              <option value="alive">In the barn</option>
              <option value="sold">Sold at market</option>
              <option value="dead">Retired to the meadow</option>
            </select>
          </label>
        )}
        <label>
          <span>Dad</span>
          <select value={form.sire_id ?? ''} onChange={(e) => set('sire_id', e.target.value ? Number(e.target.value) : null)}>
            <option value="">Unknown</option>
            {dads.map((a) => <option key={a.id} value={a.id}>{label(a)}</option>)}
          </select>
        </label>
        <label>
          <span>Mom</span>
          <select value={form.dam_id ?? ''} onChange={(e) => set('dam_id', e.target.value ? Number(e.target.value) : null)}>
            <option value="">Unknown</option>
            {moms.map((a) => <option key={a.id} value={a.id}>{label(a)}</option>)}
          </select>
        </label>
      </div>

      <label>
        <span>Diary</span>
        <textarea rows={3} value={form.notes ?? ''} onChange={(e) => set('notes', text(e.target.value))} placeholder="Favourite snack, quirks…" />
      </label>

      <ErrorBox error={error} />
      <button className="btn" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
    </form>
  )
}
