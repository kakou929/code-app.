// Cours de théorie de l'appli élèves : ajouter, modifier, ordonner, masquer, avec une image par cours et par leçon.
// Toute la liste est enregistrée d'un coup ; l'appli la lit à sa prochaine ouverture.
import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, ImageUp, Plus, Trash2, X } from 'lucide-react'
import { api, envoyerImage, urlImage } from '../api'
import { useLoad, Loading, Err, Msg, Modal, Confirm, PageHead } from '../ui'
import { reduire } from './Images'

type Bloc = { t: 'p' | 'list' | 'tip' | 'warn' | 'signs' | 'loi'; text?: string; items?: string[]; ids?: string[] }
type Lecon = { id: string; titre: string; minutes: number; ordre: number; actif: boolean; image?: string | null; blocks: Bloc[] }
type Chap = { id: string; titre: string; icon: string; couleur: string | null; ordre: number; actif: boolean; image?: string | null; lessons: Lecon[] }
type Reponse = { icones: string[]; personnalises: boolean; cours: Chap[] }

const NOMS_ICONES: Record<string, string> = {
  danger: 'Danger', priority: 'Priorité', speed: 'Vitesse', firstAid: 'Secours', driver: 'Conducteur', road: 'Route', traffic: 'Feux',
  rain: 'Pluie', shield: 'Sécurité', key: 'Clé', doc: 'Document', cours: 'Livre', conduite: 'Volant', bus: 'Bus', flag: 'Drapeau',
  pin: 'Lieu', clock: 'Horloge', bulb: 'Astuce', star: 'Étoile', users: 'Personnes',
}
const TYPES: [Bloc['t'], string][] = [['p', 'Paragraphe'], ['list', 'Liste (une ligne par point)'], ['tip', 'Astuce'], ['warn', 'Attention'], ['loi', 'Texte officiel (référence)'], ['signs', 'Panneaux (identifiants séparés par des virgules)']]

const slug = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'cours'
const unique = (base: string, pris: Set<string>) => { let id = base, n = 2; while (pris.has(id)) id = `${base}-${n++}`; return id }
const tousLesIds = (l: Chap[]) => new Set(l.flatMap((c) => [c.id, ...c.lessons.map((x) => x.id)]))
const reordonner = <T extends { ordre: number }>(l: T[]) => l.map((x, i) => ({ ...x, ordre: i + 1 }))
const deplacer = <T,>(l: T[], i: number, d: number) => { const r = [...l]; const j = i + d; if (j < 0 || j >= r.length) return r; [r[i], r[j]] = [r[j], r[i]]; return r }
const sansImages = (l: Chap[]) => l.map(({ image, ...c }) => ({ ...c, lessons: c.lessons.map(({ image: _i, ...x }) => x) }))

export default function Cours() {
  const { data, error, reload } = useLoad<Reponse>('/gestion/cours')
  const [cours, setCours] = useState<Chap[] | null>(null)
  const [enregistres, setEnregistres] = useState<Set<string>>(new Set())
  const [modifie, setModifie] = useState(false)
  const [ouvert, setOuvert] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (data) { const c = [...data.cours].sort((a, b) => a.ordre - b.ordre).map((x) => ({ ...x, lessons: [...x.lessons].sort((a, b) => a.ordre - b.ordre) })); setCours(c); setEnregistres(tousLesIds(c)); setModifie(false) } }, [data])
  if (error) return <Err e={error} retry={reload} />
  if (!data || !cours) return <Loading />

  const changer = (l: Chap[]) => { setCours(l); setModifie(true); setMsg(null) }
  const majChap = (id: string, f: (c: Chap) => Chap) => changer(cours.map((c) => (c.id === id ? f(c) : c)))
  // Une image est enregistrée tout de suite sur le serveur : elle ne compte pas comme une modification à enregistrer.
  const majImage = (id: string, f: (c: Chap) => Chap) => setCours((l) => l && l.map((c) => (c.id === id ? f(c) : c)))
  const enregistrer = async () => {
    setBusy(true); setMsg(null)
    try {
      await api('/gestion/cours', 'PUT', { cours: sansImages(reordonner(cours).map((c) => ({ ...c, lessons: reordonner(c.lessons) }))) })
      setMsg({ text: 'Cours enregistrés. L\'appli les affichera à sa prochaine ouverture.' }); setModifie(false); setEnregistres(tousLesIds(cours))
    } catch (e) { setMsg({ text: String((e as Error).message), err: true }) }
    setBusy(false)
  }
  const ajouter = () => {
    const id = unique('nouveau-cours', tousLesIds(cours))
    changer([...cours, { id, titre: 'Nouveau cours', icon: 'cours', couleur: null, ordre: cours.length + 1, actif: true, lessons: [] }])
    setOuvert(id)
  }
  const c = ouvert ? cours.find((x) => x.id === ouvert) : null
  const barre = (
    <div className="row" style={{ gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
      <button className="btn accent" disabled={busy || !modifie} onClick={enregistrer}>{busy ? 'Enregistrement…' : 'Enregistrer les modifications'}</button>
      {modifie ? <span className="muted">Modifications non enregistrées</span> : null}
      <Msg msg={msg} />
    </div>
  )
  if (c) return <EditionCours c={c} icones={data.icones} enregistre={enregistres.has(c.id)} enregistres={enregistres} tous={cours} barre={barre} onChange={(f) => majChap(c.id, f)} onImage={(f) => majImage(c.id, f)} onRetour={() => setOuvert(null)} onSupprimer={() => { changer(cours.filter((x) => x.id !== c.id)); setOuvert(null) }} />

  return (
    <>
      <PageHead trail={['Cours théoriques', 'Liste']} title="Cours théoriques" sub={data.personnalises ? 'Vos cours remplacent ceux livrés avec l\'appli.' : 'Ce sont les cours livrés avec l\'appli. Dès votre premier enregistrement, l\'appli affichera votre version.'}><button className="btn primary" onClick={ajouter}><Plus size={18} /> Créer</button></PageHead>
      {barre}
      <div className="table-wrap" style={{ marginTop: 14 }}>
        <table>
          <thead><tr><th>Ordre</th><th>Titre</th><th>Couleur</th><th>Durée</th><th>Leçons</th><th>Actif</th><th /></tr></thead>
          <tbody>
            {cours.map((x, i) => (
              <tr key={x.id}>
                <td><div className="row" style={{ gap: 4 }}><b style={{ minWidth: 18 }}>{i + 1}</b>
                  <button className="btn" aria-label="Monter" disabled={i === 0} onClick={() => changer(deplacer(cours, i, -1))}><ArrowUp size={14} /></button>
                  <button className="btn" aria-label="Descendre" disabled={i === cours.length - 1} onClick={() => changer(deplacer(cours, i, 1))}><ArrowDown size={14} /></button></div></td>
                <td><div className="row" style={{ gap: 10, alignItems: 'center' }}>{x.image ? <img src={urlImage(x.image)} alt="" style={{ width: 36, height: 36, objectFit: 'cover', borderRadius: 8 }} /> : null}<b>{x.titre}</b></div></td>
                <td>{x.couleur ? <span title={x.couleur} style={{ display: 'inline-block', width: 26, height: 26, borderRadius: 6, background: x.couleur }} /> : <span className="muted">—</span>}</td>
                <td>{x.lessons.reduce((s, l) => s + l.minutes, 0)} min</td>
                <td>{x.lessons.length}</td>
                <td><input type="checkbox" aria-label={`${x.titre} actif`} checked={x.actif} onChange={(e) => majChap(x.id, (y) => ({ ...y, actif: e.target.checked }))} /></td>
                <td><button className="btn" onClick={() => setOuvert(x.id)}>Modifier</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

export function ImageEditable({ cle, image, enregistre, onChange }: { cle: string; image?: string | null; enregistre: boolean; onChange: (u: string | null) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  if (!enregistre) return <div className="muted" style={{ fontSize: 13 }}>Enregistrez d'abord, puis ajoutez l'image.</div>
  return (
    <div className="row" style={{ gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
      {image ? <img src={urlImage(image)} alt="" style={{ width: 96, height: 64, objectFit: 'cover', borderRadius: 10 }} /> : <span className="muted">Pas d'image</span>}
      <button className="btn" disabled={busy} onClick={() => input.current?.click()}><ImageUp size={15} /> {image ? 'Changer' : 'Ajouter une image'}</button>
      {image ? <button className="btn" disabled={busy} onClick={async () => { setBusy(true); try { await api(`/gestion/images/${cle}`, 'DELETE'); onChange(null) } catch (e) { setErr(String((e as Error).message)) } setBusy(false) }}><X size={15} /> Retirer</button> : null}
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={async (e) => {
        const f = e.target.files?.[0]; e.target.value = ''
        if (!f) return
        setBusy(true); setErr('')
        try { const r = await envoyerImage(cle, await reduire(f)); onChange(r.image) } catch (x) { setErr(String((x as Error).message)) }
        setBusy(false)
      }} />
      {err ? <span style={{ color: 'var(--red)' }}>{err}</span> : null}
    </div>
  )
}

function EditionCours({ c, icones, enregistre, enregistres, tous, barre, onChange, onImage, onRetour, onSupprimer }: { c: Chap; icones: string[]; enregistre: boolean; enregistres: Set<string>; tous: Chap[]; barre: React.ReactNode; onChange: (f: (c: Chap) => Chap) => void; onImage: (f: (c: Chap) => Chap) => void; onRetour: () => void; onSupprimer: () => void }) {
  const [lecon, setLecon] = useState<string | null>(null)
  const [aSupprimer, setASupprimer] = useState(false)
  const l = lecon ? c.lessons.find((x) => x.id === lecon) : null
  const nouvelleLecon = () => {
    const id = unique(`${c.id}-lecon`, tousLesIds(tous))
    onChange((y) => ({ ...y, lessons: [...y.lessons, { id, titre: 'Nouvelle leçon', minutes: 3, ordre: y.lessons.length + 1, actif: true, blocks: [{ t: 'p', text: 'Texte de la leçon.' }] }] }))
    setLecon(id)
  }
  return (
    <>
      <button className="btn" onClick={onRetour}>← Tous les cours</button>
      <h1 style={{ marginTop: 14 }}>Modifier le cours</h1>
      {barre}
      <div className="card" style={{ display: 'grid', gap: 14, marginTop: 14 }}>
        <label>Titre<input id="titreCours" value={c.titre} maxLength={120} onChange={(e) => onChange((y) => ({ ...y, titre: e.target.value }))} /></label>
        {!enregistre ? <label>Identifiant (lettres, chiffres et tirets)<input value={c.id} onChange={(e) => { const v = slug(e.target.value); onChange((y) => ({ ...y, id: v })) }} /></label> : null}
        <div className="grid2" style={{ gap: 14 }}>
          <label>Icône<select value={c.icon} onChange={(e) => onChange((y) => ({ ...y, icon: e.target.value }))}>{icones.map((i) => <option key={i} value={i}>{NOMS_ICONES[i] ?? i}</option>)}</select></label>
          <label>Couleur<div className="row" style={{ gap: 8, alignItems: 'center' }}><input type="color" value={c.couleur ?? '#2952FF'} onChange={(e) => onChange((y) => ({ ...y, couleur: e.target.value }))} style={{ width: 56, height: 40, padding: 2 }} />{c.couleur ? <button className="btn" onClick={() => onChange((y) => ({ ...y, couleur: null }))}>Couleur du thème</button> : <span className="muted">Couleur du thème</span>}</div></label>
        </div>
        <label className="case"><input type="checkbox" checked={c.actif} onChange={(e) => onChange((y) => ({ ...y, actif: e.target.checked }))} /> Actif (visible dans l'appli)</label>
        <div><div className="muted" style={{ fontSize: 13, marginBottom: 6 }}>Image du cours</div><ImageEditable cle={`cours-${c.id}`} image={c.image} enregistre={enregistre} onChange={(u) => onImage((y) => ({ ...y, image: u }))} /></div>
      </div>
      <div className="card" style={{ marginTop: 14 }}>
        <div className="row between" style={{ alignItems: 'center', marginBottom: 10 }}><h2>Leçons</h2><button className="btn accent" onClick={nouvelleLecon}><Plus size={16} /> Créer</button></div>
        {c.lessons.length === 0 ? <div className="empty muted">Aucune leçon. Créez la première.</div> : (
          <div className="table-wrap"><table>
            <thead><tr><th>Ordre</th><th>Titre</th><th>Durée</th><th>Actif</th><th /></tr></thead>
            <tbody>{c.lessons.map((x, i) => (
              <tr key={x.id}>
                <td><div className="row" style={{ gap: 4 }}><b style={{ minWidth: 18 }}>{i + 1}</b>
                  <button className="btn" aria-label="Monter" disabled={i === 0} onClick={() => onChange((y) => ({ ...y, lessons: deplacer(y.lessons, i, -1) }))}><ArrowUp size={14} /></button>
                  <button className="btn" aria-label="Descendre" disabled={i === c.lessons.length - 1} onClick={() => onChange((y) => ({ ...y, lessons: deplacer(y.lessons, i, 1) }))}><ArrowDown size={14} /></button></div></td>
                <td>{x.titre}</td><td>{x.minutes} min</td>
                <td><input type="checkbox" aria-label={`${x.titre} actif`} checked={x.actif} onChange={(e) => onChange((y) => ({ ...y, lessons: y.lessons.map((z) => (z.id === x.id ? { ...z, actif: e.target.checked } : z)) }))} /></td>
                <td><div className="row" style={{ gap: 6 }}><button className="btn" onClick={() => setLecon(x.id)}>Modifier</button><button className="btn danger" aria-label={`Supprimer ${x.titre}`} onClick={() => onChange((y) => ({ ...y, lessons: y.lessons.filter((z) => z.id !== x.id) }))}><Trash2 size={14} /></button></div></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      <button className="btn danger" style={{ marginTop: 14 }} onClick={() => setASupprimer(true)}><Trash2 size={15} /> Supprimer ce cours</button>
      {aSupprimer ? <Confirm title="Supprimer ce cours ?" text={`« ${c.titre} » et ses ${c.lessons.length} leçons disparaîtront de l'appli après l'enregistrement. Pour le cacher sans le perdre, décochez plutôt « Actif ».`} confirm="Supprimer" danger onOk={onSupprimer} onClose={() => setASupprimer(false)} /> : null}
      {l ? <EditionLecon l={l} enregistre={enregistres.has(l.id)} onChange={(f) => onChange((y) => ({ ...y, lessons: y.lessons.map((z) => (z.id === l.id ? f(z) : z)) }))} onImage={(u) => onImage((y) => ({ ...y, lessons: y.lessons.map((z) => (z.id === l.id ? { ...z, image: u } : z)) }))} onClose={() => setLecon(null)} /> : null}
    </>
  )
}

function EditionLecon({ l, enregistre, onChange, onImage, onClose }: { l: Lecon; enregistre: boolean; onChange: (f: (l: Lecon) => Lecon) => void; onImage: (u: string | null) => void; onClose: () => void }) {
  const majBloc = (i: number, b: Bloc) => onChange((y) => ({ ...y, blocks: y.blocks.map((x, j) => (j === i ? b : x)) }))
  const texteBloc = (b: Bloc) => (b.t === 'list' ? (b.items ?? []).join('\n') : b.t === 'signs' ? (b.ids ?? []).join(', ') : b.text ?? '')
  const depuisTexte = (t: Bloc['t'], v: string): Bloc => (t === 'list' ? { t, items: v.split('\n') } : t === 'signs' ? { t, ids: v.split(',').map((x) => x.trim().toLowerCase()) } : { t, text: v })
  return (
    <Modal title="Modifier la leçon" onClose={onClose}>
      <div style={{ display: 'grid', gap: 12, maxHeight: '70vh', overflowY: 'auto', paddingRight: 4 }}>
        <label>Titre<input id="titreLecon" value={l.titre} maxLength={120} onChange={(e) => onChange((y) => ({ ...y, titre: e.target.value }))} /></label>
        <div className="grid2" style={{ gap: 12 }}>
          <label>Durée (min)<input inputMode="numeric" value={String(l.minutes)} onChange={(e) => onChange((y) => ({ ...y, minutes: Math.max(1, Math.min(120, Number(e.target.value.replace(/\D/g, '')) || 1)) }))} /></label>
          <label className="case" style={{ marginTop: 22 }}><input type="checkbox" checked={l.actif} onChange={(e) => onChange((y) => ({ ...y, actif: e.target.checked }))} /> Actif</label>
        </div>
        <div><div className="muted" style={{ fontSize: 13, marginBottom: 6 }}>Image en haut de la leçon</div><ImageEditable cle={`lecon-${l.id}`} image={l.image} enregistre={enregistre} onChange={onImage} /></div>
        <h3 style={{ margin: '6px 0 0' }}>Contenu</h3>
        {l.blocks.map((b, i) => (
          <div key={i} className="card" style={{ display: 'grid', gap: 8, background: 'var(--panel-2)' }}>
            <div className="row between" style={{ gap: 8 }}>
              <select aria-label="Type de bloc" value={b.t} onChange={(e) => majBloc(i, depuisTexte(e.target.value as Bloc['t'], texteBloc(b)))}>{TYPES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
              <div className="row" style={{ gap: 4 }}>
                <button className="btn" aria-label="Monter le bloc" disabled={i === 0} onClick={() => onChange((y) => ({ ...y, blocks: deplacer(y.blocks, i, -1) }))}><ArrowUp size={14} /></button>
                <button className="btn" aria-label="Descendre le bloc" disabled={i === l.blocks.length - 1} onClick={() => onChange((y) => ({ ...y, blocks: deplacer(y.blocks, i, 1) }))}><ArrowDown size={14} /></button>
                <button className="btn danger" aria-label="Supprimer le bloc" onClick={() => onChange((y) => ({ ...y, blocks: y.blocks.filter((_, j) => j !== i) }))}><Trash2 size={14} /></button>
              </div>
            </div>
            <textarea rows={b.t === 'list' ? 4 : 3} value={texteBloc(b)} onChange={(e) => majBloc(i, depuisTexte(b.t, e.target.value))} />
          </div>
        ))}
        <button className="btn" style={{ justifySelf: 'start' }} onClick={() => onChange((y) => ({ ...y, blocks: [...y.blocks, { t: 'p', text: '' }] }))}><Plus size={15} /> Ajouter un bloc</button>
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>Fermez cette fenêtre puis cliquez sur « Enregistrer les modifications » pour envoyer la leçon à l'appli.</p>
      </div>
    </Modal>
  )
}
