import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { Animal, AnimalInput } from '../api'
import { api, label, today } from '../api'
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

const BREEDS = {
  sheep: ['Sardi', 'Timahdite', 'Boujaâd', 'Béni Guil', "D'man", 'Najdi', 'Naeimi'],
  goat: ['Draa', 'Noire de l’Atlas', 'Barcha', 'Alpine', 'Saanen'],
}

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

  // Possible parents: same species, any status (a dead ram can still be a sire).
  useEffect(() => {
    api.listAnimals({ species: form.species }).then((list) => setCandidates(list.filter((a) => String(a.id) !== id)))
  }, [form.species, id])

  const set = <K extends keyof AnimalInput>(k: K, v: AnimalInput[K]) => setForm((f) => ({ ...f, [k]: v }))
  const text = (v: string) => (v.trim() === '' ? null : v)

  const submit = async (e: React.FormEvent) => {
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

  const sires = candidates.filter((a) => a.sex === 'male')
  const dams = candidates.filter((a) => a.sex === 'female')

  return (
    <form className="card form" onSubmit={submit}>
      <Link to={editing ? `/animals/${id}` : '/'} className="back">← Back</Link>
      <h2>{editing ? `Edit #${form.tag_number}` : 'New animal'}</h2>

      <div className="grid2">
        <label>
          Ear tag number *
          <input value={form.tag_number} onChange={(e) => set('tag_number', e.target.value)} required autoFocus={!editing} />
        </label>
        <label>
          Name
          <input value={form.name ?? ''} onChange={(e) => set('name', text(e.target.value))} placeholder="optional" />
        </label>
        <label>
          Species *
          <select
            value={form.species}
            onChange={(e) => setForm((f) => ({ ...f, species: e.target.value as AnimalInput['species'], sire_id: null, dam_id: null }))}
          >
            <option value="sheep">Sheep</option>
            <option value="goat">Goat</option>
          </select>
        </label>
        <label>
          Sex *
          <select value={form.sex} onChange={(e) => set('sex', e.target.value as AnimalInput['sex'])}>
            <option value="female">♀ Female</option>
            <option value="male">♂ Male</option>
          </select>
        </label>
        <label>
          Breed
          <input list="breeds" value={form.breed ?? ''} onChange={(e) => set('breed', text(e.target.value))} />
          <datalist id="breeds">
            {BREEDS[form.species].map((b) => <option key={b} value={b} />)}
          </datalist>
        </label>
        <label>
          Birth date
          <input type="date" max={today()} value={form.birth_date ?? ''} onChange={(e) => set('birth_date', e.target.value || null)} />
        </label>
        <label>
          Sire (father)
          <select value={form.sire_id ?? ''} onChange={(e) => set('sire_id', e.target.value ? Number(e.target.value) : null)}>
            <option value="">Unknown</option>
            {sires.map((a) => <option key={a.id} value={a.id}>{label(a)}</option>)}
          </select>
        </label>
        <label>
          Dam (mother)
          <select value={form.dam_id ?? ''} onChange={(e) => set('dam_id', e.target.value ? Number(e.target.value) : null)}>
            <option value="">Unknown</option>
            {dams.map((a) => <option key={a.id} value={a.id}>{label(a)}</option>)}
          </select>
        </label>
        {editing && (
          <label>
            Status
            <select value={form.status} onChange={(e) => set('status', e.target.value as AnimalInput['status'])}>
              <option value="alive">In herd</option>
              <option value="sold">Sold</option>
              <option value="dead">Dead</option>
            </select>
          </label>
        )}
      </div>

      <label>
        Notes
        <textarea rows={3} value={form.notes ?? ''} onChange={(e) => set('notes', text(e.target.value))} />
      </label>

      <ErrorBox error={error} />
      <button className="btn" disabled={busy}>{editing ? 'Save changes' : 'Add to herd'}</button>
    </form>
  )
}
