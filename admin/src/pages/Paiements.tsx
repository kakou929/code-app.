// Paiements des élèves : formules choisies dans l'appli, versements enregistrés, reçus PDF.
// Enregistrer un versement crée le reçu et ouvre l'accès illimité de l'élève dans l'appli.
import { useState } from 'react'
import { FileDown, Plus, Search } from 'lucide-react'
import { api, dateFr, fcfa, telFr, MOYENS, type Commande } from '../api'
import { useLoad, Loading, Err, Table, Modal, Msg } from '../ui'
import { recu } from '../pdf'

const STATUT: Record<Commande['statut'], [string, string]> = { en_attente: ['En attente', 'b-yellow'], en_cours: ['En cours', 'b-blue'], payee: ['Payée', 'b-green'] }

export default function Paiements() {
  const { data, error, reload } = useLoad<Commande[]>('/gestion/paiements')
  const [q, setQ] = useState('')
  const [fiche, setFiche] = useState<Commande | null>(null)
  if (error) return <Err e={error} retry={reload} />
  if (!data) return <Loading />
  const list = data.filter((c) => `${c.eleveNom} ${c.eleveTelephone} ${c.formule}`.toLowerCase().includes(q.toLowerCase()))
  const encaisse = data.reduce((s, c) => s + c.paye, 0)
  const attendu = data.reduce((s, c) => s + c.reste, 0)
  const ouverte = fiche ? data.find((c) => c.id === fiche.id) ?? fiche : null
  return (
    <>
      <div className="row between"><h1>Paiements</h1>
        <div className="search" style={{ width: 280, maxWidth: '100%' }}><Search size={18} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un élève" aria-label="Rechercher un paiement" /></div>
      </div>
      <p className="muted" style={{ marginTop: -6 }}>Encaissé : <b>{fcfa(encaisse)}</b> · Reste à encaisser : <b>{fcfa(attendu)}</b>. Quand un élève a payé, enregistrez le versement : son reçu est créé et son accès illimité s'ouvre dans l'appli.</p>
      <Table rows={list} onRow={setFiche} empty="Les formules choisies par les élèves dans l'appli apparaîtront ici." cols={[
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
