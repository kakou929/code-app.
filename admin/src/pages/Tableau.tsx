import { ClipboardList, GraduationCap, Building2, UsersRound, Trophy, Clock, Wallet } from 'lucide-react'
import { dateFr, duree, fcfa, type Resume } from '../api'
import { useLoad, Loading, Err, Stat, Table, Statut } from '../ui'
import type { PageProps } from '../App'

export default function Tableau({ session, go }: PageProps) {
  const { data, error, reload } = useLoad<Resume>('/gestion/resume')
  if (error) return <Err e={error} retry={reload} />
  if (!data) return <Loading />
  const total = Math.max(1, data.demandes)
  return (
    <>
      <h1>{data.demandesNouvelles ? `${data.demandesNouvelles} demande${data.demandesNouvelles > 1 ? 's' : ''} à traiter` : 'Aucune demande en attente'}</h1>
      <p className="muted" style={{ marginTop: -12 }}>Bonjour {session.utilisateur.prenom}.</p>
      <div className="stats">
        <Stat icon={<ClipboardList size={18} />} label="Nouvelles demandes" value={data.demandesNouvelles} hint={`${data.demandes} au total`} />
        <Stat icon={<GraduationCap size={18} />} label="Élèves" value={data.eleves} hint={`${data.inscritsSemaine} inscrit${data.inscritsSemaine > 1 ? 's' : ''} cette semaine`} />
        <Stat icon={<Trophy size={18} />} label="Préparation moyenne" value={data.preparationMoyenne == null ? '—' : `${data.preparationMoyenne}/100`} hint={`${data.prets} élève${data.prets > 1 ? 's' : ''} prêt${data.prets > 1 ? 's' : ''} pour l'examen`} />
        {data.equipe != null ? <Stat icon={<UsersRound size={18} />} label="Équipe active" value={data.equipe} hint={`${data.autoEcoles} auto-école${data.autoEcoles > 1 ? 's' : ''} visibles`} /> : <Stat icon={<Building2 size={18} />} label="Votre auto-école" value="1" hint="Vos élèves et vos demandes" />}
      </div>
      <div className="stats">
        <Stat icon={<Clock size={18} />} label="Temps moyen dans l'appli" value={duree(data.tempsMoyenMinutes)} hint={`${data.examensPasses ?? 0} examen${(data.examensPasses ?? 0) > 1 ? 's' : ''} blanc${(data.examensPasses ?? 0) > 1 ? 's' : ''} passés`} />
        {data.encaisse != null ? <Stat icon={<Wallet size={18} />} label="Encaissé" value={fcfa(data.encaisse)} hint={`${data.paiementsEnAttente ?? 0} formule${(data.paiementsEnAttente ?? 0) > 1 ? 's' : ''} en attente de paiement`} /> : null}
      </div>
      <div className="grid2">
        <div className="card">
          <h2 style={{ marginBottom: 14 }}>Demandes par état</h2>
          {(['nouvelle', 'confirmee', 'refusee', 'annulee'] as const).map((s) => (
            <div key={s} style={{ marginBottom: 12 }}>
              <div className="row between" style={{ marginBottom: 6 }}><Statut s={s} /><b>{data.parStatut[s] ?? 0}</b></div>
              <div className="bar"><span style={{ width: `${((data.parStatut[s] ?? 0) / total) * 100}%`, background: s === 'nouvelle' ? 'var(--yellow)' : s === 'confirmee' ? 'var(--green)' : s === 'refusee' ? 'var(--red)' : 'var(--muted)' }} /></div>
            </div>
          ))}
        </div>
        <div className="card">
          <div className="row between"><h2>Dernières demandes</h2><button className="btn" onClick={() => go('demandes')}>Tout voir</button></div>
          <Table rows={data.dernieresDemandes} empty="Aucune demande." onRow={() => go('demandes')} cols={[
            { h: 'Élève', c: (d) => d.eleve || '—' },
            { h: 'Auto-école', c: (d) => d.autoEcole },
            { h: 'Souhaité', c: (d) => `${dateFr(d.date)} ${d.creneau}` },
            { h: 'État', c: (d) => <Statut s={d.statut} /> },
          ]} />
        </div>
      </div>
    </>
  )
}
