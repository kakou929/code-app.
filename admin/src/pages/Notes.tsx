// Notes des élèves : données par l'équipe ou l'auto-école (par moniteur), visibles par l'élève dans l'appli.
import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { api, dateHeure, DOMAINES_NOTE, type Note, type Moniteur, type Eleve } from '../api'
import { useLoad, Loading, Err, Table, Msg, PageHead } from '../ui'

export const libelleDomaine = (d: string) => DOMAINES_NOTE.find(([k]) => k === d)?.[1] ?? d
export const couleurNote = (n: number) => (n >= 14 ? 'var(--green)' : n >= 10 ? 'var(--yellow)' : 'var(--red)')
const fr = (n: number) => String(n).replace('.', ',')

export default function Notes() {
  const { data, error, reload } = useLoad<Note[]>('/gestion/notes')
  if (error) return <Err e={error} retry={reload} />
  if (!data) return <Loading />
  const moyenne = (() => { const c = data.filter((n) => typeof n.note === 'number'); return c.length ? Math.round((c.reduce((s, n) => s + (n.note ?? 0), 0) / c.length) * 10) / 10 : null })()
  return (
    <>
      <PageHead trail={['Élèves', 'Notes']} title="Notes des élèves" sub={moyenne != null ? <>Moyenne générale : <b>{fr(moyenne)}/20</b> sur {data.length} note{data.length > 1 ? 's' : ''}</> : 'Aucune note pour le moment'} />
      <p className="muted" style={{ marginTop: -14, marginBottom: 20 }}>Pour noter un élève, ouvrez sa fiche dans la page Élèves. Chaque note apparaît dans son appli, avec une notification.</p>
      <Table rows={data} search={(n) => `${n.eleve} ${n.commentaire} ${n.parNom}`} filtres={[{ label: 'Domaine', options: DOMAINES_NOTE, test: (n, v) => n.domaine === v }]} empty="Les notes données aux élèves apparaîtront ici." cols={[
        { h: 'Élève', c: (n) => <b>{n.eleve}</b> },
        { h: 'Note', c: (n) => typeof n.note === 'number' ? <b style={{ color: couleurNote(n.note), fontSize: 16 }}>{fr(n.note)}/20</b> : <span className="muted">Commentaire</span>, sort: (n) => n.note ?? -1 },
        { h: 'Domaine', c: (n) => libelleDomaine(n.domaine) },
        { h: 'Commentaire', c: (n) => <span className="clamp">{n.commentaire || '—'}</span> },
        { h: 'Par', c: (n) => (n.moniteur ? `${n.moniteur.prenom} ${n.moniteur.nom}` : n.parNom) },
        { h: 'Date', c: (n) => dateHeure(n.le), sort: (n) => n.le },
      ]} />
    </>
  )
}

/** Bloc « Notes » de la fiche élève : ajouter une note et voir l'historique. */
export function NotesEleve({ eleve }: { eleve: Pick<Eleve, 'id' | 'autoEcoleId'> }) {
  const { data, reload } = useLoad<Note[]>(`/gestion/notes?eleveId=${eleve.id}`)
  const mons = useLoad<Moniteur[]>('/gestion/moniteurs')
  const [note, setNote] = useState('')
  const [domaine, setDomaine] = useState('conduite')
  const [moniteurId, setMoniteurId] = useState('')
  const [commentaire, setCommentaire] = useState('')
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const valeur = Number(note.replace(',', '.'))
  const valide = note !== '' && Number.isFinite(valeur) && valeur >= 0 && valeur <= 20 && Math.round(valeur * 2) === valeur * 2
  const ajouter = async () => {
    setBusy(true); setMsg(null)
    try {
      await api('/gestion/notes', 'POST', { eleveId: eleve.id, note: valeur, domaine, commentaire: commentaire || undefined, moniteurId: moniteurId || undefined })
      setMsg({ text: 'Note enregistrée. L\'élève la voit dans son appli.' }); setNote(''); setCommentaire(''); reload()
    } catch (e) { setMsg({ text: (e as Error).message, err: true }) } finally { setBusy(false) }
  }
  const supprimer = async (n: Note) => {
    if (!window.confirm(typeof n.note === 'number' ? `Supprimer la note ${fr(n.note)}/20 ?` : 'Supprimer ce commentaire ?')) return
    await api(`/gestion/notes/${n.id}`, 'DELETE').catch(() => undefined); reload()
  }
  const moniteurs = (mons.data ?? []).filter((m) => !eleve.autoEcoleId || m.autoEcoleId === eleve.autoEcoleId)
  const moyenne = (() => { const c = (data ?? []).filter((n) => typeof n.note === 'number'); return c.length ? Math.round((c.reduce((s, n) => s + (n.note ?? 0), 0) / c.length) * 10) / 10 : null })()
  return (
    <>
      <h3 style={{ margin: '18px 0 8px' }}>Notes {moyenne != null ? <span className="muted" style={{ fontWeight: 600 }}>· moyenne {fr(moyenne)}/20</span> : null}</h3>
      <div className="card" style={{ padding: 14, display: 'grid', gap: 10, gridTemplateColumns: '110px 1fr 1fr' }}>
        <label>Note sur 20<input id="note" inputMode="decimal" value={note} onChange={(e) => setNote(e.target.value.replace(/[^\d,.]/g, ''))} placeholder="14,5" /></label>
        <label>Domaine<select id="domaine" value={domaine} onChange={(e) => setDomaine(e.target.value)}>{DOMAINES_NOTE.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label>Moniteur<select id="moniteur" value={moniteurId} onChange={(e) => setMoniteurId(e.target.value)}><option value="">Moi</option>{moniteurs.map((m) => <option key={m.id} value={m.id}>{m.prenom} {m.nom}</option>)}</select></label>
        <label style={{ gridColumn: '1 / -1' }}>Commentaire pour l'élève (facultatif)<input id="commentaire" maxLength={500} value={commentaire} onChange={(e) => setCommentaire(e.target.value)} placeholder="Ce qui va bien, ce qu'il faut travailler" /></label>
        <div style={{ gridColumn: '1 / -1' }}><Msg msg={msg} /><button className="btn accent" disabled={busy || !valide} onClick={ajouter}><Plus size={16} /> Donner la note</button></div>
      </div>
      {data?.length ? (
        <div style={{ marginTop: 10 }}>
          <Table simple rows={data} cols={[
            { h: 'Note', c: (n) => typeof n.note === 'number' ? <b style={{ color: couleurNote(n.note) }}>{fr(n.note)}/20</b> : <span className="muted">Commentaire</span> },
            { h: 'Domaine', c: (n) => libelleDomaine(n.domaine) },
            { h: 'Commentaire', c: (n) => n.commentaire || '—' },
            { h: 'Par', c: (n) => (n.moniteur ? `${n.moniteur.prenom} ${n.moniteur.nom}` : n.parNom) },
            { h: 'Date', c: (n) => dateHeure(n.le) },
            { h: '', c: (n) => <button className="btn icon" title="Supprimer" onClick={() => supprimer(n)}><Trash2 size={15} /></button> },
          ]} />
        </div>
      ) : null}
    </>
  )
}
