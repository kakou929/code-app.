import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { CircleCheck, ChevronDown, ChevronRight, ChevronUp, Funnel, Search, X, CircleX } from 'lucide-react'
import { api, ApiError } from './api'

/** Charge une ressource de l'API, avec rechargement. */
export function useLoad<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const reload = useCallback(async () => {
    if (!path) return
    setError(null)
    try { setData(await api<T>(path)) } catch (e) { setError(e instanceof ApiError ? e.message : 'Une erreur est survenue.') }
  }, [path])
  useEffect(() => { reload() }, [reload])
  return { data, error, reload }
}

/** Exécute une action et garde le message de retour. */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null)
  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true); setMsg(null)
    try { await fn(); if (ok) setMsg({ text: ok }); dispatchEvent(new Event('code:maj')); return true }
    catch (e) { setMsg({ text: e instanceof ApiError ? e.message : 'Une erreur est survenue.', err: true }); return false }
    finally { setBusy(false) }
  }
  return { busy, msg, setMsg, run }
}

export const Msg = ({ msg }: { msg: { text: string; err?: boolean } | null }) => (msg ? <div className={`msg${msg.err ? ' err' : ''}`} role="status">{msg.text}</div> : null)
export const Loading = () => <p className="muted">Chargement…</p>
export const Err = ({ e, retry }: { e: string; retry: () => void }) => (
  <div className="msg err row between"><span>{e}</span><button className="btn" onClick={retry}>Réessayer</button></div>
)

export type Col<T> = { h: string; c: (r: T) => ReactNode; sort?: (r: T) => string | number; case?: boolean }
export type Filtre<T> = { label: string; options: [string, string][]; test: (r: T, v: string) => boolean }

/** Tableau avec recherche, filtres, tri, cases à cocher et pagination (ou version simple pour les fiches). */
export function Table<T>({ rows, cols, onRow, empty = 'Aucune donnée.', search, filtres = [], titre, simple, parPage: pp = 10 }: {
  rows: T[]; cols: Col<T>[]; onRow?: (r: T) => void; empty?: string; search?: (r: T) => string; filtres?: Filtre<T>[]; titre?: ReactNode; simple?: boolean; parPage?: number
}) {
  const [q, setQ] = useState('')
  const [voirFiltres, setVoirFiltres] = useState(false)
  const [valeurs, setValeurs] = useState<Record<number, string>>({})
  const [tri, setTri] = useState<{ i: number; asc: boolean } | null>(null)
  const [page, setPage] = useState(1)
  const [parPage, setParPage] = useState(pp)
  const [coches, setCoches] = useState<Set<number>>(new Set())
  const actifs = Object.values(valeurs).filter(Boolean).length
  let liste = rows.map((r, i) => ({ r, i }))
  if (!simple && search && q.trim()) { const m = q.trim().toLowerCase(); liste = liste.filter(({ r }) => search(r).toLowerCase().includes(m)) }
  filtres.forEach((f, k) => { const v = valeurs[k]; if (v) liste = liste.filter(({ r }) => f.test(r, v)) })
  if (tri && cols[tri.i]?.sort) { const f = cols[tri.i].sort!; liste = [...liste].sort((a, b) => { const x = f(a.r), y = f(b.r); return (x < y ? -1 : x > y ? 1 : 0) * (tri.asc ? 1 : -1) }) }
  const total = liste.length
  const nbPages = simple ? 1 : Math.max(1, Math.ceil(total / parPage))
  const p = Math.min(page, nbPages)
  const vus = simple ? liste : liste.slice((p - 1) * parPage, p * parPage)
  const tousCoches = vus.length > 0 && vus.every(({ i }) => coches.has(i))
  const cocher = (i: number) => setCoches((c) => { const n = new Set(c); if (n.has(i)) n.delete(i); else n.add(i); return n })
  const outils = !simple && (search || filtres.length || titre)
  const numeros = (() => {
    if (nbPages <= 7) return Array.from({ length: nbPages }, (_, i) => i + 1)
    const s = new Set([1, 2, 3, nbPages - 1, nbPages, p - 1, p, p + 1].filter((x) => x >= 1 && x <= nbPages))
    const l = [...s].sort((a, b) => a - b); const out: (number | '…')[] = []
    l.forEach((x, k) => { if (k && x - l[k - 1] > 1) out.push('…'); out.push(x) })
    return out
  })()
  return (
    <div className={simple ? 'table-wrap dt' : 'dt'}>
      {outils ? (
        <div className="dt-tools">
          {titre ? <div className="titre-tableau">{titre}</div> : null}
          {coches.size ? <span className="muted">{coches.size} sélectionné{coches.size > 1 ? 's' : ''}</span> : null}
          {search ? <div className="search"><Search size={18} /><input type="search" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} placeholder="Rechercher" aria-label="Rechercher dans le tableau" /></div> : null}
          {filtres.length ? (
            <button className={`filtre-btn${voirFiltres ? ' on' : ''}`} onClick={() => setVoirFiltres(!voirFiltres)} aria-label="Filtres" aria-expanded={voirFiltres}>
              <Funnel size={20} fill="currentColor" /><span className="n">{actifs}</span>
            </button>
          ) : null}
        </div>
      ) : null}
      {voirFiltres && filtres.length ? (
        <div className="filtres">
          {filtres.map((f, k) => (
            <label key={f.label}>{f.label}
              <select value={valeurs[k] ?? ''} onChange={(e) => { setValeurs({ ...valeurs, [k]: e.target.value }); setPage(1) }}>
                <option value="">Tous</option>
                {f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
          ))}
          {actifs ? <button className="btn lien" style={{ alignSelf: 'end' }} onClick={() => setValeurs({})}>Effacer les filtres</button> : null}
        </div>
      ) : null}
      <div className="table-wrap">
        <table>
          <thead><tr>
            {!simple ? <th className="case"><input type="checkbox" aria-label="Tout sélectionner" checked={tousCoches} onChange={() => setCoches((c) => { const n = new Set(c); vus.forEach(({ i }) => (tousCoches ? n.delete(i) : n.add(i))); return n })} /></th> : null}
            {cols.map((c, i) => (
              <th key={c.h}>{c.sort ? (
                <button onClick={() => setTri(tri?.i === i ? { i, asc: !tri.asc } : { i, asc: true })} aria-label={`Trier par ${c.h}`}>
                  {c.h}{tri?.i === i ? (tri.asc ? <ChevronUp size={16} /> : <ChevronDown size={16} />) : <ChevronDown size={16} />}
                </button>
              ) : c.h}</th>
            ))}
          </tr></thead>
          <tbody>
            {vus.length ? vus.map(({ r, i }) => (
              <tr key={i} className={onRow ? 'click' : undefined} onClick={onRow ? () => onRow(r) : undefined} tabIndex={onRow ? 0 : undefined} onKeyDown={onRow ? (e) => e.key === 'Enter' && onRow(r) : undefined}>
                {!simple ? <td className="case" onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label="Sélectionner la ligne" checked={coches.has(i)} onChange={() => cocher(i)} /></td> : null}
                {cols.map((c) => <td key={c.h}>{c.c(r)}</td>)}
              </tr>
            )) : <tr><td colSpan={cols.length + (simple ? 0 : 1)} className="empty">{simple ? empty : <><div className="rond"><X size={22} /></div><b>{empty}</b></>}</td></tr>}
          </tbody>
        </table>
      </div>
      {!simple && total > 0 ? (
        <div className="dt-foot">
          <span className="muted">Affichage de {(p - 1) * parPage + 1} à {Math.min(total, p * parPage)} sur {total} résultat{total > 1 ? 's' : ''}</span>
          <div className="row">
            <div className="parpage"><span>par page</span><select value={parPage} onChange={(e) => { setParPage(Number(e.target.value)); setPage(1) }} aria-label="Lignes par page">{[10, 25, 50, 100].map((n) => <option key={n}>{n}</option>)}</select></div>
            {nbPages > 1 ? (
              <div className="pages" role="navigation" aria-label="Pages">
                {numeros.map((n, k) => n === '…' ? <button key={`x${k}`} disabled>…</button> : <button key={n} className={n === p ? 'on' : ''} onClick={() => setPage(n)} aria-current={n === p ? 'page' : undefined}>{n}</button>)}
                <button onClick={() => setPage(Math.min(nbPages, p + 1))} disabled={p === nbPages} aria-label="Page suivante"><ChevronRight size={16} /></button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}

/** En-tête de page : fil d'Ariane, grand titre, sous-titre et actions. */
export function PageHead({ trail, title, sub, children }: { trail?: string[]; title: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="head">
      <div>
        {trail?.length ? <div className="trail">{trail.map((t, i) => <span key={i} style={{ display: 'contents' }}>{i ? <ChevronRight size={16} /> : null}<span>{t}</span></span>)}</div> : null}
        <h1>{title}</h1>
        {sub ? <div className="sub">{sub}</div> : null}
      </div>
      {children ? <div className="row">{children}</div> : null}
    </div>
  )
}

/** Coche verte ou croix rouge, comme dans les tableaux des captures. */
export const Oui = ({ v, titre }: { v: boolean; titre?: string }) => (v ? <CircleCheck className="ok-ico" size={22} aria-label={titre ?? 'Oui'} /> : <CircleX className="ko-ico" size={22} aria-label={titre ?? 'Non'} />)

/** « il y a 3 jours » */
export const ilYa = (iso?: string | null) => {
  if (!iso) return '—'
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  const f = (n: number, u: string) => `il y a ${n} ${u}${n > 1 && !u.endsWith('s') ? 's' : ''}`
  if (s < 60) return "à l'instant"
  if (s < 3600) return f(Math.floor(s / 60), 'minute')
  if (s < 86400) return f(Math.floor(s / 3600), 'heure')
  if (s < 86400 * 7) return f(Math.floor(s / 86400), 'jour')
  if (s < 86400 * 30) return f(Math.floor(s / 86400 / 7), 'semaine')
  if (s < 86400 * 365) return `il y a ${Math.floor(s / 86400 / 30)} mois`
  return f(Math.floor(s / 86400 / 365), 'an')
}

const STATUTS: Record<string, [string, string]> = {
  nouvelle: ['Nouvelle', 'b-yellow'], confirmee: ['Confirmée', 'b-green'], refusee: ['Refusée', 'b-red'], annulee: ['Annulée par l\'élève', 'b-gray'],
  a_rappeler: ['À rappeler', 'b-yellow'], rappele: ['Rappelé', 'b-blue'], inscrit: ['Inscrit', 'b-green'], annule: ['Annulé', 'b-gray'],
}
export const Statut = ({ s }: { s: string }) => { const [l, c] = STATUTS[s] ?? [s, 'b-gray']; return <span className={`badge ${c}`}>{l}</span> }

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal card" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ marginBottom: 16 }}>
          <h2>{title}</h2>
          <button className="btn" onClick={onClose} aria-label="Fermer"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

/** Petite boîte de confirmation intégrée (les alertes du navigateur sont bloquées dans l'aperçu). */
export function Confirm({ title, text, confirm, danger, onOk, onClose }: { title: string; text: string; confirm: string; danger?: boolean; onOk: () => void; onClose: () => void }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="muted">{text}</p>
      <div className="row" style={{ marginTop: 16 }}>
        <button className={`btn ${danger ? 'danger' : 'primary'}`} onClick={onOk}>{confirm}</button>
        <button className="btn" onClick={onClose}>Annuler</button>
      </div>
    </Modal>
  )
}

export function Stat({ icon, label, value, hint }: { icon: ReactNode; label: string; value: ReactNode; hint?: ReactNode }) {
  return <div className="card stat"><div className="label">{icon}{label}</div><div className="value">{value}</div>{hint ? <div className="hint muted">{hint}</div> : null}</div>
}
