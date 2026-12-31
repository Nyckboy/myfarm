import { Link } from 'react-router-dom'
import type { PedigreeNode } from '../api'
import { SexIcon } from './ui'

/** Family tree, left to right: the animal, then dad and mom, then grandparents. */
function Node({ n, relation }: Readonly<{ n: PedigreeNode | null; relation: string }>) {
  if (!n) {
    return (
      <div className="ped-branch">
        <div className="ped-card ped-empty">
          <small>{relation}</small>
          <span>???</span>
        </div>
      </div>
    )
  }
  const hasParents = n.sire || n.dam
  return (
    <div className="ped-branch">
      <Link to={`/animals/${n.id}`} className={`ped-card ped-${n.sex}`}>
        <small>{relation}</small>
        <span>
          <SexIcon sex={n.sex} /> #{n.tag_number}
        </span>
        {n.name && <em>{n.name}</em>}
      </Link>
      {hasParents && (
        <div className="ped-parents">
          <Node n={n.sire} relation="Dad" />
          <Node n={n.dam} relation="Mom" />
        </div>
      )}
    </div>
  )
}

export default function Pedigree({ root }: Readonly<{ root: PedigreeNode }>) {
  return (
    <div className="pedigree">
      <Node n={root} relation="⭐ This one" />
    </div>
  )
}
