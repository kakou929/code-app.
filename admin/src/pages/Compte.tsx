import { useState } from 'react'
import { api, telFr, ROLES, type Role } from '../api'
import { useAction, Msg, PageHead } from '../ui'
import type { PageProps } from '../App'

export default function Compte({ session }: PageProps) {
  const u = session.utilisateur
  const [actuel, setActuel] = useState('')
  const [nouveau, setNouveau] = useState('')
  const a = useAction()
  return (
    <>
      <PageHead trail={['Mon compte']} title="Mon compte" />
      <div className="grid2">
        <div className="card">
          <h2>{u.prenom} {u.nom}</h2>
          <p className="muted">Téléphone {telFr(u.telephone)}</p>
          <p><span className="badge b-yellow">{ROLES[u.role as Exclude<Role, 'eleve'>]?.nom}</span></p>
          <p className="muted">{ROLES[u.role as Exclude<Role, 'eleve'>]?.texte}</p>
        </div>
        <div className="card" style={{ display: 'grid', gap: 12 }}>
          <h2>Changer mon mot de passe</h2>
          <label>Mot de passe actuel<input id="actuel" type="password" autoComplete="current-password" value={actuel} onChange={(e) => setActuel(e.target.value)} /></label>
          <label>Nouveau mot de passe (8 caractères au moins)<input id="nouveauMdp" type="password" autoComplete="new-password" value={nouveau} onChange={(e) => setNouveau(e.target.value)} /></label>
          <Msg msg={a.msg} />
          <button className="btn primary" style={{ justifySelf: 'start' }} disabled={a.busy || !actuel || nouveau.length < 8} onClick={async () => { if (await a.run(() => api('/moi/mot-de-passe', 'POST', { actuel, nouveau }), 'Mot de passe changé.')) { setActuel(''); setNouveau('') } }}>Enregistrer</button>
        </div>
      </div>
    </>
  )
}
