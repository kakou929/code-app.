// Moniteurs et véhicules des auto-écoles, choisis au moment de confirmer une commande de véhicule.
import { useState } from 'react'
import { Pencil, Plus } from 'lucide-react'
import { api, telFr, type AutoEcole, type Moniteur, type Vehicule } from '../api'
import { useLoad, useAction, Loading, Err, Msg, Modal, Oui, PageHead, Table } from '../ui'
import type { PageProps } from '../App'

const CATS = ['A', 'B', 'C', 'D', 'E']

export function Moniteurs({ session }: PageProps) {
  const { data, error, reload } = useLoad<Moniteur[]>('/gestion/moniteurs')
  const ecoles = useLoad<AutoEcole[]>('/gestion/auto-ecoles')
  const [edit, setEdit] = useState<Partial<Moniteur> | null>(null)
  if (error) return <Err e={error} retry={reload} />
  if (!data || !ecoles.data) return <Loading />
  const nom = (id: string) => ecoles.data!.find((a) => a.id === id)?.nom ?? '—'
  const peut = session.utilisateur.role !== 'support'
  return (
    <>
      <PageHead trail={['Moniteurs', 'Liste']} title="Moniteurs" sub="Choisis au moment de confirmer une commande de véhicule. L'élève voit le nom de son moniteur.">
        {peut ? <button className="btn primary" onClick={() => setEdit({ autoEcoleId: ecoles.data![0]?.id, categories: ['B'], actif: true })}><Plus size={18} /> Créer</button> : null}
      </PageHead>
      <Table rows={data} onRow={peut ? setEdit : undefined} search={(m) => `${m.prenom} ${m.nom} ${nom(m.autoEcoleId)}`} empty="Aucun moniteur"
        filtres={[{ label: 'Auto-école', options: ecoles.data.map((a) => [a.id, a.nom]), test: (m, v) => m.autoEcoleId === v }, { label: 'Actif', options: [['oui', 'Oui'], ['non', 'Non']], test: (m, v) => m.actif === (v === 'oui') }]}
        cols={[
          { h: 'Nom', c: (m) => <b>{m.prenom} {m.nom}</b>, sort: (m) => `${m.nom} ${m.prenom}` },
          { h: 'Téléphone', c: (m) => telFr(m.telephone) },
          { h: 'Auto-école', c: (m) => nom(m.autoEcoleId), sort: (m) => nom(m.autoEcoleId) },
          { h: 'Catégories', c: (m) => <div className="row" style={{ gap: 4 }}>{(m.categories ?? []).map((c) => <span key={c} className="badge b-blue">{c}</span>)}</div> },
          { h: 'Actif', c: (m) => <Oui v={m.actif} /> },
          ...(peut ? [{ h: ' ', c: (m: Moniteur) => <button className="btn lien" onClick={(e) => { e.stopPropagation(); setEdit(m) }}><Pencil size={16} /> Modifier</button> }] : []),
        ]} />
      {edit ? <EditionMoniteur m={edit} ecoles={ecoles.data} onClose={() => setEdit(null)} onOk={() => { setEdit(null); reload() }} /> : null}
    </>
  )
}

function EditionMoniteur({ m, ecoles, onClose, onOk }: { m: Partial<Moniteur>; ecoles: AutoEcole[]; onClose: () => void; onOk: () => void }) {
  const [prenom, setPrenom] = useState(m.prenom ?? '')
  const [nom, setNom] = useState(m.nom ?? '')
  const [telephone, setTel] = useState(m.telephone ?? '')
  const [autoEcoleId, setEcole] = useState(m.autoEcoleId ?? ecoles[0]?.id ?? '')
  const [categories, setCats] = useState<string[]>(m.categories ?? ['B'])
  const [actif, setActif] = useState(m.actif ?? true)
  const { busy, msg, run } = useAction()
  return (
    <Modal title={m.id ? `${m.prenom} ${m.nom}` : 'Nouveau moniteur'} onClose={onClose}>
      <div style={{ display: 'grid', gap: 14 }}>
        <div className="form">
          <label>Prénom<input value={prenom} onChange={(e) => setPrenom(e.target.value)} maxLength={60} /></label>
          <label>Nom<input value={nom} onChange={(e) => setNom(e.target.value)} maxLength={60} /></label>
          <label>Téléphone (facultatif)<input inputMode="tel" value={telephone} onChange={(e) => setTel(e.target.value)} placeholder="07 00 00 00 00" /></label>
          <label>Auto-école<select value={autoEcoleId} onChange={(e) => setEcole(e.target.value)}>{ecoles.map((a) => <option key={a.id} value={a.id}>{a.nom}</option>)}</select></label>
        </div>
        <div className="row">{CATS.map((c) => <label key={c} className="case"><input type="checkbox" checked={categories.includes(c)} onChange={() => setCats(categories.includes(c) ? categories.filter((x) => x !== c) : [...categories, c].sort())} /> Permis {c}</label>)}</div>
        <label className="case"><input type="checkbox" checked={actif} onChange={(e) => setActif(e.target.checked)} /> Disponible pour les commandes</label>
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>Le téléphone reste dans l'espace admin : l'élève ne voit que le prénom et le nom.</p>
        <Msg msg={msg} />
        <div className="row">
          <button className="btn primary" disabled={busy || !prenom.trim() || !nom.trim()} onClick={() => run(async () => { const b = { prenom, nom, autoEcoleId, categories, actif, ...(telephone ? { telephone } : {}) }; await (m.id ? api(`/gestion/moniteurs/${m.id}`, 'PUT', b) : api('/gestion/moniteurs', 'POST', b)); onOk() })}>{m.id ? 'Enregistrer' : 'Ajouter'}</button>
          <button className="btn" onClick={onClose}>Annuler</button>
        </div>
      </div>
    </Modal>
  )
}

export function Vehicules({ session }: PageProps) {
  const { data, error, reload } = useLoad<Vehicule[]>('/gestion/vehicules')
  const ecoles = useLoad<AutoEcole[]>('/gestion/auto-ecoles')
  const [edit, setEdit] = useState<Partial<Vehicule> | null>(null)
  if (error) return <Err e={error} retry={reload} />
  if (!data || !ecoles.data) return <Loading />
  const nom = (id: string) => ecoles.data!.find((a) => a.id === id)?.nom ?? '—'
  const peut = session.utilisateur.role !== 'support'
  return (
    <>
      <PageHead trail={['Véhicules', 'Liste']} title="Véhicules" sub="Les voitures école. L'élève voit la marque, le modèle et la plaque de la voiture qui vient le chercher.">
        {peut ? <button className="btn primary" onClick={() => setEdit({ autoEcoleId: ecoles.data![0]?.id, boite: 'manuelle', actif: true })}><Plus size={18} /> Créer</button> : null}
      </PageHead>
      <Table rows={data} onRow={peut ? setEdit : undefined} search={(v) => `${v.marque} ${v.modele} ${v.immatriculation} ${nom(v.autoEcoleId)}`} empty="Aucun véhicule"
        filtres={[{ label: 'Auto-école', options: ecoles.data.map((a) => [a.id, a.nom]), test: (v, x) => v.autoEcoleId === x }, { label: 'Boîte', options: [['manuelle', 'Manuelle'], ['automatique', 'Automatique']], test: (v, x) => v.boite === x }]}
        cols={[
          { h: 'Véhicule', c: (v) => <b>{v.marque} {v.modele}</b>, sort: (v) => `${v.marque} ${v.modele}` },
          { h: 'Immatriculation', c: (v) => v.immatriculation, sort: (v) => v.immatriculation },
          { h: 'Boîte', c: (v) => <span className="badge b-gray">{v.boite === 'automatique' ? 'Automatique' : 'Manuelle'}</span> },
          { h: 'Auto-école', c: (v) => nom(v.autoEcoleId), sort: (v) => nom(v.autoEcoleId) },
          { h: 'Actif', c: (v) => <Oui v={v.actif} /> },
          ...(peut ? [{ h: ' ', c: (v: Vehicule) => <button className="btn lien" onClick={(e) => { e.stopPropagation(); setEdit(v) }}><Pencil size={16} /> Modifier</button> }] : []),
        ]} />
      {edit ? <EditionVehicule v={edit} ecoles={ecoles.data} onClose={() => setEdit(null)} onOk={() => { setEdit(null); reload() }} /> : null}
    </>
  )
}

function EditionVehicule({ v, ecoles, onClose, onOk }: { v: Partial<Vehicule>; ecoles: AutoEcole[]; onClose: () => void; onOk: () => void }) {
  const [marque, setMarque] = useState(v.marque ?? '')
  const [modele, setModele] = useState(v.modele ?? '')
  const [immatriculation, setImmat] = useState(v.immatriculation ?? '')
  const [boite, setBoite] = useState(v.boite ?? 'manuelle')
  const [autoEcoleId, setEcole] = useState(v.autoEcoleId ?? ecoles[0]?.id ?? '')
  const [actif, setActif] = useState(v.actif ?? true)
  const { busy, msg, run } = useAction()
  return (
    <Modal title={v.id ? `${v.marque} ${v.modele}` : 'Nouveau véhicule'} onClose={onClose}>
      <div style={{ display: 'grid', gap: 14 }}>
        <div className="form">
          <label>Marque<input value={marque} onChange={(e) => setMarque(e.target.value)} maxLength={40} placeholder="Ex. Toyota" /></label>
          <label>Modèle<input value={modele} onChange={(e) => setModele(e.target.value)} maxLength={40} placeholder="Ex. Yaris" /></label>
          <label>Immatriculation<input value={immatriculation} onChange={(e) => setImmat(e.target.value.toUpperCase())} maxLength={20} /></label>
          <label>Boîte<select value={boite} onChange={(e) => setBoite(e.target.value as Vehicule['boite'])}><option value="manuelle">Manuelle</option><option value="automatique">Automatique</option></select></label>
          <label>Auto-école<select value={autoEcoleId} onChange={(e) => setEcole(e.target.value)}>{ecoles.map((a) => <option key={a.id} value={a.id}>{a.nom}</option>)}</select></label>
        </div>
        <label className="case"><input type="checkbox" checked={actif} onChange={(e) => setActif(e.target.checked)} /> Disponible pour les commandes</label>
        <Msg msg={msg} />
        <div className="row">
          <button className="btn primary" disabled={busy || !marque.trim() || !modele.trim() || !immatriculation.trim()} onClick={() => run(async () => { const b = { marque, modele, immatriculation, boite, autoEcoleId, actif }; await (v.id ? api(`/gestion/vehicules/${v.id}`, 'PUT', b) : api('/gestion/vehicules', 'POST', b)); onOk() })}>{v.id ? 'Enregistrer' : 'Ajouter'}</button>
          <button className="btn" onClick={onClose}>Annuler</button>
        </div>
      </div>
    </Modal>
  )
}
