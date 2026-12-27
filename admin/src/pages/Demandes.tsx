import { useState } from 'react'
import { Check, Phone, X } from 'lucide-react'
import { api, dateFr, dateHeure, telFr, type Demande } from '../api'
import { useLoad, useAction, Loading, Err, Msg, Statut, Modal } from '../ui'

const FILTRES = [['nouvelle', 'À traiter'], ['confirmee', 'Confirmées'], ['refusee', 'Refusées'], ['annulee', 'Annulées'], ['', 'Toutes']] as const

export default function Demandes() {
  const { data, error, reload } = useLoad<Demande[]>('/gestion/demandes')
  const [filtre, setFiltre] = useState<string>('nouvelle')
  const [ouverte, setOuverte] = useState<{ d: Demande; statut: 'confirmee' | 'refusee' } | null>(null)
  if (error) return <Err e={error} retry={reload} />
  if (!data) return <Loading />
  const list = data.filter((d) => !filtre || d.statut === filtre)
  return (
    <>
      <h1>Demandes des élèves</h1>
      <div className="chips">
        {FILTRES.map(([k, l]) => <button key={k} className={`chip${filtre === k ? ' on' : ''}`} onClick={() => setFiltre(k)}>{l} ({data.filter((d) => !k || d.statut === k).length})</button>)}
      </div>
      {list.length === 0 ? <div className="card empty">Aucune demande ici.</div> : null}
      <div className="grid2">
        {list.map((d) => (
          <div key={d.id} className="card" style={{ display: 'grid', gap: 8 }}>
            <div className="row between"><b>{d.type === 'inscription' ? 'Inscription' : d.type === 'vehicule' ? 'Commande de véhicule' : 'Leçon de conduite'}</b><Statut s={d.statut} /></div>
            <div>{d.eleve ? `${d.eleve.prenom} ${d.eleve.nom}` : 'Élève supprimé'} <span className="muted">· <Phone size={13} style={{ verticalAlign: '-2px' }} /> {telFr(d.eleve?.telephone)}</span></div>
            <div className="muted">{d.autoEcole}{d.offre ? ` · ${d.offre}` : ''}</div>
            <div>Souhaité le <b>{dateFr(d.date)}</b> à <b>{d.creneau}</b></div>
            {d.type === 'vehicule' ? <div>{d.boite === 'automatique' ? 'Boîte automatique' : 'Boîte manuelle'} · {d.duree} h · {d.lieu ? <>Prise en charge : <b>{d.lieu}</b></> : "Départ de l'auto-école"}</div> : null}
            {d.message ? <div className="muted">« {d.message} »</div> : null}
            {d.reponse ? <div>Réponse envoyée : {d.reponse}</div> : null}
            <div className="muted" style={{ fontSize: 13 }}>Reçue le {dateHeure(d.creeLe)}</div>
            {d.statut === 'nouvelle' ? (
              <div className="row">
                <button className="btn accent" onClick={() => setOuverte({ d, statut: 'confirmee' })}><Check size={16} /> Confirmer</button>
                <button className="btn danger" onClick={() => setOuverte({ d, statut: 'refusee' })}><X size={16} /> Refuser</button>
              </div>
            ) : null}
          </div>
        ))}
      </div>
      {ouverte ? <Repondre {...ouverte} onClose={() => setOuverte(null)} onDone={() => { setOuverte(null); reload() }} /> : null}
    </>
  )
}

function Repondre({ d, statut, onClose, onDone }: { d: Demande; statut: 'confirmee' | 'refusee'; onClose: () => void; onDone: () => void }) {
  const [reponse, setReponse] = useState(statut === 'confirmee' ? `Rendez-vous confirmé le ${dateFr(d.date)} à ${d.creneau}.` : '')
  const a = useAction()
  return (
    <Modal title={statut === 'confirmee' ? 'Confirmer la demande' : 'Refuser la demande'} onClose={onClose}>
      <p className="muted">L'élève verra votre réponse dans l'appli, dans « Mes demandes ».</p>
      <label>Réponse à l'élève<textarea id="reponse" rows={3} value={reponse} onChange={(e) => setReponse(e.target.value)} placeholder={statut === 'refusee' ? 'Ex. ce créneau est complet, proposez-en un autre.' : ''} /></label>
      <Msg msg={a.msg} />
      <div className="row" style={{ marginTop: 14 }}>
        <button className={`btn ${statut === 'confirmee' ? 'accent' : 'danger'}`} disabled={a.busy} onClick={async () => { if (await a.run(() => api(`/gestion/demandes/${d.id}`, 'PATCH', { statut, reponse }))) onDone() }}>
          {statut === 'confirmee' ? 'Confirmer' : 'Refuser'}
        </button>
        <button className="btn" onClick={onClose}>Annuler</button>
      </div>
    </Modal>
  )
}
