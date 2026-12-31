import { useState } from 'react'
import { Phone, MessageCircle } from 'lucide-react'
import { api, dateHeure, fcfa, telFr, type InscriptionPromo } from '../api'
import { useLoad, useAction, Loading, Err, Msg, Statut, Modal, PageHead } from '../ui'

const FILTRES = [['a_rappeler', 'À rappeler'], ['rappele', 'Rappelés'], ['inscrit', 'Inscrits'], ['annule', 'Annulés'], ['', 'Toutes']] as const
const ACTIONS: { statut: InscriptionPromo['statut']; label: string; cls: string }[] = [
  { statut: 'rappele', label: 'Rappelé', cls: 'btn' },
  { statut: 'inscrit', label: 'Inscrit', cls: 'btn accent' },
  { statut: 'annule', label: 'Annuler', cls: 'btn danger' },
]

/** Inscriptions à la promotion Code + conduite reçues depuis l'appli, sans compte élève. */
export default function Promo() {
  const { data, error, reload } = useLoad<InscriptionPromo[]>('/gestion/inscriptions-promo')
  const [filtre, setFiltre] = useState<string>('a_rappeler')
  const [ouverte, setOuverte] = useState<{ i: InscriptionPromo; statut: InscriptionPromo['statut'] } | null>(null)
  if (error) return <Err e={error} retry={reload} />
  if (!data) return <Loading />
  const list = data.filter((i) => !filtre || i.statut === filtre)
  return (
    <>
      <PageHead trail={['Inscriptions', 'Liste']} title="Inscriptions à la promotion" sub="Personnes inscrites depuis l'onglet Offres de l'appli. Appelez-les pour confirmer leur place et le paiement." />
      <div className="chips">
        {FILTRES.map(([k, l]) => <button key={k} className={`chip${filtre === k ? ' on' : ''}`} onClick={() => setFiltre(k)}>{l} ({data.filter((i) => !k || i.statut === k).length})</button>)}
      </div>
      {list.length === 0 ? <div className="card empty">Aucune inscription ici.</div> : null}
      <div className="grid2">
        {list.map((i) => {
          const num = i.telephone.replace(/\D/g, '')
          return (
            <div key={i.id} className="card" style={{ display: 'grid', gap: 8 }}>
              <div className="row between"><b>{i.prenom} {i.nom}</b><Statut s={i.statut} /></div>
              {i.eleveId ? <span className="badge b-green" style={{ justifySelf: 'start' }}>Compte élève Mondial Code</span> : null}
              <div className="muted">{i.offre} · {fcfa(i.prix)} · {i.commune}</div>
              <div className="row" style={{ gap: 8 }}>
                <a className="btn" href={`tel:+${num.startsWith('225') ? num : '225' + num}`}><Phone size={15} /> {telFr(i.telephone)}</a>
                <a className="btn" href={`https://wa.me/${num.startsWith('225') ? num : '225' + num}`} target="_blank" rel="noreferrer"><MessageCircle size={15} /> WhatsApp</a>
              </div>
              {i.message ? <div className="muted">« {i.message} »</div> : null}
              {i.note ? <div>Note : {i.note}</div> : null}
              <div className="muted" style={{ fontSize: 13 }}>Reçue le {dateHeure(i.creeLe)}</div>
              <div className="row" style={{ gap: 8 }}>
                {ACTIONS.filter((a) => a.statut !== i.statut).map((a) => <button key={a.statut} className={a.cls} onClick={() => setOuverte({ i, statut: a.statut })}>{a.label}</button>)}
              </div>
            </div>
          )
        })}
      </div>
      {ouverte ? <Changer {...ouverte} onClose={() => setOuverte(null)} onDone={() => { setOuverte(null); reload() }} /> : null}
    </>
  )
}

function Changer({ i, statut, onClose, onDone }: { i: InscriptionPromo; statut: InscriptionPromo['statut']; onClose: () => void; onDone: () => void }) {
  const [note, setNote] = useState(i.note ?? '')
  const a = useAction()
  const titre = statut === 'rappele' ? 'Marquer comme rappelé' : statut === 'inscrit' ? 'Marquer comme inscrit' : 'Annuler l\'inscription'
  return (
    <Modal title={titre} onClose={onClose}>
      <p className="muted">{i.prenom} {i.nom} · {telFr(i.telephone)}</p>
      <label>Note pour l'équipe (facultatif)<textarea id="note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex. vient lundi à l'agence" /></label>
      <Msg msg={a.msg} />
      <div className="row" style={{ marginTop: 14 }}>
        <button className={`btn ${statut === 'annule' ? 'danger' : 'accent'}`} disabled={a.busy} onClick={async () => { if (await a.run(() => api(`/gestion/inscriptions-promo/${i.id}`, 'PATCH', { statut, note }))) onDone() }}>Enregistrer</button>
        <button className="btn" onClick={onClose}>Retour</button>
      </div>
    </Modal>
  )
}
