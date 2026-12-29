// Paiements des élèves : formules choisies dans l'appli, versements enregistrés, reçus PDF.
// Enregistrer un versement crée le reçu et ouvre l'accès illimité de l'élève dans l'appli.
import { useState } from 'react'
import { FileDown, Plus, Check, X } from 'lucide-react'
import { api, dateFr, fcfa, telFr, MOYENS, type Commande, type Declaration } from '../api'
import { useLoad, Loading, Err, Table, Modal, Msg, PageHead } from '../ui'
import { recu } from '../pdf'

const STATUT: Record<Commande['statut'], [string, string]> = { en_attente: ['En attente', 'b-yellow'], en_cours: ['En cours', 'b-blue'], payee: ['Payée', 'b-green'] }

export default function Paiements() {
  const { data, error, reload } = useLoad<Commande[]>('/gestion/paiements')
  const [fiche, setFiche] = useState<Commande | null>(null)
  if (error) return <Err e={error} retry={reload} />
  if (!data) return <Loading />
  const encaisse = data.reduce((s, c) => s + c.paye, 0)
  const attendu = data.reduce((s, c) => s + c.reste, 0)
  const ouverte = fiche ? data.find((c) => c.id === fiche.id) ?? fiche : null
  return (
    <>
      <PageHead trail={['Paiements', 'Liste']} title="Paiements et reçus" sub={<>Encaissé : <b>{fcfa(encaisse)}</b> · Reste à encaisser : <b>{fcfa(attendu)}</b></>} />
      <p className="muted" style={{ marginTop: -14, marginBottom: 20 }}>Quand un élève a payé, enregistrez le versement : son reçu est créé, il reçoit une notification avec le reste à payer, et son accès illimité s'ouvre dans l'appli.</p>
      <EnLigne />
      <Declarations onDone={reload} />
      <Table rows={data} onRow={setFiche} search={(c) => `${c.eleveNom} ${c.eleveTelephone} ${c.formule}`} filtres={[{ label: 'Statut', options: [['en_attente', 'En attente'], ['en_cours', 'En cours'], ['payee', 'Payée']], test: (c, v) => c.statut === v }]} empty="Les formules choisies par les élèves dans l'appli apparaîtront ici." cols={[
        { h: 'Élève', c: (c) => <><b>{c.eleveNom}</b><div className="muted" style={{ fontSize: 13 }}>{telFr(c.eleveTelephone)}</div></> },
        { h: 'Formule', c: (c) => <>{c.formule}<div className="muted" style={{ fontSize: 13 }}>{c.mode === '3x' ? `En ${c.echeancier.length} fois` : 'En une fois'}</div></> },
        { h: 'Payé', c: (c) => `${fcfa(c.paye)} / ${fcfa(c.total)}` },
        { h: 'Prochain versement', c: (c) => (c.reste > 0 ? fcfa(c.prochain) : '—') },
        { h: 'État', c: (c) => <span className={`badge ${STATUT[c.statut][1]}`}>{STATUT[c.statut][0]}</span> },
      ]} />
      {ouverte ? <FicheCommande c={ouverte} onClose={() => setFiche(null)} onDone={reload} /> : null}
    </>
  )
}

function FicheCommande({ c, onClose, onDone }: { c: Commande; onClose: () => void; onDone: () => void }) {
  const [montant, setMontant] = useState(String(c.prochain || c.reste))
  const [moyen, setMoyen] = useState('Wave')
  const [ref, setRef] = useState('')
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const enregistrer = async () => {
    setBusy(true); setMsg(null)
    try {
      const r = await api<{ commande: Commande; versement: Commande['versements'][number] }>(`/gestion/paiements/${c.id}/versements`, 'POST', { montant: Number(montant), moyen, reference: ref || undefined })
      setMsg({ text: `Versement enregistré : reçu ${r.versement.recu}. L'élève a maintenant un accès illimité.` })
      setRef('')
      setMontant(String(r.commande.prochain || r.commande.reste))
      onDone()
    } catch (e) { setMsg({ text: (e as Error).message, err: true }) } finally { setBusy(false) }
  }
  return (
    <Modal title={`${c.eleveNom} · ${c.formule}`} onClose={onClose}>
      <p className="muted">Téléphone : {telFr(c.eleveTelephone)} · choisie le {dateFr(c.creeLe)} · {c.mode === '3x' ? `en ${c.echeancier.length} fois (${c.echeancier.map(fcfa).join(' + ')})` : 'en une fois'}</p>
      <div className="stats" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
        {[['Total', fcfa(c.total)], ['Payé', fcfa(c.paye)], ['Reste', fcfa(c.reste)]].map(([l, v]) => <div key={l} className="card stat" style={{ padding: 14 }}><div className="label">{l}</div><div className="value" style={{ fontSize: 20 }}>{v}</div></div>)}
      </div>
      <h3 style={{ margin: '16px 0 8px' }}>Reçus</h3>
      {c.versements.length === 0 ? <p className="muted">Aucun versement enregistré.</p> : (
        <div style={{ display: 'grid', gap: 8 }}>
          {c.versements.map((v) => (
            <div key={v.recu} className="row between card" style={{ padding: 12 }}>
              <div><b>{v.recu}</b> · {fcfa(v.montant)}<div className="muted" style={{ fontSize: 13 }}>{v.moyen}{v.reference ? ` · réf. ${v.reference}` : ''} · {dateFr(v.le)}</div></div>
              <button className="btn" onClick={() => recu(c, v)}><FileDown size={16} /> Reçu PDF</button>
            </div>
          ))}
        </div>
      )}
      {c.reste > 0 ? (
        <>
          <h3 style={{ margin: '16px 0 8px' }}>Enregistrer un versement</h3>
          <div style={{ display: 'grid', gap: 10, gridTemplateColumns: '1fr 1fr' }}>
            <label>Montant (FCFA)<input id="montant" inputMode="numeric" value={montant} onChange={(e) => setMontant(e.target.value.replace(/\D/g, ''))} /></label>
            <label>Moyen de paiement<select id="moyen" value={moyen} onChange={(e) => setMoyen(e.target.value)}>{MOYENS.map((m) => <option key={m}>{m}</option>)}</select></label>
            <label style={{ gridColumn: '1 / -1' }}>Référence de la transaction (facultatif)<input id="reference" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Numéro de transaction Wave, Orange Money…" /></label>
          </div>
          <Msg msg={msg} />
          <button className="btn accent" style={{ marginTop: 12 }} disabled={busy || !Number(montant)} onClick={enregistrer}><Plus size={16} /> Enregistrer {montant ? fcfa(Number(montant)) : ''}</button>
        </>
      ) : <><Msg msg={msg} /><p className="muted">Formule entièrement payée.</p></>}
    </Modal>
  )
}

/** Paiements Wave et Orange Money déclarés par les élèves dans l'appli, à vérifier sur le relevé du compte marchand. */
function Declarations({ onDone }: { onDone: () => void }) {
  const { data, reload } = useLoad<Declaration[]>('/gestion/declarations')
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null)
  if (!data) return null
  const attente = data.filter((d) => d.statut === 'a_verifier')
  const traiter = async (d: Declaration, decision: 'valider' | 'refuser') => {
    const motif = decision === 'refuser' ? window.prompt('Motif à envoyer à l\'élève (facultatif)', 'Référence introuvable sur notre compte.') : undefined
    if (motif === null) return
    setBusy(d.id); setMsg(null)
    try {
      const r = await api<{ versement?: { recu: string } }>(`/gestion/declarations/${d.id}`, 'POST', { decision, motif: motif || undefined })
      setMsg({ text: decision === 'valider' ? `Paiement validé : reçu ${r.versement?.recu}. L'élève est prévenu.` : 'Paiement refusé. L\'élève est prévenu.' })
      reload(); onDone()
    } catch (e) { setMsg({ text: (e as Error).message, err: true }) } finally { setBusy(null) }
  }
  return (
    <div className="card" style={{ marginBottom: 24 }}>
      <div className="row between" style={{ marginBottom: 10 }}>
        <h2 style={{ margin: 0, fontSize: 18 }}>Paiements déclarés à vérifier</h2>
        <span className={`badge ${attente.length ? 'b-yellow' : 'b-green'}`}>{attente.length ? `${attente.length} à vérifier` : 'Rien à vérifier'}</span>
      </div>
      <p className="muted" style={{ marginTop: 0 }}>Vérifiez chaque référence sur le relevé de votre compte marchand Wave ou Orange Money avant de valider.</p>
      <Msg msg={msg} />
      {attente.length === 0 ? <p className="muted" style={{ margin: 0 }}>Les paiements Wave et Orange Money déclarés par les élèves apparaîtront ici.</p> : (
        <div style={{ display: 'grid', gap: 8 }}>
          {attente.map((d) => (
            <div key={d.id} className="row between card" style={{ padding: 12, gap: 12, flexWrap: 'wrap' }}>
              <div>
                <b>{d.eleve}</b> · {fcfa(d.montant)} par <b>{d.moyen}</b>
                <div className="muted" style={{ fontSize: 13 }}>Référence <b>{d.reference}</b> · payé depuis le {telFr(d.telephone)} · {dateFr(d.le)} · {d.formule}, reste {fcfa(d.reste)}</div>
              </div>
              <div className="row" style={{ gap: 8 }}>
                <button className="btn" disabled={busy === d.id} onClick={() => traiter(d, 'refuser')}><X size={16} /> Refuser</button>
                <button className="btn accent" disabled={busy === d.id} onClick={() => traiter(d, 'valider')}><Check size={16} /> Valider et créer le reçu</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

type EnLigneP = { ref: string; moyen: 'wave' | 'orange'; montant: number; statut: 'en_attente' | 'paye' | 'refuse' | 'a_verifier'; creeLe: string; payeLe: string | null; recu: string | null; motif: string | null; eleve: string }
const ST_EL: Record<EnLigneP['statut'], [string, string]> = { en_attente: ['En cours', 'b-blue'], paye: ['Payé, reçu envoyé', 'b-green'], refuse: ['Non abouti', 'b-red'], a_verifier: ['À vérifier', 'b-yellow'] }

/** Paiements automatiques : confirmés par Wave ou CinetPay, le reçu part sans validation de l'équipe. */
function EnLigne() {
  const { data } = useLoad<{ actif: { wave: boolean; orange: boolean }; liste: EnLigneP[] }>('/gestion/paiements-en-ligne')
  if (!data) return null
  const ouvert = data.actif.wave || data.actif.orange
  return (
    <div className="card" style={{ marginBottom: 24 }}>
      <div className="row between" style={{ marginBottom: 10, gap: 12, flexWrap: 'wrap' }}>
        <h2 style={{ margin: 0, fontSize: 18 }}>Paiements automatiques</h2>
        <div className="row" style={{ gap: 8 }}>
          <span className={`badge ${data.actif.wave ? 'b-green' : 'b-gray'}`}>Wave : {data.actif.wave ? 'ouvert' : 'fermé'}</span>
          <span className={`badge ${data.actif.orange ? 'b-green' : 'b-gray'}`}>Orange Money : {data.actif.orange ? 'ouvert' : 'fermé'}</span>
        </div>
      </div>
      <p className="muted" style={{ marginTop: 0 }}>{ouvert
        ? "L'élève paie sur la page Wave ou Orange Money. Dès que le fournisseur confirme, le reçu, la notification et le reste à payer partent tout seuls. Un montant qui ne correspond pas passe « À vérifier »."
        : "Fermé tant que les clés Wave Business ou CinetPay ne sont pas réglées sur le serveur. En attendant, les élèves paient avec la référence, à valider ci-dessous."}</p>
      {data.liste.length === 0 ? <p className="muted" style={{ margin: 0 }}>Les paiements automatiques apparaîtront ici.</p> : (
        <Table rows={data.liste} search={(p) => `${p.eleve} ${p.ref} ${p.recu ?? ''}`} filtres={[{ label: 'État', options: [['paye', 'Payé'], ['en_attente', 'En cours'], ['a_verifier', 'À vérifier'], ['refuse', 'Non abouti']], test: (p, v) => p.statut === v }]} empty="Aucun paiement." cols={[
          { h: 'Élève', c: (p) => <b>{p.eleve}</b> },
          { h: 'Montant', c: (p) => `${fcfa(p.montant)} · ${p.moyen === 'wave' ? 'Wave' : 'Orange Money'}` },
          { h: 'Commencé', c: (p) => dateFr(p.creeLe) },
          { h: 'Reçu', c: (p) => p.recu ?? (p.motif ? <span className="muted">{p.motif}</span> : '—') },
          { h: 'État', c: (p) => <span className={`badge ${ST_EL[p.statut][1]}`}>{ST_EL[p.statut][0]}</span> },
        ]} />
      )}
    </div>
  )
}
