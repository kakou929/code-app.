// Attestations de formation délivrées aux élèves, avec le PDF à imprimer et à signer.
import { useState } from 'react'
import { FileDown, Plus } from 'lucide-react'
import { api, dateFr, type Attestation, type AutoEcole, type Eleve } from '../api'
import { useLoad, useAction, Loading, Err, Msg, Modal, PageHead, Table } from '../ui'
import { attestation as pdf } from '../pdf'
import type { PageProps } from '../App'

export default function Attestations({ session }: PageProps) {
  const { data, error, reload } = useLoad<Attestation[]>('/gestion/attestations')
  const ecoles = useLoad<AutoEcole[]>('/gestion/auto-ecoles')
  const [nouvelle, setNouvelle] = useState(false)
  if (error) return <Err e={error} retry={reload} />
  if (!data) return <Loading />
  const annee = String(new Date().getFullYear())
  const cetteAnnee = data.filter((a) => a.delivreLe.startsWith(annee)).length
  const nomEcole = (id: string | null) => ecoles.data?.find((x) => x.id === id)?.nom ?? null
  const peutDelivrer = session.utilisateur.role !== 'support'
  return (
    <>
      <PageHead trail={['Attestations de formation', 'Liste']} title="Attestations de formation" sub={`${cetteAnnee} attestation${cetteAnnee > 1 ? 's' : ''} délivrée${cetteAnnee > 1 ? 's' : ''} cette année.`}>
        {peutDelivrer ? <button className="btn primary" onClick={() => setNouvelle(true)}><Plus size={18} /> Délivrer une attestation</button> : null}
      </PageHead>
      <Table rows={data} search={(a) => `${a.numero} ${a.eleve}`} empty="Aucune attestation de formation"
        filtres={[{ label: 'Catégorie', options: ['A', 'B', 'C', 'D', 'E'].map((c) => [c, c]), test: (a, v) => a.categorie === v }]}
        cols={[
          { h: 'Numéro', c: (a) => <b>{a.numero}</b>, sort: (a) => a.numero },
          { h: 'Élève', c: (a) => a.eleve, sort: (a) => a.eleve },
          { h: 'Catégorie', c: (a) => <span className="badge b-blue">Permis {a.categorie}</span> },
          { h: 'Leçons', c: (a) => a.lecons, sort: (a) => a.lecons },
          { h: 'Heures', c: (a) => `${a.heures} h`, sort: (a) => a.heures },
          { h: 'Délivrée le', c: (a) => dateFr(a.delivreLe), sort: (a) => a.delivreLe },
          { h: ' ', c: (a) => <button className="btn lien" onClick={() => pdf({ ...a, autoEcole: nomEcole(a.autoEcoleId) })}><FileDown size={16} /> PDF</button> },
        ]} />
      {nouvelle ? <Nouvelle onClose={() => setNouvelle(false)} onOk={(a) => { setNouvelle(false); reload(); pdf({ ...a, autoEcole: nomEcole(a.autoEcoleId) }) }} /> : null}
    </>
  )
}

function Nouvelle({ onClose, onOk }: { onClose: () => void; onOk: (a: Attestation) => void }) {
  const eleves = useLoad<Eleve[]>('/gestion/eleves')
  const [eleveId, setEleve] = useState('')
  const [categorie, setCat] = useState('B')
  const [heures, setHeures] = useState('')
  const [lecons, setLecons] = useState('')
  const [mention, setMention] = useState('')
  const { busy, msg, run } = useAction()
  const e = eleves.data?.find((x) => x.id === eleveId)
  const choisir = (id: string) => {
    setEleve(id)
    const x = eleves.data?.find((y) => y.id === id)
    if (x) { setCat(x.categorie || 'B'); setHeures(String(Math.round(x.resume?.heuresConduite ?? 0))); setLecons(String(x.resume?.lecons ?? 0)) }
  }
  const ok = eleveId && heures !== '' && lecons !== ''
  return (
    <Modal title="Délivrer une attestation" onClose={onClose}>
      <div style={{ display: 'grid', gap: 14 }}>
        <label>Élève<select value={eleveId} onChange={(ev) => choisir(ev.target.value)}><option value="">Choisir…</option>{eleves.data?.map((x) => <option key={x.id} value={x.id}>{x.prenom} {x.nom}</option>)}</select></label>
        {e?.resume ? <p className="muted" style={{ margin: 0 }}>Préparation au code : {e.resume.preparation}/100 · dernier examen blanc : {e.resume.dernierExamen != null ? `${e.resume.dernierExamen}/40` : 'aucun'}</p> : null}
        <div className="form">
          <label>Catégorie<select value={categorie} onChange={(ev) => setCat(ev.target.value)}>{['A', 'B', 'C', 'D', 'E'].map((c) => <option key={c}>{c}</option>)}</select></label>
          <label>Leçons<input type="number" min={0} max={500} value={lecons} onChange={(ev) => setLecons(ev.target.value)} /></label>
          <label>Heures de conduite<input type="number" min={0} max={500} value={heures} onChange={(ev) => setHeures(ev.target.value)} /></label>
        </div>
        <label>Mention (facultative)<input value={mention} onChange={(ev) => setMention(ev.target.value)} maxLength={160} placeholder="Ex. Formation suivie avec assiduité." /></label>
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>Le numéro est attribué à l'enregistrement. Le PDF se télécharge ensuite : imprimez-le, puis signez-le et apposez le cachet.</p>
        <Msg msg={msg} />
        <div className="row">
          <button className="btn primary" disabled={busy || !ok} onClick={() => run(async () => { const a = await api<Attestation>('/gestion/attestations', 'POST', { eleveId, categorie, heures: Number(heures), lecons: Number(lecons), ...(mention ? { mention } : {}) }); onOk(a) })}>Enregistrer et télécharger</button>
          <button className="btn" onClick={onClose}>Annuler</button>
        </div>
      </div>
    </Modal>
  )
}
