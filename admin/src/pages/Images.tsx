// Images des rubriques de l'appli élèves : changer l'image d'une rubrique ou remettre celle d'origine.
// L'image est réduite dans le navigateur (1200 px au plus, JPEG) avant l'envoi.
import { useRef, useState } from 'react'
import { ImageUp, RotateCcw } from 'lucide-react'
import { api, envoyerImage, urlImage } from '../api'
import { useLoad, Loading, Err, Msg, Confirm } from '../ui'

type Rubrique = { cle: string; nom: string; ou: string; image: string | null; majLe: string | null }

export async function reduire(f: File): Promise<Blob> {
  const img = await createImageBitmap(f)
  const k = Math.min(1, 1200 / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * k)
  c.height = Math.round(img.height * k)
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return new Promise((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error('Image illisible'))), 'image/jpeg', 0.85))
}

export default function Images() {
  const l = useLoad<Rubrique[]>('/gestion/images')
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [aRemettre, setARemettre] = useState<Rubrique | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const cible = useRef<string>('')

  const choisir = (cle: string) => { cible.current = cle; input.current?.click() }
  const envoyer = async (f: File | undefined) => {
    if (!f) return
    const cle = cible.current
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { setMsg({ text: 'Choisissez une image JPEG, PNG ou WebP.', err: true }); return }
    setBusy(cle); setMsg(null)
    try {
      await envoyerImage(cle, await reduire(f))
      setMsg({ text: 'Image changée. L\'appli l\'affichera à sa prochaine ouverture.' })
      l.reload()
    } catch (e) {
      setMsg({ text: (e as Error).message, err: true })
    } finally { setBusy(null); if (input.current) input.current.value = '' }
  }
  const remettre = async (r: Rubrique) => {
    setBusy(r.cle); setMsg(null)
    try { await api(`/gestion/images/${r.cle}`, 'DELETE'); setMsg({ text: `Image d'origine remise pour « ${r.nom} ».` }); l.reload() }
    catch (e) { setMsg({ text: (e as Error).message, err: true }) }
    finally { setBusy(null) }
  }

  return (
    <>
      <h1>Images des rubriques</h1>
      <p className="muted" style={{ marginTop: -6, maxWidth: 680 }}>Changez l'image de chaque rubrique de l'appli élèves. Sans image choisie, l'appli garde son illustration d'origine. Formats acceptés : JPEG, PNG ou WebP.</p>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => envoyer(e.target.files?.[0])} />
      <Msg msg={msg} />
      {l.error ? <Err e={l.error} retry={l.reload} /> : !l.data ? <Loading /> : (
        <div className="grid2" style={{ marginTop: 12 }}>
          {(l.data ?? []).map((r) => (
            <div key={r.cle} className="card" style={{ display: 'grid', gap: 12 }}>
              <div style={{ aspectRatio: '16 / 9', borderRadius: 10, overflow: 'hidden', background: 'var(--panel-2)', display: 'grid', placeItems: 'center' }}>
                {r.image ? <img src={urlImage(r.image)} alt={`Image de la rubrique ${r.nom}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span className="muted">Image d'origine de l'appli</span>}
              </div>
              <div>
                <strong>{r.nom}</strong>
                <div className="muted" style={{ fontSize: 13 }}>{r.ou}</div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button className="btn accent" disabled={busy !== null} onClick={() => choisir(r.cle)}><ImageUp size={16} /> {busy === r.cle ? 'Envoi…' : r.image ? 'Changer l\'image' : 'Choisir une image'}</button>
                {r.image ? <button className="btn" disabled={busy !== null} onClick={() => setARemettre(r)}><RotateCcw size={16} /> Remettre l'origine</button> : null}
              </div>
            </div>
          ))}
        </div>
      )}
      {aRemettre ? <Confirm title="Remettre l'image d'origine ?" text={`L'image choisie pour « ${aRemettre.nom} » sera retirée.`} confirm="Remettre" onOk={() => { const r = aRemettre; setARemettre(null); remettre(r) }} onClose={() => setARemettre(null)} /> : null}
    </>
  )
}
