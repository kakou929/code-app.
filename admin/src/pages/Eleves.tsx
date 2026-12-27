import { useState } from 'react'
import { Search } from 'lucide-react'
import { dateFr, dateHeure, telFr, type Eleve, type AutoEcole } from '../api'
import { useLoad, Loading, Err, Table, Modal } from '../ui'

export default function Eleves() {
  const { data, error, reload } = useLoad<Eleve[]>('/gestion/eleves')
  const ecoles = useLoad<AutoEcole[]>('/gestion/auto-ecoles')
  const [q, setQ] = useState('')
  const [fiche, setFiche] = useState<Eleve | null>(null)
  if (error) return <Err e={error} retry={reload} />
  if (!data) return <Loading />
  const nomEcole = (id: string | null) => ecoles.data?.find((a) => a.id === id)?.nom ?? '—'
  const list = data.filter((e) => `${e.prenom} ${e.nom} ${e.telephone}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <>
      <div className="row between"><h1>{data.length} élève{data.length > 1 ? 's' : ''}</h1>
        <div className="search" style={{ width: 280, maxWidth: '100%' }}><Search size={18} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un élève" aria-label="Rechercher un élève" /></div>
      </div>
      <Table rows={list} onRow={setFiche} empty="Les élèves inscrits dans l'appli apparaîtront ici." cols={[
        { h: 'Élève', c: (e) => <b>{e.prenom} {e.nom}</b> },
        { h: 'Téléphone', c: (e) => telFr(e.telephone) },
        { h: 'Auto-école', c: (e) => nomEcole(e.autoEcoleId) },
        { h: 'Préparation', c: (e) => e.resume ? <div style={{ minWidth: 110 }}><b>{e.resume.preparation}/100</b><div className="bar" style={{ marginTop: 4 }}><span style={{ width: `${e.resume.preparation}%`, background: e.resume.preparation >= 85 ? 'var(--green)' : 'var(--yellow)' }} /></div></div> : <span className="muted">—</span> },
        { h: 'Examen', c: (e) => dateFr(e.dateExamen) },
      ]} />
      {fiche ? (
        <Modal title={`${fiche.prenom} ${fiche.nom}`} onClose={() => setFiche(null)}>
          <p>Téléphone : {telFr(fiche.telephone)} · Permis {fiche.categorie} · {nomEcole(fiche.autoEcoleId)}</p>
          <p className="muted">Inscrit le {dateFr(fiche.creeLe)} · Date d'examen : {dateFr(fiche.dateExamen)}</p>
          {fiche.resume ? (
            <div className="stats" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))' }}>
              {[['Préparation', `${fiche.resume.preparation}/100`], ['Questions vues', fiche.resume.vues], ['Examens blancs', fiche.resume.examens], ['Dernier examen', fiche.resume.dernierExamen != null ? `${fiche.resume.dernierExamen}/40` : '—'], ['Leçons de théorie', fiche.resume.lecons], ['Heures de conduite', `${fiche.resume.heuresConduite} h`]].map(([l, v]) => (
                <div key={l as string} className="card stat" style={{ padding: 14 }}><div className="label">{l}</div><div className="value" style={{ fontSize: 24 }}>{v}</div></div>
              ))}
            </div>
          ) : <p className="muted">Pas encore de progression envoyée par l'appli.</p>}
          {fiche.majLe ? <p className="muted">Dernière mise à jour : {dateHeure(fiche.majLe)}</p> : null}
        </Modal>
      ) : null}
    </>
  )
}
