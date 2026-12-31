// Lancer une offre : préparer une affiche (image, titre, texte, bouton), puis la lancer.
// Au lancement, l'affiche apparaît sur l'accueil de l'appli de tous les élèves et une notification générale part.
import { useRef, useState } from 'react'
import { ImageUp, Pencil, Plus, Rocket, Square, Trash2 } from 'lucide-react'
import { api, dateHeure, envoyerImage, urlImage } from '../api'
import { useLoad, useAction, Loading, Err, Msg, Modal, PageHead, Confirm } from '../ui'
import { reduire } from './Images'

export type Affiche = { id: string; titre: string; texte: string; action: string; finLe: string | null; statut: 'brouillon' | 'lancee' | 'arretee'; creeLe: string; lanceeLe: string | null; image: string | null }

const ACTIONS: Record<string, string> = {
  aucune: 'Pas de bouton',
  promo: 'Je m\'inscris à la promo',
  formules: 'Voir les formules',
  conduite: 'Réserver une conduite',
}
const STATUTS: Record<Affiche['statut'], [string, string]> = {
  brouillon: ['Pas encore lancée', 'b-gray'],
  lancee: ['Lancée', 'b-green'],
  arretee: ['Arrêtée', 'b-yellow'],
}

export default function Affiches() {
  const l = useLoad<Affiche[]>('/gestion/affiches')
  const eleves = useLoad<unknown[]>('/gestion/eleves')
  const [edit, setEdit] = useState<Affiche | 'nouvelle' | null>(null)
  const [lancer, setLancer] = useState<Affiche | null>(null)
  const [arreter, setArreter] = useState<Affiche | null>(null)
  const [suppr, setSuppr] = useState<Affiche | null>(null)
  const { msg, run } = useAction()
  const nb = eleves.data?.length
  if (l.error) return <Err e={l.error} retry={l.reload} />
  if (!l.data) return <Loading />
  return (
    <>
      <PageHead trail={['Offres', 'Lancer une offre']} title="Lancer une offre" sub="Préparez l'affiche, puis lancez-la : elle apparaît sur l'accueil de l'appli de tous les élèves, et chacun reçoit une notification avec un son.">
        <button className="btn primary" onClick={() => setEdit('nouvelle')}><Plus size={18} /> Nouvelle affiche</button>
      </PageHead>
      <Msg msg={msg} />
      {l.data.length === 0 ? (
        <div className="card muted">Aucune affiche pour l'instant. Cliquez sur « Nouvelle affiche » pour préparer votre première offre.</div>
      ) : (
        <div className="grid2" style={{ marginTop: 12 }}>
          {l.data.map((a) => {
            const [lib, cls] = STATUTS[a.statut]
            return (
              <div key={a.id} className="card" style={{ display: 'grid', gap: 12 }}>
                <div style={{ aspectRatio: '4 / 5', maxHeight: 360, borderRadius: 12, overflow: 'hidden', background: 'var(--panel-2)', display: 'grid', placeItems: 'center' }}>
                  {a.image ? <img src={urlImage(a.image)} alt={`Affiche de l'offre ${a.titre}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span className="muted" style={{ padding: 16, textAlign: 'center' }}>Pas encore d'image : l'appli montrera le titre sur un fond bleu.</span>}
                </div>
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <b style={{ fontSize: 17 }}>{a.titre}</b>
                  <span className={`badge ${cls}`}>{lib}</span>
                </div>
                {a.texte ? <p style={{ margin: 0 }}>{a.texte}</p> : null}
                <p className="muted" style={{ margin: 0, fontSize: 13 }}>
                  Bouton : {ACTIONS[a.action] ?? a.action}{a.finLe ? ` · jusqu'au ${new Date(a.finLe).toLocaleDateString('fr-FR')}` : ''}{a.lanceeLe ? ` · lancée le ${dateHeure(a.lanceeLe)}` : ''}
                </p>
                <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                  {a.statut !== 'lancee'
                    ? <button className="btn accent" onClick={() => setLancer(a)}><Rocket size={16} /> {a.statut === 'arretee' ? 'Relancer' : 'Lancer l\'offre'}</button>
                    : <button className="btn" onClick={() => setArreter(a)}><Square size={16} /> Arrêter</button>}
                  <button className="btn" onClick={() => setEdit(a)}><Pencil size={16} /> Modifier</button>
                  <button className="btn lien gris" onClick={() => setSuppr(a)}><Trash2 size={16} /> Supprimer</button>
                </div>
              </div>
            )
          })}
        </div>
      )}
      {edit ? <EditAffiche a={edit === 'nouvelle' ? null : edit} onClose={() => setEdit(null)} onOk={() => { setEdit(null); l.reload() }} /> : null}
      {lancer ? (
        <Confirm title={`Lancer « ${lancer.titre} » ?`}
          text={lancer.statut === 'arretee'
            ? 'L\'affiche revient sur l\'accueil de l\'appli de tous les élèves. Ils ont déjà reçu la notification de cette offre, elle ne repart pas.'
            : `L'affiche apparaît sur l'accueil de l'appli de tous les élèves, et ${nb != null ? `les ${nb} élève${nb > 1 ? 's' : ''}` : 'tous les élèves'} reçoivent une notification avec un son.`}
          confirm={lancer.statut === 'arretee' ? 'Relancer' : 'Lancer et prévenir tout le monde'}
          onClose={() => setLancer(null)}
          onOk={() => { const a = lancer; setLancer(null); run(async () => { await api(`/gestion/affiches/${a.id}/lancer`, 'POST'); l.reload() }, a.statut === 'arretee' ? 'Offre relancée.' : 'Offre lancée : l\'affiche est sur l\'accueil et la notification est partie.') }} />
      ) : null}
      {arreter ? (
        <Confirm title={`Arrêter « ${arreter.titre} » ?`} text="L'affiche disparaît de l'accueil de l'appli. Vous pourrez la relancer plus tard." confirm="Arrêter"
          onClose={() => setArreter(null)}
          onOk={() => { const a = arreter; setArreter(null); run(async () => { await api(`/gestion/affiches/${a.id}/arreter`, 'POST'); l.reload() }, 'Offre arrêtée.') }} />
      ) : null}
      {suppr ? (
        <Confirm title={`Supprimer « ${suppr.titre} » ?`} text="L'affiche est effacée pour de bon. Les notifications déjà envoyées restent dans l'appli des élèves." confirm="Supprimer" danger
          onClose={() => setSuppr(null)}
          onOk={() => { const a = suppr; setSuppr(null); run(async () => { await api(`/gestion/affiches/${a.id}`, 'DELETE'); l.reload() }, 'Affiche supprimée.') }} />
      ) : null}
    </>
  )
}

function EditAffiche({ a, onClose, onOk }: { a: Affiche | null; onClose: () => void; onOk: () => void }) {
  const [titre, setTitre] = useState(a?.titre ?? '')
  const [texte, setTexte] = useState(a?.texte ?? '')
  const [action, setAction] = useState(a?.action ?? 'promo')
  const [finLe, setFinLe] = useState(a?.finLe ?? '')
  const [fichier, setFichier] = useState<File | null>(null)
  const [apercu, setApercu] = useState<string | null>(a?.image ? urlImage(a.image) : null)
  const input = useRef<HTMLInputElement>(null)
  const { busy, msg, run } = useAction()
  const choisir = (f: File | undefined) => {
    if (!f) return
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { alert('Choisissez une image JPEG, PNG ou WebP.'); return }
    setFichier(f); setApercu(URL.createObjectURL(f))
  }
  const enregistrer = () => run(async () => {
    const corps = { titre: titre.trim(), texte: texte.trim(), action, finLe: finLe || undefined }
    const x = a ? await api<Affiche>(`/gestion/affiches/${a.id}`, 'PUT', corps) : await api<Affiche>('/gestion/affiches', 'POST', corps)
    if (fichier) await envoyerImage(`affiche-${x.id}`, await reduire(fichier))
    onOk()
  })
  return (
    <Modal title={a ? 'Modifier l\'affiche' : 'Nouvelle affiche'} onClose={onClose}>
      <div style={{ display: 'grid', gap: 14 }}>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => choisir(e.target.files?.[0])} />
        <div style={{ display: 'grid', gridTemplateColumns: '140px 1fr', gap: 14, alignItems: 'center' }}>
          <div style={{ aspectRatio: '4 / 5', borderRadius: 10, overflow: 'hidden', background: 'var(--panel-2)', display: 'grid', placeItems: 'center' }}>
            {apercu ? <img src={apercu} alt="Aperçu de l'affiche" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span className="muted" style={{ fontSize: 12, textAlign: 'center', padding: 8 }}>Pas d'image</span>}
          </div>
          <div style={{ display: 'grid', gap: 8 }}>
            <button className="btn" onClick={() => input.current?.click()}><ImageUp size={16} /> {apercu ? 'Changer l\'image' : 'Choisir l\'image de l\'affiche'}</button>
            <span className="muted" style={{ fontSize: 13 }}>Format portrait conseillé (par exemple 1080 × 1350). JPEG, PNG ou WebP.</span>
          </div>
        </div>
        <label>Titre de l'offre<input value={titre} onChange={(e) => setTitre(e.target.value)} maxLength={80} placeholder="Ex. Permis B à 35 000 F" /></label>
        <label>Texte (facultatif)<textarea rows={3} value={texte} onChange={(e) => setTexte(e.target.value)} maxLength={240} placeholder="Ex. Code et conduite, jusqu'au 31 janvier." /></label>
        <div className="form">
          <label>Bouton sous l'affiche<select value={action} onChange={(e) => setAction(e.target.value)}>{Object.entries(ACTIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>Fin de l'offre (facultatif)<input type="date" value={finLe} onChange={(e) => setFinLe(e.target.value)} /></label>
        </div>
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>L'affiche reste invisible pour les élèves tant que vous ne cliquez pas sur « Lancer l'offre ».</p>
        <Msg msg={msg} />
        <div className="row">
          <button className="btn primary" disabled={busy || !titre.trim()} onClick={enregistrer}>Enregistrer</button>
          <button className="btn" onClick={onClose}>Annuler</button>
        </div>
      </div>
    </Modal>
  )
}
