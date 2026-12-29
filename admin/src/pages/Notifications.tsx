// Notifications envoyées aux élèves : elles apparaissent dans l'appli, onglet Profil.
import { useState } from 'react'
import { Eye, Send, Trash2 } from 'lucide-react'
import { api, dateHeure, TYPES_NOTIF, LIBELLE_NOTIF, type AutoEcole, type Eleve, type Notif } from '../api'
import { useLoad, useAction, Loading, Err, Msg, Modal, PageHead, Table, Confirm, ilYa } from '../ui'

export default function Notifications() {
  const { data, error, reload } = useLoad<Notif[]>('/gestion/notifications')
  const [nouvelle, setNouvelle] = useState(false)
  const [voir, setVoir] = useState<Notif | null>(null)
  if (error) return <Err e={error} retry={reload} />
  if (!data) return <Loading />
  return (
    <>
      <PageHead trail={['Notifications', 'Liste']} title="Notifications" sub="Les élèves les reçoivent dans l'appli, onglet Profil.">
        <button className="btn primary" onClick={() => setNouvelle(true)}><Send size={18} /> Envoyer une notification</button>
      </PageHead>
      <Table rows={data} onRow={setVoir} search={(n) => `${n.titre} ${n.message} ${n.destinataire}`} empty="Aucune notification envoyée"
        filtres={[{ label: 'Type', options: Object.entries(LIBELLE_NOTIF), test: (n, v) => n.type === v }, { label: 'Destinataire', options: [['tous', 'Tous les élèves'], ['ecole', 'Une auto-école'], ['eleve', 'Un élève']], test: (n, v) => n.cible === v }]}
        cols={[
          { h: 'Destinataire', c: (n) => n.destinataire, sort: (n) => n.destinataire },
          { h: 'Type', c: (n) => <span className="badge b-gray">{LIBELLE_NOTIF[n.type] ?? n.type}</span> },
          { h: 'Titre', c: (n) => <b>{n.titre}</b>, sort: (n) => n.titre },
          { h: 'Lue', c: (n) => <span className={n.destinataires && n.lues === n.destinataires ? 'ok-ico' : 'muted'}>{n.lues} / {n.destinataires}</span> },
          { h: 'Créée', c: (n) => <span title={dateHeure(n.creeLe)}>{ilYa(n.creeLe)}</span>, sort: (n) => n.creeLe },
          { h: ' ', c: (n) => <button className="btn lien gris" onClick={(e) => { e.stopPropagation(); setVoir(n) }}><Eye size={16} /> Voir</button> },
        ]} />
      {nouvelle ? <NouvelleNotif onClose={() => setNouvelle(false)} onOk={() => { setNouvelle(false); reload() }} /> : null}
      {voir ? <VoirNotif n={voir} onClose={() => setVoir(null)} onSupprime={() => { setVoir(null); reload() }} /> : null}
    </>
  )
}

function VoirNotif({ n, onClose, onSupprime }: { n: Notif; onClose: () => void; onSupprime: () => void }) {
  const [suppr, setSuppr] = useState(false)
  const { msg, run } = useAction()
  return (
    <Modal title={n.titre} onClose={onClose}>
      <p style={{ whiteSpace: 'pre-wrap', marginTop: 0 }}>{n.message}</p>
      <p className="muted">{LIBELLE_NOTIF[n.type] ?? n.type} · {n.destinataire} · envoyée le {dateHeure(n.creeLe)} par {n.parNom} · lue par {n.lues} sur {n.destinataires}</p>
      <Msg msg={msg} />
      <button className="btn danger" onClick={() => setSuppr(true)}><Trash2 size={15} /> Retirer de l'appli</button>
      {suppr ? <Confirm title="Retirer cette notification ?" text="Les élèves ne la verront plus dans l'appli." confirm="Retirer" danger onClose={() => setSuppr(false)} onOk={() => run(async () => { await api(`/gestion/notifications/${n.id}`, 'DELETE'); onSupprime() })} /> : null}
    </Modal>
  )
}

function NouvelleNotif({ onClose, onOk }: { onClose: () => void; onOk: () => void }) {
  const ecoles = useLoad<AutoEcole[]>('/gestion/auto-ecoles')
  const eleves = useLoad<Eleve[]>('/gestion/eleves')
  const [titre, setTitre] = useState('')
  const [message, setMessage] = useState('')
  const [type, setType] = useState('general')
  const [cible, setCible] = useState<'tous' | 'ecole' | 'eleve'>('tous')
  const [autoEcoleId, setEcole] = useState('')
  const [eleveId, setEleve] = useState('')
  const { busy, msg, run } = useAction()
  const ok = titre.trim() && message.trim() && (cible === 'tous' || (cible === 'ecole' && autoEcoleId) || (cible === 'eleve' && eleveId))
  const nb = cible === 'tous' ? eleves.data?.length : cible === 'ecole' ? eleves.data?.filter((e) => e.autoEcoleId === autoEcoleId).length : eleveId ? 1 : 0
  return (
    <Modal title="Envoyer une notification" onClose={onClose}>
      <div style={{ display: 'grid', gap: 14 }}>
        <div className="form">
          <label>Destinataires<select value={cible} onChange={(e) => setCible(e.target.value as typeof cible)}><option value="tous">Tous les élèves</option><option value="ecole">Les élèves d'une auto-école</option><option value="eleve">Un élève</option></select></label>
          <label>Type<select value={type} onChange={(e) => setType(e.target.value)}>{Object.entries(TYPES_NOTIF).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        </div>
        {cible === 'ecole' ? <label>Auto-école<select value={autoEcoleId} onChange={(e) => setEcole(e.target.value)}><option value="">Choisir…</option>{ecoles.data?.map((a) => <option key={a.id} value={a.id}>{a.nom}</option>)}</select></label> : null}
        {cible === 'eleve' ? <label>Élève<select value={eleveId} onChange={(e) => setEleve(e.target.value)}><option value="">Choisir…</option>{eleves.data?.map((e) => <option key={e.id} value={e.id}>{e.prenom} {e.nom}</option>)}</select></label> : null}
        <label>Titre<input value={titre} onChange={(e) => setTitre(e.target.value)} maxLength={80} placeholder="Ex. Nouvelle série disponible" /></label>
        <label>Message<textarea rows={4} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={600} /></label>
        <Msg msg={msg} />
        <div className="row">
          <button className="btn primary" disabled={busy || !ok} onClick={() => run(async () => { await api('/gestion/notifications', 'POST', { titre, message, type, cible, ...(cible === 'ecole' ? { autoEcoleId } : {}), ...(cible === 'eleve' ? { eleveId } : {}) }); onOk() })}>
            <Send size={16} /> Envoyer{nb != null ? ` à ${nb} élève${nb > 1 ? 's' : ''}` : ''}
          </button>
          <button className="btn" onClick={onClose}>Annuler</button>
        </div>
      </div>
    </Modal>
  )
}
