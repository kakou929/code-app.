import { useEffect, useRef, useState } from 'react'
import { Check, MapPin, Navigation, Phone, X } from 'lucide-react'
import { api, dateFr, dateHeure, telFr, type Demande, type Moniteur, type Vehicule } from '../api'
import { useLoad, useAction, Loading, Err, Msg, Statut, Modal, PageHead } from '../ui'

const FILTRES = [['nouvelle', 'À traiter'], ['confirmee', 'Confirmées'], ['refusee', 'Refusées'], ['annulee', 'Annulées'], ['', 'Toutes']] as const

export default function Demandes() {
  const { data, error, reload } = useLoad<Demande[]>('/gestion/demandes')
  const [filtre, setFiltre] = useState<string>('nouvelle')
  const [ouverte, setOuverte] = useState<{ d: Demande; statut: 'confirmee' | 'refusee' } | null>(null)
  if (error) return <Err e={error} retry={reload} />
  if (!data) return <Loading />
  const list = data.filter((d) => !filtre || d.statut === filtre)
  return (
    <>
      <PageHead trail={['Réservations et demandes', 'Liste']} title="Réservations et demandes" sub="Inscriptions, leçons et commandes de véhicule envoyées depuis l'appli." />
      <div className="chips">
        {FILTRES.map(([k, l]) => <button key={k} className={`chip${filtre === k ? ' on' : ''}`} onClick={() => setFiltre(k)}>{l} ({data.filter((d) => !k || d.statut === k).length})</button>)}
      </div>
      {list.length === 0 ? <div className="card empty">Aucune demande ici.</div> : null}
      <div className="grid2">
        {list.map((d) => (
          <div key={d.id} className="card" style={{ display: 'grid', gap: 8 }}>
            <div className="row between"><b>{d.type === 'inscription' ? 'Inscription' : d.type === 'vehicule' ? 'Commande de véhicule' : 'Leçon de conduite'}</b><Statut s={d.statut} /></div>
            <div>{d.eleve ? `${d.eleve.prenom} ${d.eleve.nom}` : 'Élève supprimé'} <span className="muted">· <Phone size={13} style={{ verticalAlign: '-2px' }} /> {telFr(d.eleve?.telephone)}</span></div>
            <div className="muted">{d.autoEcole}{d.offre ? ` · ${d.offre}` : ''}</div>
            <div>Souhaité le <b>{dateFr(d.date)}</b> à <b>{d.creneau}</b></div>
            {d.type === 'vehicule' ? <div>{d.boite === 'automatique' ? 'Boîte automatique' : 'Boîte manuelle'} · {d.duree} h{d.lieu ? <> · Prise en charge : <b>{d.lieu}</b></> : null}</div> : null}
            {d.type === 'vehicule' && d.depart ? <Trajet d={d} /> : null}
            {d.type === 'vehicule' && d.statut === 'confirmee' && d.depart ? <PartagePosition d={d} /> : null}
            {d.moniteur || d.vehicule ? <div>{d.moniteur ? <>Moniteur : <b>{d.moniteur.prenom} {d.moniteur.nom}</b></> : null}{d.moniteur && d.vehicule ? ' · ' : ''}{d.vehicule ? <>Véhicule : <b>{d.vehicule.marque} {d.vehicule.modele}</b> ({d.vehicule.immatriculation})</> : null}</div> : null}
            {d.message ? <div className="muted">« {d.message} »</div> : null}
            {d.reponse ? <div>Réponse envoyée : {d.reponse}</div> : null}
            <div className="muted" style={{ fontSize: 13 }}>Reçue le {dateHeure(d.creeLe)}</div>
            {d.statut === 'nouvelle' ? (
              <div className="row">
                <button className="btn accent" onClick={() => setOuverte({ d, statut: 'confirmee' })}><Check size={16} /> Confirmer</button>
                <button className="btn danger" onClick={() => setOuverte({ d, statut: 'refusee' })}><X size={16} /> Refuser</button>
              </div>
            ) : null}
          </div>
        ))}
      </div>
      {ouverte ? <Repondre {...ouverte} onClose={() => setOuverte(null)} onDone={() => { setOuverte(null); reload() }} /> : null}
    </>
  )
}

function Repondre({ d, statut, onClose, onDone }: { d: Demande; statut: 'confirmee' | 'refusee'; onClose: () => void; onDone: () => void }) {
  const [reponse, setReponse] = useState(statut === 'confirmee' ? `Rendez-vous confirmé le ${dateFr(d.date)} à ${d.creneau}.` : '')
  const a = useAction()
  const mons = useLoad<Moniteur[]>(statut === 'confirmee' && d.type !== 'inscription' ? '/gestion/moniteurs' : null)
  const vehs = useLoad<Vehicule[]>(statut === 'confirmee' && d.type === 'vehicule' ? '/gestion/vehicules' : null)
  const [moniteurId, setMoniteur] = useState(d.moniteurId ?? '')
  const [vehiculeId, setVehicule] = useState(d.vehiculeId ?? '')
  const ecole = (x: { autoEcoleId: string; actif: boolean }) => x.actif && x.autoEcoleId === d.autoEcoleId
  return (
    <Modal title={statut === 'confirmee' ? 'Confirmer la demande' : 'Refuser la demande'} onClose={onClose}>
      <p className="muted">L'élève verra votre réponse dans l'appli, dans « Mes demandes ».</p>
      <label>Réponse à l'élève<textarea id="reponse" rows={3} value={reponse} onChange={(e) => setReponse(e.target.value)} placeholder={statut === 'refusee' ? 'Ex. ce créneau est complet, proposez-en un autre.' : ''} /></label>
      {mons.data || vehs.data ? (
        <div className="form" style={{ marginTop: 12 }}>
          {mons.data ? <label>Moniteur<select value={moniteurId} onChange={(e) => setMoniteur(e.target.value)}><option value="">À choisir plus tard</option>{mons.data.filter(ecole).map((m) => <option key={m.id} value={m.id}>{m.prenom} {m.nom}</option>)}</select></label> : null}
          {vehs.data ? <label>Véhicule<select value={vehiculeId} onChange={(e) => setVehicule(e.target.value)}><option value="">À choisir plus tard</option>{vehs.data.filter(ecole).filter((v) => !d.boite || v.boite === d.boite).map((v) => <option key={v.id} value={v.id}>{v.marque} {v.modele} · {v.immatriculation}</option>)}</select></label> : null}
        </div>
      ) : null}
      <Msg msg={a.msg} />
      <div className="row" style={{ marginTop: 14 }}>
        <button className={`btn ${statut === 'confirmee' ? 'accent' : 'danger'}`} disabled={a.busy} onClick={async () => { if (await a.run(() => api(`/gestion/demandes/${d.id}`, 'PATCH', { statut, reponse, ...(moniteurId ? { moniteurId } : {}), ...(vehiculeId ? { vehiculeId } : {}) }))) onDone() }}>
          {statut === 'confirmee' ? 'Confirmer' : 'Refuser'}
        </button>
        <button className="btn" onClick={onClose}>Annuler</button>
      </div>
    </Modal>
  )
}

const km = (n: number) => `${n.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`
const fcfa = (n: number) => `${n.toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ')} FCFA`
const carte = (p: { lat: number; lng: number }) => `https://www.openstreetmap.org/?mlat=${p.lat.toFixed(5)}&mlon=${p.lng.toFixed(5)}#map=17/${p.lat.toFixed(5)}/${p.lng.toFixed(5)}`

function Trajet({ d }: { d: Demande }) {
  return (
    <div style={{ display: 'grid', gap: 4 }}>
      <div><MapPin size={14} style={{ verticalAlign: '-2px' }} /> Trajet <b>{km(d.distanceKm ?? 0)}</b> · prix <b>{fcfa(d.prixTrajet ?? 0)}</b></div>
      <div className="muted" style={{ fontSize: 13 }}>
        <a href={carte(d.depart!)} target="_blank" rel="noreferrer">Voir le départ sur la carte</a>
        {d.arrivee ? <> · <a href={carte(d.arrivee)} target="_blank" rel="noreferrer">voir l'arrivée</a></> : null}
      </div>
    </div>
  )
}

/** Le moniteur partage sa position depuis son téléphone : l'élève suit le véhicule en direct dans l'appli. */
function PartagePosition({ d }: { d: Demande }) {
  const [actif, setActif] = useState(false)
  const [etat, setEtat] = useState('')
  const dernier = useRef(0)
  useEffect(() => {
    if (!actif) return
    if (!('geolocation' in navigator)) { setEtat("Ce navigateur ne donne pas la position."); setActif(false); return }
    const id = navigator.geolocation.watchPosition(async (p) => {
      if (Date.now() - dernier.current < 5000) return
      dernier.current = Date.now()
      try {
        await api(`/gestion/demandes/${d.id}/position`, 'PUT', { lat: p.coords.latitude, lng: p.coords.longitude })
        setEtat(`Position envoyée à ${new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}. L'élève voit le véhicule bouger.`)
      } catch (e) { setEtat(String((e as Error).message ?? e)) }
    }, (e) => { setEtat(e.code === 1 ? "Position refusée : autorisez la localisation pour ce site." : "Position introuvable pour l'instant."); if (e.code === 1) setActif(false) }, { enableHighAccuracy: true, maximumAge: 3000, timeout: 20000 })
    return () => navigator.geolocation.clearWatch(id)
  }, [actif, d.id])
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      <button className={`btn${actif ? ' danger' : ' accent'}`} style={{ justifySelf: 'start' }} onClick={() => { setActif(!actif); setEtat(actif ? 'Partage arrêté.' : 'Recherche de votre position…') }}>
        <Navigation size={16} /> {actif ? 'Arrêter le partage' : 'Partager ma position (moniteur)'}
      </button>
      {etat ? <div className="muted" style={{ fontSize: 13 }}>{etat}</div> : <div className="muted" style={{ fontSize: 13 }}>À ouvrir sur le téléphone du moniteur, au départ du véhicule. Gardez la page ouverte pendant le trajet.</div>}
    </div>
  )
}
