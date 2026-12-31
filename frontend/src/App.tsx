import { Link, NavLink, Route, Routes } from 'react-router-dom'
import AnimalForm from './pages/AnimalForm'
import AnimalPage from './pages/AnimalPage'
import Barn from './pages/Barn'
import Nursery from './pages/Nursery'

export default function App() {
  return (
    <div className="world">
      <div className="sky" aria-hidden>
        <span className="cloud c1" />
        <span className="cloud c2" />
        <span className="sun" />
      </div>
      <div className="shell">
        <header className="topbar">
          <NavLink to="/" className="brand">
            <img src="/favicon.svg" alt="" width={36} height={36} />
            <span>
              MyFarm{' '}
              <small>a cozy breeding game</small>
            </span>
          </NavLink>
          <nav>
            <NavLink to="/" end>🏠 Barn</NavLink>
            <NavLink to="/nursery">🍼 Nursery</NavLink>
            <NavLink to="/animals/new" className="btn btn-small">+ Adopt</NavLink>
          </nav>
        </header>
        <main>
          <Routes>
            <Route path="/" element={<Barn />} />
            <Route path="/nursery" element={<Nursery />} />
            <Route path="/animals/new" element={<AnimalForm />} />
            <Route path="/animals/:id" element={<AnimalPage />} />
            <Route path="/animals/:id/edit" element={<AnimalForm />} />
            <Route path="*" element={<p className="empty">🌾 Nothing grows here. <Link to="/">Back to the barn</Link></p>} />
          </Routes>
        </main>
      </div>
      <div className="grass" aria-hidden />
    </div>
  )
}
