import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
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

export function Table<T>({ rows, cols, onRow, empty = 'Aucune donnée.' }: { rows: T[]; cols: { h: string; c: (r: T) => ReactNode }[]; onRow?: (r: T) => void; empty?: string }) {
  return (
    <div className="table-wrap">
      <table>
        <thead><tr>{cols.map((c) => <th key={c.h}>{c.h}</th>)}</tr></thead>
        <tbody>
          {rows.length ? rows.map((r, i) => (
            <tr key={i} className={onRow ? 'click' : undefined} onClick={onRow ? () => onRow(r) : undefined} tabIndex={onRow ? 0 : undefined} onKeyDown={onRow ? (e) => e.key === 'Enter' && onRow(r) : undefined}>
              {cols.map((c) => <td key={c.h}>{c.c(r)}</td>)}
            </tr>
          )) : <tr><td colSpan={cols.length} className="empty">{empty}</td></tr>}
        </tbody>
      </table>
    </div>
  )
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
