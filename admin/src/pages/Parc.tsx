// Moniteurs et véhicules des auto-écoles, choisis au moment de confirmer une commande de véhicule.
import { useRef, useState } from 'react'
import { Camera, KeyRound, MessageCircle, Pencil, Plus, Star, UserRound } from 'lucide-react'
import { api, envoyerImage, telFr, urlImage, type AutoEcole, type Moniteur, type Vehicule } from '../api'
import { reduire } from './Images'
import { useLoad, useAction, Loading, Err, Msg, Modal, Oui, PageHead, Table } from '../ui'
import type { PageProps } from '../App'

const CATS = ['A', 'B', 'C', 'D', 'E']

export function Moniteurs({ session }: PageProps) {
  const { data, error, reload } = useLoad<Moniteur[]>('/gestion/moniteurs')
  const ecoles = useLoad<AutoEcole[]>('/gestion/auto-ecoles')
  const peut = session.utilisateur.role !== 'support'
  const comptes = useLoad<CompteMoniteur[]>(peut ? '/gestion/moniteurs-comptes' : null)
  const [edit, setEdit] = useState<Partial<Moniteur> | null>(null)
  const [compte, setCompte] = useState<Moniteur | null>(null)
  if (error) return <Err e={error} retry={reload} />
  if (!data || !ecoles.data) return <Loading />
  const nom = (id: string) => ecoles.data!.find((a) => a.id === id)?.nom ?? '—'
  const infos = (id: string) => comptes.data?.find((c) => c.id === id)
  return (
    <>
      <PageHead trail={['Moniteurs', 'Liste']} title="Moniteurs" sub="Chaque moniteur a son numéro : l'élève le tape dans l'appli pour réserver une leçon. Créez son compte pour qu'il ouvre l'espace moniteur dans l'appli Mondial Code.">
        {peut ? <button className="btn primary" onClick={() => setEdit({ autoEcoleId: ecoles.data![0]?.id, categories: ['B'], actif: true })}><Plus size={18} /> Créer</button> : null}
      </PageHead>
      <Table rows={data} onRow={peut ? setEdit : undefined} search={(m) => `${m.prenom} ${m.nom} ${nom(m.autoEcoleId)}`} empty="Aucun moniteur"
        filtres={[{ label: 'Auto-école', options: ecoles.data.map((a) => [a.id, a.nom]), test: (m, v) => m.autoEcoleId === v }, { label: 'Actif', options: [['oui', 'Oui'], ['non', 'Non']], test: (m, v) => m.actif === (v === 'oui') }]}
        cols={[
          { h: 'Nom', c: (m) => <b>{m.prenom} {m.nom}</b>, sort: (m) => `${m.nom} ${m.prenom}` },
          { h: 'Téléphone', c: (m) => telFr(m.telephone) },
          { h: 'Auto-école', c: (m) => nom(m.autoEcoleId), sort: (m) => nom(m.autoEcoleId) },
          { h: 'Catégories', c: (m) => <div className="row" style={{ gap: 4 }}>{(m.categories ?? []).map((c) => <span key={c} className="badge b-blue">{c}</span>)}</div> },
          ...(peut ? [
            { h: 'Numéro', c: (m: Moniteur) => <b style={{ letterSpacing: 1 }}>{infos(m.id)?.numero ?? '…'}</b> },
            { h: 'Compte', c: (m: Moniteur) => infos(m.id)?.compte ? <span className="badge b-green">{infos(m.id)?.compte?.relie ? 'Relié' : 'Ouvert'}</span> : <span className="badge b-gray">Pas encore</span> },
            { h: 'Avis', c: (m: Moniteur) => { const a = infos(m.id)?.avis; return a?.moyenne ? <span><Star size={14} /> {String(a.moyenne).replace('.', ',')} ({a.nombre})</span> : <span className="muted">—</span> } },
          ] : []),
          { h: 'Actif', c: (m) => <Oui v={m.actif} /> },
          ...(peut ? [{ h: ' ', c: (m: Moniteur) => (
            <div className="row" style={{ gap: 4, flexWrap: 'nowrap' }}>
              <button className="btn lien" onClick={(e) => { e.stopPropagation(); setCompte(m) }}><KeyRound size={16} /> Compte</button>
              <button className="btn lien" onClick={(e) => { e.stopPropagation(); setEdit(m) }}><Pencil size={16} /> Modifier</button>
            </div>
          ) }] : []),
        ]} />
      {edit ? <EditionMoniteur m={edit} ecoles={ecoles.data} onClose={() => setEdit(null)} onOk={() => { setEdit(null); reload(); comptes.reload() }} /> : null}
      {compte ? <CompteDuMoniteur m={compte} infos={infos(compte.id)} onChange={() => comptes.reload()} onClose={() => { setCompte(null); comptes.reload() }} /> : null}
    </>
  )
}

type CompteMoniteur = { id: string; numero: string; photo: string | null; compte: { telephone: string; actif: boolean; derniereConnexion: string | null; relie?: boolean } | null; documents: Record<string, boolean>; avis: { moyenne: number | null; nombre: number }; lecons: number }
const DOCS: [string, string][] = [['permis', 'Permis de conduire'], ['carte', 'Carte professionnelle de moniteur'], ['identite', 'Pièce d\'identité']]

/** Compte de l'espace moniteur : mot de passe provisoire, numéro et documents vérifiés. */
const LIEN_APK_MONITEUR = 'https://github.com/kakou929/code-app./releases/download/android-derniere/Moniteur.apk'
const LIEN_WEB_MONITEUR = 'https://kakou929.github.io/code-app./moniteur/'

/** Message WhatsApp prêt à envoyer au moniteur : lien de l'appli, son numéro de téléphone et son code d'accès. */
function lienWhatsApp(telephone: string, prenom: string, code: string | null) {
  const t = telephone.replace(/\D/g, '')
  const texte = `Bonjour ${prenom}, voici votre accès à Mondial Moniteur.\n1. Installez l'appli : ${LIEN_APK_MONITEUR} (sur iPhone : ${LIEN_WEB_MONITEUR})\n2. Connectez-vous avec votre numéro ${telFr(telephone)}${code ? ` et le code ${code}` : ' et votre mot de passe habituel'}.${code ? '\n3. Choisissez ensuite votre propre mot de passe.' : ''}`
  return `https://wa.me/${t.length === 10 ? `225${t}` : t}?text=${encodeURIComponent(texte)}`
}

function CompteDuMoniteur({ m, infos, onClose, onChange }: { m: Moniteur; infos?: CompteMoniteur; onClose: () => void; onChange: () => void }) {
  const [code, setCode] = useState<string | null>(null)
  const [relie, setRelie] = useState(false)
  const [photo, setPhoto] = useState<string | null>(infos?.photo ?? null)
  const [docs, setDocs] = useState<Record<string, boolean>>(infos?.documents ?? {})
  const fichier = useRef<HTMLInputElement>(null)
  const { busy, msg, run } = useAction()
  const ouvert = !!infos?.compte
  const dejaRelie = relie || !!infos?.compte?.relie
  return (
    <Modal title={`Espace moniteur de ${m.prenom} ${m.nom}`} onClose={onClose}>
      <div style={{ display: 'grid', gap: 14 }}>
        <div className="card" style={{ background: 'var(--panel-2)', display: 'flex', gap: 16, alignItems: 'center' }}>
          <button type="button" className="btn" title="Changer la photo" style={{ width: 76, height: 76, padding: 0, borderRadius: '50%', overflow: 'hidden', flex: 'none' }} onClick={() => fichier.current?.click()} aria-label="Changer la photo du moniteur">
            {photo ? <img src={urlImage(photo)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <UserRound size={34} />}
          </button>
          <input ref={fichier} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) run(async () => { const r = await envoyerImage(`moniteur-${m.id}`, await reduire(f)); setPhoto(r.image); onChange() }, 'Photo enregistrée : les élèves la voient dans la liste des moniteurs.') }} />
          <div>
            <div className="muted" style={{ fontSize: 13 }}>Numéro de moniteur, à donner aux élèves</div>
            <div style={{ fontSize: 30, fontWeight: 800, letterSpacing: 3 }}>{infos?.numero ?? '…'}</div>
            <div className="muted" style={{ fontSize: 13 }}>{infos?.lecons ?? 0} leçon{(infos?.lecons ?? 0) > 1 ? 's' : ''} faite{(infos?.lecons ?? 0) > 1 ? 's' : ''}{infos?.avis.moyenne ? ` · avis ${String(infos.avis.moyenne).replace('.', ',')}/5 (${infos.avis.nombre})` : ''}</div>
            <button type="button" className="btn" style={{ marginTop: 6, fontSize: 13 }} onClick={() => fichier.current?.click()}><Camera size={14} /> {photo ? 'Changer la photo' : 'Ajouter une photo'}</button>
          </div>
        </div>
        {!m.telephone && !infos?.compte ? <p className="msg err" style={{ margin: 0 }}>Ajoutez d'abord le téléphone du moniteur (bouton Modifier) : il se connecte avec ce numéro.</p> : (
          <>
            <p style={{ margin: 0 }}>{dejaRelie
              ? `Le ${telFr(m.telephone)} avait déjà un compte Mondial Code : il est maintenant relié à cette fiche. Le moniteur se connecte dans Mondial Moniteur avec ce numéro et son mot de passe habituel.`
              : ouvert ? `Accès ouvert avec le ${telFr(m.telephone)}.` : `Le moniteur se connectera dans l'appli Mondial Moniteur avec le ${telFr(m.telephone)} et un code à 6 chiffres.`}</p>
            {code ? <div className="msg">Code d'accès : <b style={{ fontSize: 22, letterSpacing: 4 }}>{code}</b>. Envoyez-le au moniteur maintenant : il ne sera plus affiché, et il choisira son propre mot de passe à la première connexion.</div> : null}
            <div className="row">
              {!dejaRelie ? (
                <button className="btn primary" disabled={busy} onClick={() => run(async () => { const r = await api<{ motDePasseProvisoire: string | null; relie: boolean }>(`/gestion/moniteurs/${m.id}/compte`, 'POST'); setCode(r.motDePasseProvisoire); setRelie(r.relie); onChange() })}>
                  <KeyRound size={16} /> {ouvert ? 'Nouveau code d\'accès' : 'Donner l\'accès au moniteur'}
                </button>
              ) : null}
              {(code || dejaRelie) && m.telephone ? <a className="btn" style={{ textDecoration: 'none' }} href={lienWhatsApp(m.telephone, m.prenom, code)} target="_blank" rel="noreferrer"><MessageCircle size={16} /> Envoyer l'accès par WhatsApp</a> : null}
            </div>
          </>
        )}
        <div style={{ display: 'grid', gap: 8 }}>
          <b>Documents vérifiés</b>
          {DOCS.map(([k, l]) => <label key={k} className="case"><input type="checkbox" checked={!!docs[k]} onChange={(e) => { const n = { ...docs, [k]: e.target.checked }; setDocs(n); run(async () => { await api(`/gestion/moniteurs/${m.id}/documents`, 'PUT', { [k]: e.target.checked }) }) }} /> {l}</label>)}
        </div>
        <Msg msg={msg} />
        <button className="btn" style={{ justifySelf: 'start' }} onClick={onClose}>Fermer</button>
      </div>
    </Modal>
  )
}

function EditionMoniteur({ m, ecoles, onClose, onOk }: { m: Partial<Moniteur>; ecoles: AutoEcole[]; onClose: () => void; onOk: () => void }) {
  const [prenom, setPrenom] = useState(m.prenom ?? '')
  const [nom, setNom] = useState(m.nom ?? '')
  const [telephone, setTel] = useState(m.telephone ?? '')
  const [autoEcoleId, setEcole] = useState(m.autoEcoleId ?? ecoles[0]?.id ?? '')
  const [categories, setCats] = useState<string[]>(m.categories ?? ['B'])
  const [actif, setActif] = useState(m.actif ?? true)
  const { busy, msg, run } = useAction()
  return (
    <Modal title={m.id ? `${m.prenom} ${m.nom}` : 'Nouveau moniteur'} onClose={onClose}>
      <div style={{ display: 'grid', gap: 14 }}>
        <div className="form">
          <label>Prénom<input value={prenom} onChange={(e) => setPrenom(e.target.value)} maxLength={60} /></label>
          <label>Nom<input value={nom} onChange={(e) => setNom(e.target.value)} maxLength={60} /></label>
          <label>Téléphone (facultatif)<input inputMode="tel" value={telephone} onChange={(e) => setTel(e.target.value)} placeholder="07 00 00 00 00" /></label>
          <label>Auto-école<select value={autoEcoleId} onChange={(e) => setEcole(e.target.value)}>{ecoles.map((a) => <option key={a.id} value={a.id}>{a.nom}</option>)}</select></label>
        </div>
        <div className="row">{CATS.map((c) => <label key={c} className="case"><input type="checkbox" checked={categories.includes(c)} onChange={() => setCats(categories.includes(c) ? categories.filter((x) => x !== c) : [...categories, c].sort())} /> Permis {c}</label>)}</div>
        <label className="case"><input type="checkbox" checked={actif} onChange={(e) => setActif(e.target.checked)} /> Disponible pour les commandes</label>
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>Le téléphone reste dans l'espace admin : l'élève ne voit que le prénom et le nom.</p>
        <Msg msg={msg} />
        <div className="row">
          <button className="btn primary" disabled={busy || !prenom.trim() || !nom.trim()} onClick={() => run(async () => { const b = { prenom, nom, autoEcoleId, categories, actif, ...(telephone ? { telephone } : {}) }; await (m.id ? api(`/gestion/moniteurs/${m.id}`, 'PUT', b) : api('/gestion/moniteurs', 'POST', b)); onOk() })}>{m.id ? 'Enregistrer' : 'Ajouter'}</button>
          <button className="btn" onClick={onClose}>Annuler</button>
        </div>
      </div>
    </Modal>
  )
}

export function Vehicules({ session }: PageProps) {
  const { data, error, reload } = useLoad<Vehicule[]>('/gestion/vehicules')
  const ecoles = useLoad<AutoEcole[]>('/gestion/auto-ecoles')
  const [edit, setEdit] = useState<Partial<Vehicule> | null>(null)
  if (error) return <Err e={error} retry={reload} />
  if (!data || !ecoles.data) return <Loading />
  const nom = (id: string) => ecoles.data!.find((a) => a.id === id)?.nom ?? '—'
  const peut = session.utilisateur.role !== 'support'
  return (
    <>
      <PageHead trail={['Véhicules', 'Liste']} title="Véhicules" sub="Les voitures école. L'élève voit la marque, le modèle et la plaque de la voiture qui vient le chercher.">
        {peut ? <button className="btn primary" onClick={() => setEdit({ autoEcoleId: ecoles.data![0]?.id, boite: 'manuelle', actif: true })}><Plus size={18} /> Créer</button> : null}
      </PageHead>
      <Table rows={data} onRow={peut ? setEdit : undefined} search={(v) => `${v.marque} ${v.modele} ${v.immatriculation} ${nom(v.autoEcoleId)}`} empty="Aucun véhicule"
        filtres={[{ label: 'Auto-école', options: ecoles.data.map((a) => [a.id, a.nom]), test: (v, x) => v.autoEcoleId === x }, { label: 'Boîte', options: [['manuelle', 'Manuelle'], ['automatique', 'Automatique']], test: (v, x) => v.boite === x }]}
        cols={[
          { h: 'Véhicule', c: (v) => <b>{v.marque} {v.modele}</b>, sort: (v) => `${v.marque} ${v.modele}` },
          { h: 'Immatriculation', c: (v) => v.immatriculation, sort: (v) => v.immatriculation },
          { h: 'Boîte', c: (v) => <span className="badge b-gray">{v.boite === 'automatique' ? 'Automatique' : 'Manuelle'}</span> },
          { h: 'Auto-école', c: (v) => nom(v.autoEcoleId), sort: (v) => nom(v.autoEcoleId) },
          { h: 'Actif', c: (v) => <Oui v={v.actif} /> },
          ...(peut ? [{ h: ' ', c: (v: Vehicule) => <button className="btn lien" onClick={(e) => { e.stopPropagation(); setEdit(v) }}><Pencil size={16} /> Modifier</button> }] : []),
        ]} />
      {edit ? <EditionVehicule v={edit} ecoles={ecoles.data} onClose={() => setEdit(null)} onOk={() => { setEdit(null); reload() }} /> : null}
    </>
  )
}

function EditionVehicule({ v, ecoles, onClose, onOk }: { v: Partial<Vehicule>; ecoles: AutoEcole[]; onClose: () => void; onOk: () => void }) {
  const [marque, setMarque] = useState(v.marque ?? '')
  const [modele, setModele] = useState(v.modele ?? '')
  const [immatriculation, setImmat] = useState(v.immatriculation ?? '')
  const [boite, setBoite] = useState(v.boite ?? 'manuelle')
  const [autoEcoleId, setEcole] = useState(v.autoEcoleId ?? ecoles[0]?.id ?? '')
  const [actif, setActif] = useState(v.actif ?? true)
  const { busy, msg, run } = useAction()
  return (
    <Modal title={v.id ? `${v.marque} ${v.modele}` : 'Nouveau véhicule'} onClose={onClose}>
      <div style={{ display: 'grid', gap: 14 }}>
        <div className="form">
          <label>Marque<input value={marque} onChange={(e) => setMarque(e.target.value)} maxLength={40} placeholder="Ex. Toyota" /></label>
          <label>Modèle<input value={modele} onChange={(e) => setModele(e.target.value)} maxLength={40} placeholder="Ex. Yaris" /></label>
          <label>Immatriculation<input value={immatriculation} onChange={(e) => setImmat(e.target.value.toUpperCase())} maxLength={20} /></label>
          <label>Boîte<select value={boite} onChange={(e) => setBoite(e.target.value as Vehicule['boite'])}><option value="manuelle">Manuelle</option><option value="automatique">Automatique</option></select></label>
          <label>Auto-école<select value={autoEcoleId} onChange={(e) => setEcole(e.target.value)}>{ecoles.map((a) => <option key={a.id} value={a.id}>{a.nom}</option>)}</select></label>
        </div>
        <label className="case"><input type="checkbox" checked={actif} onChange={(e) => setActif(e.target.checked)} /> Disponible pour les commandes</label>
        <Msg msg={msg} />
        <div className="row">
          <button className="btn primary" disabled={busy || !marque.trim() || !modele.trim() || !immatriculation.trim()} onClick={() => run(async () => { const b = { marque, modele, immatriculation, boite, autoEcoleId, actif }; await (v.id ? api(`/gestion/vehicules/${v.id}`, 'PUT', b) : api('/gestion/vehicules', 'POST', b)); onOk() })}>{v.id ? 'Enregistrer' : 'Ajouter'}</button>
          <button className="btn" onClick={onClose}>Annuler</button>
        </div>
      </div>
    </Modal>
  )
}
