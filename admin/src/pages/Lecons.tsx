// Leçons avec un moniteur : chaque demande d'un élève arrive ici d'abord. L'équipe la valide (en gardant
// le moniteur choisi ou en en choisissant un autre) ou la refuse ; le moniteur ne la voit qu'après validation.
import { useState } from 'react'
import { Check, X } from 'lucide-react'
import { api, dateHeure, type Moniteur } from '../api'
import { useLoad, Loading, Err, Table, Msg, PageHead, Modal } from '../ui'

export type LeconAdmin = {
  id: string; date: string; heure: string; duree: number; lieu: string; prix: number; statut: string; par: string; creeLe: string
  refuseePar: string | null; motif: string; valideePar: string | null; valideeLe: string | null; commentaire: string
  avis: { note: number; texte?: string } | null; annuleePar: string | null
  eleve: { id: string; prenom: string; nom: string; telephone: string } | null
  moniteur: { id: string; prenom: string; nom: string; numero: string; telephone: string | null } | null
  autoEcole: string
}

const LIBELLES: Record<string, [string, string]> = {
  a_valider: ['À valider', 'b-yellow'], demandee: ['Chez le moniteur', 'b-blue'], acceptee: ['Confirmée', 'b-green'],
  refusee: ['Refusée', 'b-red'], annulee: ['Annulée', 'b-gray'], faite: ['Faite', 'b-green'],
}
const Etat = ({ l }: { l: LeconAdmin }) => {
  const [t, c] = LIBELLES[l.statut] ?? [l.statut, 'b-gray']
  const qui = l.statut === 'refusee' ? (l.refuseePar === 'admin' ? ' par l\'équipe' : ' par le moniteur') : l.statut === 'annulee' && l.annuleePar === 'eleve' ? ' par l\'élève' : ''
  return <span className={`badge ${c}`}>{t}{qui}</span>
}
const jour = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`

export default function Lecons() {
  const { data, error, reload } = useLoad<LeconAdmin[]>('/gestion/lecons')
  const mons = useLoad<Moniteur[]>('/gestion/moniteurs')
  const [choix, setChoix] = useState<LeconAdmin | null>(null)
  const [refus, setRefus] = useState<LeconAdmin | null>(null)
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null)
  if (error) return <Err e={error} retry={reload} />
  if (!data) return <Loading />
  const aValider = data.filter((l) => l.statut === 'a_valider').length
  const fini = (text: string) => { setMsg({ text }); setChoix(null); setRefus(null); reload(); dispatchEvent(new Event('code:maj')) }
  return (
    <>
      <PageHead trail={['Conduite', 'Leçons avec un moniteur']} title="Leçons avec un moniteur" sub={aValider ? <><b>{aValider}</b> demande{aValider > 1 ? 's' : ''} à valider</> : 'Aucune demande en attente'} />
      <p className="muted" style={{ marginTop: -14, marginBottom: 20 }}>Chaque leçon demandée par un élève arrive d'abord ici, même quand il a choisi son moniteur. Le moniteur ne la voit qu'une fois validée. L'élève est prévenu dans les deux cas.</p>
      <Msg msg={msg} />
      <Table rows={data} search={(l) => `${l.eleve?.prenom} ${l.eleve?.nom} ${l.moniteur?.prenom} ${l.moniteur?.nom} ${l.lieu}`}
        filtres={[{ label: 'État', options: Object.entries(LIBELLES).map(([k, [t]]) => [k, t] as [string, string]), test: (l, v) => l.statut === v }]}
        empty="Les leçons demandées par les élèves apparaîtront ici." cols={[
          { h: 'Élève', c: (l) => l.eleve ? <><b>{l.eleve.prenom} {l.eleve.nom}</b><br /><span className="muted">{l.eleve.telephone}</span></> : '—' },
          { h: 'Moniteur', c: (l) => l.moniteur ? <>{l.moniteur.prenom} {l.moniteur.nom}<br /><span className="muted">n° {l.moniteur.numero}{l.autoEcole ? ` · ${l.autoEcole}` : ''}</span></> : '—' },
          { h: 'Leçon', c: (l) => <><b>{jour(l.date)} à {l.heure}</b><br /><span className="muted clamp">{l.lieu || 'Lieu non précisé'}</span></>, sort: (l) => l.date + l.heure },
          { h: 'État', c: (l) => <><Etat l={l} />{l.motif ? <div className="muted clamp" style={{ marginTop: 4 }}>{l.motif}</div> : null}{l.valideePar ? <div className="muted" style={{ marginTop: 4 }}>Validée par {l.valideePar}</div> : null}</> },
          { h: 'Demandée', c: (l) => <>{dateHeure(l.creeLe)}<br /><span className="muted">{l.par === 'moniteur' ? 'par le moniteur' : 'par l\'élève'}</span></>, sort: (l) => l.creeLe },
          { h: '', c: (l) => (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'stretch' }}>
              {l.statut === 'a_valider' ? <button className="btn accent" onClick={() => setChoix(l)}><Check size={15} /> Valider</button> : null}
              {['a_valider', 'demandee', 'acceptee'].includes(l.statut) ? <button className="btn" onClick={() => setRefus(l)}><X size={15} /> Refuser</button> : null}
            </div>
          ) },
        ]} />
      {choix ? <Valider l={choix} moniteurs={(mons.data ?? []).filter((m) => m.actif !== false)} onClose={() => setChoix(null)} onOk={fini} /> : null}
      {refus ? <Refuser l={refus} onClose={() => setRefus(null)} onOk={fini} /> : null}
    </>
  )
}

function Valider({ l, moniteurs, onClose, onOk }: { l: LeconAdmin; moniteurs: Moniteur[]; onClose: () => void; onOk: (t: string) => void }) {
  const [moniteurId, setMoniteurId] = useState(l.moniteur?.id ?? '')
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const m = moniteurs.find((x) => x.id === moniteurId)
  const envoyer = async () => {
    setBusy(true); setMsg(null)
    try { await api(`/gestion/lecons/${l.id}/valider`, 'POST', { moniteurId }); onOk(`Leçon validée : ${m ? `${m.prenom} ${m.nom}` : 'le moniteur'} la voit maintenant et l'élève est prévenu.`) }
    catch (e) { setMsg({ text: (e as Error).message, err: true }) } finally { setBusy(false) }
  }
  return (
    <Modal title="Valider la demande de leçon" onClose={onClose}>
      <p><b>{l.eleve?.prenom} {l.eleve?.nom}</b> · {jour(l.date)} à {l.heure}{l.lieu ? ` · ${l.lieu}` : ''}</p>
      <label>Moniteur qui reçoit la leçon
        <select value={moniteurId} onChange={(e) => setMoniteurId(e.target.value)}>
          {moniteurs.map((x) => <option key={x.id} value={x.id}>{x.prenom} {x.nom}{x.id === l.moniteur?.id ? ' (choisi par l\'élève)' : ''}</option>)}
        </select>
      </label>
      <p className="muted">Le moniteur verra la demande dans son appli et pourra la confirmer.</p>
      <Msg msg={msg} />
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <button className="btn" onClick={onClose}>Annuler</button>
        <button className="btn accent" disabled={busy || !moniteurId} onClick={envoyer}><Check size={16} /> Valider et transmettre</button>
      </div>
    </Modal>
  )
}

function Refuser({ l, onClose, onOk }: { l: LeconAdmin; onClose: () => void; onOk: (t: string) => void }) {
  const [motif, setMotif] = useState('')
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const envoyer = async () => {
    setBusy(true); setMsg(null)
    try { await api(`/gestion/lecons/${l.id}/refuser`, 'POST', { motif: motif || undefined }); onOk('Leçon refusée. L\'élève est prévenu.') }
    catch (e) { setMsg({ text: (e as Error).message, err: true }) } finally { setBusy(false) }
  }
  return (
    <Modal title="Refuser la leçon" onClose={onClose}>
      <p><b>{l.eleve?.prenom} {l.eleve?.nom}</b> · {jour(l.date)} à {l.heure}</p>
      <label>Raison pour l'élève (facultatif)<input maxLength={300} value={motif} onChange={(e) => setMotif(e.target.value)} placeholder="Par exemple : moniteur indisponible ce jour-là" /></label>
      <Msg msg={msg} />
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <button className="btn" onClick={onClose}>Annuler</button>
        <button className="btn danger" disabled={busy} onClick={envoyer}><X size={16} /> Refuser la leçon</button>
      </div>
    </Modal>
  )
}
