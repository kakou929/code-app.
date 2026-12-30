import { useState } from 'react'
import { Plus, Pencil, Trash2 } from 'lucide-react'
import { api, fcfa, telFr, type AutoEcole, type Offre } from '../api'
import { useLoad, useAction, Loading, Err, Msg, PageHead } from '../ui'
import type { PageProps } from '../App'

const vide: AutoEcole = { id: '', nom: '', commune: '', adresse: '', telephone: '', categories: ['B'], creneaux: ['08:00', '10:00', '15:00'], actif: true, offres: [] }

export default function Ecoles({ session }: PageProps) {
  const { data, error, reload } = useLoad<AutoEcole[]>('/gestion/auto-ecoles')
  const [edit, setEdit] = useState<AutoEcole | null>(null)
  const role = session.utilisateur.role
  const peutCreer = role === 'admin' || role === 'gestionnaire'
  const peutModifier = peutCreer || role === 'ecole'
  if (error) return <Err e={error} retry={reload} />
  if (!data) return <Loading />
  if (edit) return <Formulaire a={edit} ecole={role === 'ecole'} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload() }} />
  return (
    <>
      <PageHead trail={['Auto-écoles', 'Liste']} title={role === 'ecole' ? 'Ma fiche et mes offres' : 'Auto-écoles et offres'} sub="Les auto-écoles partenaires et leurs offres, montrées aux élèves dans l'appli.">{peutCreer ? <button className="btn accent" onClick={() => setEdit(vide)}><Plus size={18} /> Créer</button> : null}</PageHead>
      {role === 'support' ? <p className="muted">Le rôle Support consulte les offres sans les modifier.</p> : null}
      <div className="grid2">
        {data.map((a) => (
          <div key={a.id} className="card" style={{ display: 'grid', gap: 8 }}>
            <div className="row between"><b style={{ fontSize: 17 }}>{a.nom}</b><span className={`badge ${a.actif === false ? 'b-gray' : 'b-green'}`}>{a.actif === false ? 'Masquée dans l\'appli' : 'Visible dans l\'appli'}</span></div>
            <div className="muted">{a.commune}{a.adresse ? ` · ${a.adresse}` : ''} · Tél. {a.telephone ? telFr(a.telephone) : 'à renseigner'}</div>
            {a.offres.map((o) => <div key={o.id} className="row between"><span>{o.titre}</span><span className="money"><b>{fcfa(o.prix)}</b>{o.prixAvant ? <s className="muted"> {fcfa(o.prixAvant)}</s> : null}</span></div>)}
            {a.offres.length === 0 ? <span className="muted">Aucune offre.</span> : null}
            {peutModifier ? <button className="btn" style={{ justifySelf: 'start' }} onClick={() => setEdit(a)}><Pencil size={16} /> Modifier</button> : null}
          </div>
        ))}
      </div>
    </>
  )
}

function Formulaire({ a, ecole, onClose, onSaved }: { a: AutoEcole; ecole: boolean; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ ...a, categories: a.categories.join(', '), creneaux: a.creneaux.join(', ') })
  const [offres, setOffres] = useState<(Offre & { detailsTexte: string })[]>(a.offres.map((o) => ({ ...o, detailsTexte: (o.details ?? []).join('\n') })))
  const act = useAction()
  const liste = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean)
  const setO = (i: number, k: string, v: string) => setOffres((l) => l.map((o, j) => (j === i ? { ...o, [k]: k === 'titre' || k === 'detailsTexte' || k === 'finLe' ? v : v === '' ? undefined : Number(v.replace(/\s/g, '')) } : o)))
  const enregistrer = () => act.run(async () => {
    const body = {
      nom: f.nom, commune: f.commune, adresse: f.adresse, telephone: f.telephone, actif: f.actif,
      categories: liste(f.categories.toUpperCase()), creneaux: liste(f.creneaux),
      offres: offres.map(({ detailsTexte, ...o }) => ({ ...o, heures: o.heures ?? 0, details: detailsTexte.split('\n').map((x) => x.trim()).filter(Boolean), finLe: dateIso(o.finLe), prixAvant: o.prixAvant || undefined })),
    }
    if (a.id) await api(`/gestion/auto-ecoles/${a.id}`, 'PUT', body)
    else await api('/gestion/auto-ecoles', 'POST', body)
    onSaved()
  })
  return (
    <>
      <h1>{a.id ? `Modifier ${a.nom}` : 'Ajouter une auto-école'}</h1>
      <div className="card" style={{ display: 'grid', gap: 14 }}>
        <div className="form">
          <label>Nom<input id="nom" value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} /></label>
          <label>Commune<input id="commune" value={f.commune} onChange={(e) => setF({ ...f, commune: e.target.value })} /></label>
          <label>Adresse<input id="adresse" value={f.adresse} onChange={(e) => setF({ ...f, adresse: e.target.value })} /></label>
          <label>Téléphone (10 chiffres)<input id="tel" inputMode="tel" value={f.telephone} onChange={(e) => setF({ ...f, telephone: e.target.value })} /></label>
          <label>Permis proposés (ex. B, A)<input id="cat" value={f.categories} onChange={(e) => setF({ ...f, categories: e.target.value })} /></label>
          <label>Horaires des leçons (ex. 08:00, 10:00)<input id="cre" value={f.creneaux} onChange={(e) => setF({ ...f, creneaux: e.target.value })} /></label>
        </div>
        {!ecole ? <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" style={{ width: 'auto', minHeight: 0 }} checked={f.actif !== false} onChange={(e) => setF({ ...f, actif: e.target.checked })} /> Visible dans l'appli</label> : null}
        <h2>Offres</h2>
        {offres.map((o, i) => (
          <div key={i} className="offre">
            <div className="form">
              <label style={{ gridColumn: 'span 2' }}>Titre<input value={o.titre} onChange={(e) => setO(i, 'titre', e.target.value)} /></label>
              <label>Prix (FCFA)<input inputMode="numeric" value={o.prix ?? ''} onChange={(e) => setO(i, 'prix', e.target.value)} /></label>
              <label>Ancien prix (promo)<input inputMode="numeric" value={o.prixAvant ?? ''} onChange={(e) => setO(i, 'prixAvant', e.target.value)} /></label>
              <label>Heures de conduite<input inputMode="numeric" value={o.heures ?? ''} onChange={(e) => setO(i, 'heures', e.target.value)} /></label>
              <label>Fin de l'offre (laisser vide si pas de fin)<input type="date" value={dateIso(o.finLe) ?? ''} onChange={(e) => setO(i, 'finLe', e.target.value)} /></label>
            </div>
            <label>Ce qui est inclus (une ligne par point)<textarea rows={3} value={o.detailsTexte} onChange={(e) => setO(i, 'detailsTexte', e.target.value)} /></label>
            <button className="btn danger" style={{ justifySelf: 'start' }} onClick={() => setOffres((l) => l.filter((_, j) => j !== i))}><Trash2 size={16} /> Retirer cette offre</button>
          </div>
        ))}
        <button className="btn" style={{ justifySelf: 'start' }} onClick={() => setOffres((l) => [...l, { titre: '', prix: 0, heures: 0, details: [], detailsTexte: '' }])}><Plus size={16} /> Ajouter une offre</button>
        <Msg msg={act.msg} />
        <div className="row"><button className="btn accent" disabled={act.busy} onClick={enregistrer}>Enregistrer</button><button className="btn" onClick={onClose}>Annuler</button></div>
      </div>
    </>
  )
}

/** Date de fin d'une offre au format du serveur (AAAA-MM-JJ). Accepte aussi JJ/MM/AAAA et une date avec heure ; vide = pas de fin. */
export function dateIso(v?: string | null): string | undefined {
  const t = (v ?? '').trim()
  if (!t) return undefined
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(t)
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`
  const fr = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t)
  if (fr) return `${fr[3]}-${fr[2].padStart(2, '0')}-${fr[1].padStart(2, '0')}`
  return t
}
