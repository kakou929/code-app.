// Banque de questions du code de la route : celles que l'appli tire pour les séries et l'examen blanc.
import { useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { api, urlImage, type Question, type Serie } from '../api'
import { useLoad, useAction, Loading, Err, Msg, Modal, Oui, PageHead, Table, Confirm } from '../ui'
import { ImageEditable } from './Cours'
import panneaux from '../data/panneaux.json'

const NOM_PANNEAU = new Map((panneaux as { id: string; nom: string }[]).map((p) => [p.id, p.nom]))
const LETTRES = ['A', 'B', 'C', 'D', 'E']

export default function Questions() {
  const { data, error, reload } = useLoad<Question[]>('/gestion/questions')
  const series = useLoad<{ series: Serie[] }>('/gestion/series')
  const [edit, setEdit] = useState<Partial<Question> | null>(null)
  if (error) return <Err e={error} retry={reload} />
  if (!data || !series.data) return <Loading />
  const nomSerie = new Map(series.data.series.map((s) => [s.id, s.titre]))
  return (
    <>
      <PageHead trail={['Questions', 'Liste']} title="Questions" sub={`${data.length} question${data.length > 1 ? 's' : ''} · ${data.filter((q) => q.actif).length} utilisée${data.filter((q) => q.actif).length > 1 ? 's' : ''} dans l'appli`}>
        <button className="btn primary" onClick={() => setEdit({ theme: series.data!.series[0]?.id, choices: ['', ''], good: [0], why: '', q: '', sign: null, actif: true })}><Plus size={18} /> Créer</button>
      </PageHead>
      <Table rows={data} onRow={setEdit} search={(q) => `${q.q} ${q.choices.join(' ')} ${nomSerie.get(q.theme) ?? ''}`} empty="Aucune question"
        filtres={[
          { label: 'Série', options: series.data.series.map((s) => [s.id, s.titre]), test: (q, v) => q.theme === v },
          { label: 'Type', options: [['code', 'Code'], ['panneau', 'Panneau']], test: (q, v) => (v === 'panneau') === !!q.sign },
          { label: 'Active', options: [['oui', 'Oui'], ['non', 'Non']], test: (q, v) => q.actif === (v === 'oui') },
        ]}
        cols={[
          { h: 'Série', c: (q) => nomSerie.get(q.theme) ?? q.theme, sort: (q) => nomSerie.get(q.theme) ?? '' },
          { h: 'Énoncé', c: (q) => <div className="clamp">{q.q}</div>, sort: (q) => q.q },
          { h: 'Type', c: (q) => (q.sign ? <span className="badge b-yellow">Panneau</span> : <span className="badge b-blue">Code</span>) },
          { h: 'Image', c: (q) => (q.image ? <img className="vignette" src={urlImage(q.image)} alt="" /> : <span className="muted">—</span>) },
          { h: 'Réponses', c: (q) => q.choices.length },
          { h: 'Bonne réponse', c: (q) => q.good.map((i) => LETTRES[i]).join(', ') },
          { h: 'Ordre', c: (q) => q.ordre, sort: (q) => q.ordre },
          { h: 'Active', c: (q) => <Oui v={q.actif} /> },
          { h: ' ', c: (q) => <button className="btn lien" onClick={(e) => { e.stopPropagation(); setEdit(q) }}><Pencil size={16} /> Modifier</button> },
        ]} />
      {edit ? <EditionQuestion q={edit} series={series.data.series} onClose={() => setEdit(null)} onOk={() => { setEdit(null); reload(); series.reload() }} onImage={() => reload()} /> : null}
    </>
  )
}

function EditionQuestion({ q, series, onClose, onOk, onImage }: { q: Partial<Question>; series: Serie[]; onClose: () => void; onOk: () => void; onImage: () => void }) {
  const [theme, setTheme] = useState(q.theme ?? series[0]?.id ?? '')
  const [enonce, setEnonce] = useState(q.q ?? '')
  const [choix, setChoix] = useState<string[]>(q.choices?.length ? [...q.choices] : ['', ''])
  const [bonnes, setBonnes] = useState<number[]>(q.good ?? [0])
  const [why, setWhy] = useState(q.why ?? '')
  const [sign, setSign] = useState(q.sign ?? '')
  const [ordre, setOrdre] = useState(q.ordre != null ? String(q.ordre) : '')
  const [actif, setActif] = useState(q.actif ?? true)
  const [image, setImage] = useState(q.image ?? null)
  const [suppr, setSuppr] = useState(false)
  const { busy, msg, run } = useAction()
  const ok = theme && enonce.trim() && why.trim() && choix.length >= 2 && choix.every((c) => c.trim()) && bonnes.length > 0
  const envoyer = () => run(async () => {
    const corps = { theme, q: enonce, choices: choix, good: bonnes, why, sign: sign || null, actif, ...(ordre ? { ordre: Number(ordre) } : {}) }
    await (q.id ? api(`/gestion/questions/${q.id}`, 'PUT', corps) : api('/gestion/questions', 'POST', corps))
    onOk()
  })
  const basculer = (i: number) => setBonnes((b) => (b.includes(i) ? b.filter((x) => x !== i) : [...b, i].sort()))
  return (
    <Modal title={q.id ? 'Modifier la question' : 'Nouvelle question'} onClose={onClose}>
      <div style={{ display: 'grid', gap: 14 }}>
        <div className="form">
          <label>Série<select value={theme} onChange={(e) => setTheme(e.target.value)}>{series.map((s) => <option key={s.id} value={s.id}>{s.titre}</option>)}</select></label>
          <label>Panneau affiché (facultatif)<select value={sign} onChange={(e) => setSign(e.target.value)}><option value="">Aucun</option>{(panneaux as { id: string; nom: string; groupe: string }[]).map((p) => <option key={p.id} value={p.id}>{p.nom}</option>)}</select></label>
        </div>
        <label>Énoncé<textarea rows={3} value={enonce} onChange={(e) => setEnonce(e.target.value)} maxLength={400} /></label>
        <div style={{ display: 'grid', gap: 8 }}>
          <span style={{ fontSize: 14, fontWeight: 500, color: '#d4d4d8' }}>Réponses (cochez la ou les bonnes)</span>
          {choix.map((c, i) => (
            <div key={i} className="row" style={{ flexWrap: 'nowrap', gap: 10 }}>
              <input type="checkbox" checked={bonnes.includes(i)} onChange={() => basculer(i)} aria-label={`Réponse ${LETTRES[i]} correcte`} />
              <b style={{ width: 18 }}>{LETTRES[i]}</b>
              <input value={c} onChange={(e) => setChoix(choix.map((x, j) => (j === i ? e.target.value : x)))} maxLength={200} aria-label={`Réponse ${LETTRES[i]}`} />
              {choix.length > 2 ? <button className="btn danger" aria-label={`Retirer la réponse ${LETTRES[i]}`} onClick={() => { setChoix(choix.filter((_, j) => j !== i)); setBonnes(bonnes.filter((x) => x !== i).map((x) => (x > i ? x - 1 : x))) }}><Trash2 size={15} /></button> : null}
            </div>
          ))}
          {choix.length < 5 ? <button className="btn" style={{ justifySelf: 'start' }} onClick={() => setChoix([...choix, ''])}><Plus size={15} /> Ajouter une réponse</button> : null}
        </div>
        <label>Explication montrée après la réponse<textarea rows={3} value={why} onChange={(e) => setWhy(e.target.value)} maxLength={800} /></label>
        <div className="form">
          <label>Ordre<input type="number" min={0} value={ordre} onChange={(e) => setOrdre(e.target.value)} placeholder="À la fin" /></label>
          <label className="case" style={{ paddingBottom: 10 }}><input type="checkbox" checked={actif} onChange={(e) => setActif(e.target.checked)} /> Utilisée dans l'appli</label>
        </div>
        {q.id ? <div><div style={{ fontSize: 14, fontWeight: 500, marginBottom: 6 }}>Image de la question</div><ImageEditable cle={`question-${q.id}`} image={image} enregistre onChange={(u) => { setImage(u); onImage() }} /></div> : <p className="muted" style={{ margin: 0 }}>Vous pourrez ajouter une image après avoir créé la question.</p>}
        {sign ? <p className="muted" style={{ margin: 0 }}>Panneau : {NOM_PANNEAU.get(sign)}</p> : null}
        <Msg msg={msg} />
        <div className="row between">
          <div className="row"><button className="btn primary" disabled={busy || !ok} onClick={envoyer}>{q.id ? 'Enregistrer' : 'Créer la question'}</button><button className="btn" onClick={onClose}>Annuler</button></div>
          {q.id ? <button className="btn danger" onClick={() => setSuppr(true)}><Trash2 size={15} /> Supprimer</button> : null}
        </div>
      </div>
      {suppr ? <Confirm title="Supprimer cette question ?" text="Elle disparaîtra de l'appli. Pour la cacher sans la perdre, décochez plutôt « Utilisée dans l'appli »." confirm="Supprimer" danger onClose={() => setSuppr(false)} onOk={() => run(async () => { await api(`/gestion/questions/${q.id}`, 'DELETE'); setSuppr(false); onOk() })} /> : null}
    </Modal>
  )
}
