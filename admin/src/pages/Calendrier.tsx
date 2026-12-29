// Calendrier des examens : visite médicale, code (14 jours après), conduite (10 jours après le code).
// L'élève renseigne ses dates dans l'appli ; l'équipe peut les corriger ici. Chaque changement prévient l'élève.
import { useState } from 'react'
import { BellRing, CheckCheck } from 'lucide-react'
import { api, dateFr, dateHeure } from '../api'
import { useLoad, Loading, Err, Table, Modal, Msg, PageHead } from '../ui'

export type LigneCal = { eleveId: string; eleve: string; telephone: string; visite: string | null; code: string | null; conduite: string | null; phase: string | null; jour: number | null; total: number | null; joursAvantCode: number | null; joursAvantConduite: number | null }
export type Alerte = { id: string; type: string; eleve: string; message: string; creeLe: string; lue: boolean }

const PHASE: Record<string, [string, string]> = { code: ['Révise le code', 'b-blue'], 'jour-code': ['Code aujourd\'hui', 'b-yellow'], conduite: ['Prépare la conduite', 'b-blue'], 'jour-conduite': ['Conduite aujourd\'hui', 'b-yellow'] }
const rebours = (j: number | null) => (j == null ? '' : j > 0 ? `J-${j}` : j === 0 ? 'aujourd\'hui' : 'passé')

export default function Calendrier() {
  const { data, error, reload } = useLoad<LigneCal[]>('/gestion/calendrier')
  const [fiche, setFiche] = useState<LigneCal | null>(null)
  if (error) return <Err e={error} retry={reload} />
  if (!data) return <Loading />
  const avecDates = data.filter((l) => l.visite || l.code)
  const semaine = data.filter((l) => [l.joursAvantCode, l.joursAvantConduite].some((j) => j != null && j >= 0 && j <= 7)).length
  return (
    <>
      <PageHead trail={['Élèves', 'Calendrier']} title="Calendrier des examens" sub={<>{avecDates.length} élève{avecDates.length > 1 ? 's' : ''} avec des dates · <b>{semaine}</b> examen{semaine > 1 ? 's' : ''} dans les 7 jours</>} />
      <p className="muted" style={{ marginTop: -14, marginBottom: 20 }}>Après sa visite médicale, l'élève renseigne la date dans l'appli : le code est prévu 14 jours après, la conduite 10 jours après le code. Chaque jour, il reçoit son programme (15 panneaux, 3 cours toutes les 4 heures). Le jour de chaque examen, une alerte arrive ici.</p>
      <Alertes />
      <Table rows={data} onRow={setFiche} search={(l) => `${l.eleve} ${l.telephone}`} filtres={[{ label: 'Étape', options: [['code', 'Révise le code'], ['jour-code', 'Code aujourd\'hui'], ['conduite', 'Prépare la conduite'], ['jour-conduite', 'Conduite aujourd\'hui'], ['aucune', 'Sans dates']], test: (l, v) => (v === 'aucune' ? !l.visite && !l.code : l.phase === v) }]} empty="Aucun élève pour le moment." cols={[
        { h: 'Élève', c: (l) => <b>{l.eleve}</b> },
        { h: 'Visite médicale', c: (l) => dateFr(l.visite), sort: (l) => l.visite ?? '' },
        { h: 'Code', c: (l) => (l.code ? <>{dateFr(l.code)} <span className="muted">{rebours(l.joursAvantCode)}</span></> : '—'), sort: (l) => l.code ?? '9' },
        { h: 'Conduite', c: (l) => (l.conduite ? <>{dateFr(l.conduite)} <span className="muted">{rebours(l.joursAvantConduite)}</span></> : '—'), sort: (l) => l.conduite ?? '9' },
        { h: 'Étape', c: (l) => (l.phase ? <span className={`badge ${PHASE[l.phase][1]}`}>{PHASE[l.phase][0]}{l.jour ? ` · jour ${l.jour}/${l.total}` : ''}</span> : <span className="muted">—</span>) },
      ]} />
      {fiche ? <Modifier l={fiche} onClose={() => setFiche(null)} onDone={() => { setFiche(null); reload() }} /> : null}
    </>
  )
}

function Modifier({ l, onClose, onDone }: { l: LigneCal; onClose: () => void; onDone: () => void }) {
  const [visite, setVisite] = useState(l.visite ?? '')
  const [code, setCode] = useState(l.code ?? '')
  const [conduite, setConduite] = useState(l.conduite ?? '')
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const enregistrer = async () => {
    setBusy(true); setMsg(null)
    try {
      const b: Record<string, string | null> = {}
      if (visite !== (l.visite ?? '')) b.visite = visite || null
      if (code !== (l.code ?? '')) b.code = code || null
      if (conduite !== (l.conduite ?? '')) b.conduite = conduite || null
      await api(`/gestion/calendrier/${l.eleveId}`, 'PUT', b)
      onDone()
    } catch (e) { setMsg({ text: (e as Error).message, err: true }) } finally { setBusy(false) }
  }
  return (
    <Modal title={`Calendrier de ${l.eleve}`} onClose={onClose}>
      <div style={{ display: 'grid', gap: 12 }}>
        <label>Visite médicale<input type="date" value={visite} onChange={(e) => setVisite(e.target.value)} /></label>
        <label>Examen du code<input type="date" value={code} onChange={(e) => setCode(e.target.value)} /></label>
        <label>Examen de conduite<input type="date" value={conduite} onChange={(e) => setConduite(e.target.value)} /></label>
        <p className="muted" style={{ margin: 0 }}>Si vous changez seulement la visite, le code passe 14 jours après et la conduite 10 jours après le code. L'élève reçoit une notification avec ses nouvelles dates.</p>
        <Msg msg={msg} />
        <button className="btn accent" disabled={busy} onClick={enregistrer}>Enregistrer et prévenir l'élève</button>
      </div>
    </Modal>
  )
}

/** Alertes du calendrier : dates renseignées par les élèves, jour du code, jour de la conduite. */
export function Alertes({ max = 6 }: { max?: number }) {
  const { data, reload } = useLoad<Alerte[]>('/gestion/alertes')
  if (!data) return null
  const nonLues = data.filter((a) => !a.lue).length
  return (
    <div className="card" style={{ marginBottom: 24 }}>
      <div className="row between" style={{ marginBottom: 10, gap: 12, flexWrap: 'wrap' }}>
        <h2 style={{ margin: 0, fontSize: 18, display: 'flex', alignItems: 'center', gap: 8 }}><BellRing size={18} /> Alertes du calendrier</h2>
        <div className="row" style={{ gap: 8 }}>
          <span className={`badge ${nonLues ? 'b-yellow' : 'b-green'}`}>{nonLues ? `${nonLues} nouvelle${nonLues > 1 ? 's' : ''}` : 'Tout est lu'}</span>
          {nonLues ? <button className="btn" onClick={() => api('/gestion/alertes/lues', 'POST').then(reload).catch(() => undefined)}><CheckCheck size={16} /> Tout marquer comme lu</button> : null}
        </div>
      </div>
      {data.length === 0 ? <p className="muted" style={{ margin: 0 }}>Les dates renseignées par les élèves et les jours d'examen apparaîtront ici.</p> : (
        <div style={{ display: 'grid', gap: 6 }}>
          {data.slice(0, max).map((a) => (
            <div key={a.id} className="row between" style={{ gap: 12, padding: '8px 0', borderTop: '1px solid var(--line)' }}>
              <div><b>{a.eleve}</b> · {a.message}</div>
              <span className="muted" style={{ whiteSpace: 'nowrap', fontWeight: a.lue ? 400 : 700 }}>{dateHeure(a.creeLe)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
