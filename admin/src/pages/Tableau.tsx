import { Award, CalendarDays, ClipboardList, GraduationCap, Building2, MessageSquareText, UsersRound, Trophy, Clock, Wallet, Megaphone, Star } from 'lucide-react'
import { dateFr, duree, fcfa, type Resume } from '../api'
import { useLoad, Loading, Err, Stat, Table, Statut, PageHead } from '../ui'
import type { PageProps } from '../App'
import { Alertes } from './Calendrier'

export default function Tableau({ session, go }: PageProps) {
  const { data, error, reload } = useLoad<Resume>('/gestion/resume')
  if (error) return <Err e={error} retry={reload} />
  if (!data) return <Loading />
  const total = Math.max(1, data.demandes)
  return (
    <>
      <PageHead title="Tableau de bord" sub={`Bonjour ${session.utilisateur.prenom}. ${data.demandesNouvelles ? `${data.demandesNouvelles} demande${data.demandesNouvelles > 1 ? 's' : ''} à traiter.` : 'Aucune demande en attente.'}`} />
      <div className="stats">
        <Stat icon={<ClipboardList size={18} />} label="Nouvelles demandes" value={data.demandesNouvelles} hint={`${data.demandes} au total`} />
        <Stat icon={<GraduationCap size={18} />} label="Élèves" value={data.eleves} hint={`${data.inscritsSemaine} inscrit${data.inscritsSemaine > 1 ? 's' : ''} cette semaine`} />
        <Stat icon={<Trophy size={18} />} label="Préparation moyenne" value={data.preparationMoyenne == null ? '—' : `${data.preparationMoyenne}/100`} hint={`${data.prets} élève${data.prets > 1 ? 's' : ''} prêt${data.prets > 1 ? 's' : ''} pour l'examen`} />
        {data.equipe != null ? <Stat icon={<UsersRound size={18} />} label="Équipe active" value={data.equipe} hint={`${data.autoEcoles} auto-école${data.autoEcoles > 1 ? 's' : ''} visibles`} /> : <Stat icon={<Building2 size={18} />} label="Votre auto-école" value="1" hint="Vos élèves et vos demandes" />}
      </div>
      <div className="stats">
        <Stat icon={<Clock size={18} />} label="Temps moyen dans l'appli" value={duree(data.tempsMoyenMinutes)} hint={`${data.examensPasses ?? 0} examen${(data.examensPasses ?? 0) > 1 ? 's' : ''} blanc${(data.examensPasses ?? 0) > 1 ? 's' : ''} passés`} />
        {data.promoARappeler != null ? <Stat icon={<Megaphone size={18} />} label="Promo 35 000 F à rappeler" value={data.promoARappeler} hint="Inscriptions reçues depuis l'appli" /> : null}
        {data.encaisse != null ? <Stat icon={<Wallet size={18} />} label="Encaissé" value={fcfa(data.encaisse)} hint={`${data.paiementsEnAttente ?? 0} formule${(data.paiementsEnAttente ?? 0) > 1 ? 's' : ''} en attente de paiement`} /> : null}
        <Stat icon={<MessageSquareText size={18} />} label="Messages à lire" value={data.messagesNonLus ?? 0} hint="Écrits par les élèves dans l'appli" />
        {data.paiementsDeclares != null ? <Stat icon={<Wallet size={18} />} label="Paiements à vérifier" value={data.paiementsDeclares} hint="Wave et Orange Money déclarés par les élèves" /> : null}
        <Stat icon={<Star size={18} />} label="Moyenne des notes" value={data.noteMoyenne != null ? `${String(data.noteMoyenne).replace('.', ',')}/20` : '—'} hint="Notes données aux élèves" />
        <Stat icon={<Award size={18} />} label="Attestations délivrées" value={data.attestations ?? 0} hint="Formations terminées" />
        <Stat icon={<CalendarDays size={18} />} label="Examens dans les 7 jours" value={data.examens7Jours ?? 0} hint="Code et conduite, selon le calendrier" />
      </div>
      <Alertes max={4} />
      <div className="grid2">
        {data.inscriptionsParJour ? <Barres titre="Inscriptions, 14 derniers jours" points={data.inscriptionsParJour.map((p) => ({ label: jourCourt(p.jour), tip: jourLong(p.jour), valeur: p.n }))} format={(n) => `${n} élève${n > 1 ? 's' : ''}`} /> : null}
        {data.encaissementsParJour ? <Barres titre="Encaissements, 14 derniers jours" points={data.encaissementsParJour.map((p) => ({ label: jourCourt(p.jour), tip: jourLong(p.jour), valeur: p.n }))} format={fcfa} /> : null}
        {data.repartitionPreparation ? <Barres titre="Élèves par niveau de préparation (sur 100)" points={data.repartitionPreparation.map((p) => ({ label: p.tranche, valeur: p.n }))} format={(n) => `${n} élève${n > 1 ? 's' : ''}`} tousLesLibelles /> : null}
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
          <Table simple rows={data.dernieresDemandes} empty="Aucune demande." onRow={() => go('demandes')} cols={[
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

const jourCourt = (j: string) => String(Number(j.slice(8, 10)))
const jourLong = (j: string) => new Date(j + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })

/** Histogramme simple : une seule série, survol pour lire la valeur, plus haute valeur écrite. */
function Barres({ titre, points, format, tousLesLibelles }: { titre: string; points: { label: string; tip?: string; valeur: number }[]; format: (n: number) => string; tousLesLibelles?: boolean }) {
  const max = Math.max(1, ...points.map((p) => p.valeur))
  const total = points.reduce((s, p) => s + p.valeur, 0)
  const iMax = points.findIndex((p) => p.valeur === max)
  return (
    <div className="card">
      <div className="row between" style={{ marginBottom: 12 }}><h2>{titre}</h2><span className="muted">Total : <b style={{ color: 'var(--ink)' }}>{format(total)}</b></span></div>
      <div role="img" aria-label={`${titre} : ${points.map((p) => `${p.tip ?? p.label} ${format(p.valeur)}`).join(', ')}`} style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: 150, borderBottom: '1px solid var(--line)', paddingTop: 22 }}>
        {points.map((p, i) => (
          <div key={i} title={`${p.tip ?? p.label} : ${format(p.valeur)}`} style={{ flex: 1, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center', position: 'relative', cursor: 'default' }}>
            {i === iMax && p.valeur > 0 ? <span style={{ position: 'absolute', top: `calc(${100 - (p.valeur / max) * 100}% - 20px)`, fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap' }}>{format(p.valeur)}</span> : null}
            <div style={{ width: '70%', maxWidth: 40, height: `${(p.valeur / max) * 100}%`, minHeight: p.valeur ? 3 : 0, background: 'var(--blue)', borderRadius: '4px 4px 0 0' }} />
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 2, marginTop: 6 }}>
        {points.map((p, i) => <span key={i} className="muted" style={{ flex: 1, textAlign: 'center', fontSize: 11, whiteSpace: 'nowrap', overflow: 'hidden' }}>{tousLesLibelles || i % 3 === 0 || i === points.length - 1 ? p.label : ''}</span>)}
      </div>
    </div>
  )
}
