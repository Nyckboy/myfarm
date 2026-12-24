import { NavLink, Route, Routes } from 'react-router-dom'
import AnimalForm from './pages/AnimalForm'
import AnimalPage from './pages/AnimalPage'
import Births from './pages/Births'
import Herd from './pages/Herd'

export default function App() {
  return (
    <div className="shell">
      <header className="topbar">
        <NavLink to="/" className="brand">
          <img src="/favicon.svg" alt="" width={28} height={28} />
          MyFarm
        </NavLink>
        <nav>
          <NavLink to="/" end>Herd</NavLink>
          <NavLink to="/births">Births</NavLink>
          <NavLink to="/animals/new" className="btn btn-small">+ Animal</NavLink>
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Herd />} />
          <Route path="/births" element={<Births />} />
          <Route path="/animals/new" element={<AnimalForm />} />
          <Route path="/animals/:id" element={<AnimalPage />} />
          <Route path="/animals/:id/edit" element={<AnimalForm />} />
          <Route path="*" element={<p className="muted">Page not found.</p>} />
        </Routes>
      </main>
    </div>
  )
}
