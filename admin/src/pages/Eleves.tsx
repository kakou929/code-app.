import { useState } from 'react'
import { FileDown } from 'lucide-react'
import { dateFr, dateHeure, duree, fcfa, telFr, type Eleve, type AutoEcole, type FicheEleve } from '../api'
import { useLoad, Loading, Err, Table, Modal, PageHead } from '../ui'
import { releve } from '../pdf'
import { NotesEleve } from './Notes'

export default function Eleves() {
  const { data, error, reload } = useLoad<Eleve[]>('/gestion/eleves')
  const ecoles = useLoad<AutoEcole[]>('/gestion/auto-ecoles')
  const [fiche, setFiche] = useState<Eleve | null>(null)
  if (error) return <Err e={error} retry={reload} />
  if (!data) return <Loading />
  const nomEcole = (id: string | null) => ecoles.data?.find((a) => a.id === id)?.nom ?? '—'
  return (
    <>
      <PageHead trail={['Élèves', 'Liste']} title="Élèves" sub={`${data.length} élève${data.length > 1 ? 's' : ''} inscrit${data.length > 1 ? 's' : ''} dans l'appli`} />
      <Table rows={data} onRow={setFiche} search={(e) => `${e.prenom} ${e.nom} ${e.telephone}`}
        filtres={[{ label: 'Auto-école', options: (ecoles.data ?? []).map((a) => [a.id, a.nom]), test: (e, v) => e.autoEcoleId === v }, { label: 'Formule', options: [['illimite', 'Payée'], ['gratuit', 'Pas encore']], test: (e, v) => !!e.acces === (v === 'illimite') }, { label: 'Prêt pour l\'examen', options: [['oui', 'Oui (85 et plus)'], ['non', 'Pas encore']], test: (e, v) => ((e.resume?.preparation ?? 0) >= 85) === (v === 'oui') }]} empty="Les élèves inscrits dans l'appli apparaîtront ici." cols={[
        { h: 'Élève', c: (e) => <b>{e.prenom} {e.nom}</b> },
        { h: 'Téléphone', c: (e) => telFr(e.telephone) },
        { h: 'Auto-école', c: (e) => nomEcole(e.autoEcoleId) },
        { h: 'Préparation', c: (e) => e.resume ? <div style={{ minWidth: 110 }}><b>{e.resume.preparation}/100</b><div className="bar" style={{ marginTop: 4 }}><span style={{ width: `${e.resume.preparation}%`, background: e.resume.preparation >= 85 ? 'var(--green)' : 'var(--yellow)' }} /></div></div> : <span className="muted">—</span> },
        { h: 'Temps', c: (e) => duree(e.resume?.tempsMinutes) },
        { h: 'Dernier examen', c: (e) => (e.resume?.dernierExamen != null ? <b style={{ color: e.resume.dernierExamen >= 35 ? 'var(--green)' : 'var(--red)' }}>{e.resume.dernierExamen}/40</b> : '—') },
        { h: 'Formule', c: (e) => (e.acces ? <span className="badge b-green">Payée</span> : <span className="badge b-gray">Pas encore</span>) },
      ]} />
      {fiche ? <FicheEleveModal id={fiche.id} onClose={() => setFiche(null)} /> : null}
    </>
  )
}

function FicheEleveModal({ id, onClose }: { id: string; onClose: () => void }) {
  const { data: e, error, reload } = useLoad<FicheEleve>(`/gestion/eleves/${id}`)
  return (
    <Modal title={e ? `${e.prenom} ${e.nom}` : 'Élève'} onClose={onClose}>
      {error ? <Err e={error} retry={reload} /> : !e ? <Loading /> : (
        <>
          <div className="row between" style={{ alignItems: 'flex-start', gap: 12 }}>
            <div>
              <p style={{ margin: 0 }}>Téléphone : {telFr(e.telephone)} · Permis {e.categorie} · {e.autoEcole ?? 'Sans auto-école'}</p>
              <p className="muted" style={{ margin: '4px 0 0' }}>Inscrit le {dateFr(e.creeLe)} · Date d'examen : {dateFr(e.dateExamen)} · Formule {e.acces ? 'payée' : 'pas encore payée'}</p>
            </div>
            <button className="btn accent" onClick={() => releve(e)}><FileDown size={16} /> Relevé PDF</button>
          </div>
          <NotesEleve eleve={{ id: e.id, autoEcoleId: e.autoEcoleId }} />
          {e.resume ? (
            <>
              <div className="stats" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', marginTop: 14 }}>
                {[['Préparation', `${e.resume.preparation}/100`], ['Questions faites', e.resume.vues], ['Examens blancs', e.resume.examens], ['Dernier examen', e.resume.dernierExamen != null ? `${e.resume.dernierExamen}/40` : '—'], ['Temps dans l\'appli', duree(e.resume.tempsMinutes)], ['Panneaux vus', e.resume.panneauxVus?.length ?? 0], ['Leçons ouvertes', e.resume.leconsVues?.length ?? 0], ['Heures de conduite', `${e.resume.heuresConduite} h`]].map(([l, v]) => (
                  <div key={l as string} className="card stat" style={{ padding: 14 }}><div className="label">{l}</div><div className="value" style={{ fontSize: 22 }}>{v}</div></div>
                ))}
              </div>
              {e.resume.examensListe?.length ? (
                <>
                  <h3 style={{ margin: '16px 0 8px' }}>Examens blancs</h3>
                  <Table simple rows={e.resume.examensListe.slice(0, 10)} cols={[
                    { h: 'Date', c: (x) => dateHeure(x.le) },
                    { h: 'Durée', c: (x) => `${Math.floor(x.secondes / 60)} min` },
                    { h: 'Note', c: (x) => <b style={{ color: x.score >= 35 ? 'var(--green)' : 'var(--red)' }}>{x.score}/{x.total}</b> },
                  ]} />
                </>
              ) : null}
              <h3 style={{ margin: '16px 0 8px' }}>Panneaux vus</h3>
              <p className="muted">{e.resume.panneauxVus?.join(' · ') || 'Aucun pour le moment.'}</p>
              <h3 style={{ margin: '16px 0 8px' }}>Leçons ouvertes</h3>
              <p className="muted">{e.resume.leconsVues?.join(' · ') || 'Aucune pour le moment.'}</p>
            </>
          ) : <p className="muted">Pas encore de progression envoyée par l'appli.</p>}
          {e.commandes.length ? (
            <>
              <h3 style={{ margin: '16px 0 8px' }}>Paiements</h3>
              {e.commandes.map((c) => <p key={c.id} style={{ margin: '4px 0' }}><b>{c.formule}</b> · {fcfa(c.paye)} payés sur {fcfa(c.total)} · reste {fcfa(c.reste)}</p>)}
            </>
          ) : null}
          {e.majLe ? <p className="muted">Dernière mise à jour : {dateHeure(e.majLe)}</p> : null}
        </>
      )}
    </Modal>
  )
}
