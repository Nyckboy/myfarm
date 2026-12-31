export type Sex = 'male' | 'female'
export type Species = 'sheep' | 'goat'
export type AnimalStatus = 'alive' | 'sold' | 'dead'
export type CycleStatus = 'open' | 'birthed' | 'failed' | 'closed'

export interface AnimalRef {
  id: number
  tag_number: string
  name: string | null
  sex: Sex
  breed: string | null
  species: Species
}

export interface AnimalInput {
  tag_number: string
  name: string | null
  species: Species
  breed: string | null
  sex: Sex
  birth_date: string | null
  status: AnimalStatus
  notes: string | null
  sire_id: number | null
  dam_id: number | null
}

export interface Animal extends AnimalInput {
  id: number
  age_months: number | null
  sire: AnimalRef | null
  dam: AnimalRef | null
}

export interface Cycle {
  id: number
  female: AnimalRef
  male: AnimalRef | null
  heat_date: string
  expected_birth_date: string
  status: CycleStatus
  birth_date: string | null
  notes: string | null
  days_since_heat: number
  days_until_birth: number | null
  offspring: AnimalRef[]
}

export interface AnimalDetail extends Animal {
  children: AnimalRef[]
  active_cycle: Cycle | null
}

export interface PedigreeNode {
  id: number
  tag_number: string
  name: string | null
  sex: Sex
  breed: string | null
  sire: PedigreeNode | null
  dam: PedigreeNode | null
}

export interface Stats {
  total: number
  females: number
  males: number
  open_cycles: number
  due_in_14_days: number
  overdue: number
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
  if (!res.ok) {
    let msg = res.statusText
    try {
      const body = await res.json()
      msg = typeof body.detail === 'string' ? body.detail : body.detail?.[0]?.msg ?? msg
    } catch {
      /* not JSON */
    }
    throw new ApiError(res.status, msg)
  }
  return res.status === 204 ? (undefined as T) : res.json()
}

const qs = (params: Record<string, string | undefined>) => {
  const p = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => v && p.set(k, v))
  const s = p.toString()
  return s ? `?${s}` : ''
}

export const api = {
  listAnimals: (params: { q?: string; species?: string; sex?: string; status?: string } = {}) =>
    request<Animal[]>(`/animals${qs(params)}`),
  byTag: (tag: string) => request<Animal>(`/animals/by-tag/${encodeURIComponent(tag)}`),
  getAnimal: (id: number) => request<AnimalDetail>(`/animals/${id}`),
  createAnimal: (body: AnimalInput) => request<Animal>('/animals', { method: 'POST', body: JSON.stringify(body) }),
  updateAnimal: (id: number, body: Partial<AnimalInput>) =>
    request<Animal>(`/animals/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteAnimal: (id: number) => request<void>(`/animals/${id}`, { method: 'DELETE' }),
  pedigree: (id: number, depth = 3) => request<PedigreeNode>(`/animals/${id}/pedigree?depth=${depth}`),
  animalPairings: (id: number) => request<Cycle[]>(`/animals/${id}/cycles`),

  startPairing: (femaleId: number, body: { male_id: number | null; heat_date: string; notes?: string | null }) =>
    request<Cycle>(`/animals/${femaleId}/cycles`, { method: 'POST', body: JSON.stringify(body) }),
  welcomeBabies: (cycleId: number, body: { birth_date: string; offspring: { tag_number: string; sex: Sex; name?: string | null }[] }) =>
    request<Cycle>(`/cycles/${cycleId}/birth`, { method: 'POST', body: JSON.stringify(body) }),
  endPairing: (cycleId: number, body: { status: 'failed' | 'closed'; notes?: string | null }) =>
    request<Cycle>(`/cycles/${cycleId}/close`, { method: 'POST', body: JSON.stringify(body) }),
  deletePairing: (cycleId: number) => request<void>(`/cycles/${cycleId}`, { method: 'DELETE' }),
  listPairings: (status: CycleStatus | '' = 'open') => request<Cycle[]>(`/cycles${qs({ status })}`),
  stats: () => request<Stats>('/stats'),
}

export const today = () => new Date().toISOString().slice(0, 10)

export const label = (a: { tag_number: string; name: string | null }) =>
  a.name ? `#${a.tag_number} · ${a.name}` : `#${a.tag_number}`

export const formatAge = (months: number | null) => {
  if (months === null) return '—'
  if (months < 12) return `${months} mo`
  const y = Math.floor(months / 12)
  const m = months % 12
  return m ? `${y} y ${m} mo` : `${y} y`
}

/** Game level grows with age: one level every 3 months, capped at 50. */
export const level = (months: number | null) => (months === null ? 1 : Math.min(50, Math.floor(months / 3) + 1))

/** The animal's name, or "Sheep #12" when it has none. */
export const displayName = (a: { tag_number: string; name: string | null; species: Species }) => {
  const kind = a.species === 'sheep' ? 'Sheep' : 'Goat'
  return a.name ?? `${kind} #${a.tag_number}`
}

/** CSS class for a countdown: late, soon, or nothing special. */
export const urgency = (daysLeft: number) => {
  if (daysLeft < 0) return 'hot'
  return daysLeft <= 14 ? 'warm' : ''
}

export const avatar = (species: Species) => (species === 'sheep' ? '🐑' : '🐐')

export const STATUS_LABEL: Record<AnimalStatus, string> = {
  alive: 'In the barn',
  sold: 'Sold at market',
  dead: 'Retired to the meadow',
}
