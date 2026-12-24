import { Link } from 'react-router-dom'
import type { PedigreeNode } from '../api'
import { SexIcon } from './ui'

/** Classic left-to-right pedigree: animal → parents → grandparents → … */
function Node({ n, role }: { n: PedigreeNode | null; role: string }) {
  if (!n) {
    return (
      <div className="ped-branch">
        <div className="ped-card ped-empty">
          <small>{role}</small>
          <span>Unknown</span>
        </div>
      </div>
    )
  }
  const hasParents = n.sire || n.dam
  return (
    <div className="ped-branch">
      <Link to={`/animals/${n.id}`} className={`ped-card ped-${n.sex}`}>
        <small>{role}</small>
        <span>
          <SexIcon sex={n.sex} /> #{n.tag_number}
        </span>
        {n.name && <em>{n.name}</em>}
      </Link>
      {hasParents && (
        <div className="ped-parents">
          <Node n={n.sire} role="Sire" />
          <Node n={n.dam} role="Dam" />
        </div>
      )}
    </div>
  )
}

export default function Pedigree({ root }: { root: PedigreeNode }) {
  return (
    <div className="pedigree">
      <Node n={root} role="This animal" />
    </div>
  )
}
