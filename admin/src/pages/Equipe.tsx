import { useState } from 'react'
import { UserPlus, KeyRound, Copy } from 'lucide-react'
import { api, dateHeure, telFr, ROLES, type Membre, type AutoEcole, type Role } from '../api'
import { useLoad, useAction, Loading, Err, Msg, Table, Modal, Confirm, PageHead } from '../ui'
import type { PageProps } from '../App'

type RoleEquipe = Exclude<Role, 'eleve'>
const ORDRE: RoleEquipe[] = ['admin', 'gestionnaire', 'support', 'ecole']

export default function Equipe({ session }: PageProps) {
  const { data, error, reload } = useLoad<Membre[]>('/gestion/equipe')
  const ecoles = useLoad<AutoEcole[]>('/gestion/auto-ecoles')
  const [ajout, setAjout] = useState(false)
  const [fiche, setFiche] = useState<Membre | null>(null)
  const [secret, setSecret] = useState<{ nom: string; telephone: string; mdp: string } | null>(null)
  if (error) return <Err e={error} retry={reload} />
  if (!data) return <Loading />
  const actifs = data.filter((m) => m.actif)
  return (
    <>
      <PageHead trail={['Mon équipe', 'Liste']} title="Mon équipe" sub={`${actifs.length} membre${actifs.length > 1 ? 's' : ''} actif${actifs.length > 1 ? 's' : ''}`}><button className="btn accent" onClick={() => setAjout(true)}><UserPlus size={18} /> Ajouter un membre</button></PageHead>
      <div className="roles">
        {ORDRE.map((r) => <div key={r} className="card"><b>{ROLES[r].nom} · {actifs.filter((m) => m.role === r).length}</b><span className="muted">{ROLES[r].texte}</span></div>)}
      </div>
      <Table rows={data} onRow={setFiche} search={(m) => `${m.prenom} ${m.nom} ${m.telephone}`} filtres={[{ label: 'Rôle', options: ORDRE.map((r) => [r, ROLES[r].nom]), test: (m, v) => m.role === v }]} cols={[
        { h: 'Membre', c: (m) => <><b>{m.prenom} {m.nom}</b>{m.id === session.utilisateur.id ? <span className="muted"> (vous)</span> : null}</> },
        { h: 'Rôle', c: (m) => <span className={`badge ${m.role === 'admin' ? 'b-yellow' : 'b-blue'}`}>{ROLES[m.role as RoleEquipe]?.nom}{m.autoEcole ? ` · ${m.autoEcole}` : ''}</span> },
        { h: 'Téléphone', c: (m) => telFr(m.telephone) },
        { h: 'Dernière connexion', c: (m) => (m.aChanger ? <span className="badge b-yellow">Mot de passe provisoire</span> : dateHeure(m.derniereConnexion)) },
        { h: 'Accès', c: (m) => <span className={`badge ${m.actif ? 'b-green' : 'b-gray'}`}>{m.actif ? 'Actif' : 'Désactivé'}</span> },
      ]} />
      {ajout ? <Ajout ecoles={ecoles.data ?? []} onClose={() => setAjout(false)} onDone={(m, mdp) => { setAjout(false); setSecret({ nom: `${m.prenom} ${m.nom}`, telephone: m.telephone, mdp }); reload() }} /> : null}
      {fiche ? <Fiche m={fiche} moi={fiche.id === session.utilisateur.id} ecoles={ecoles.data ?? []} onClose={() => setFiche(null)} onSecret={(mdp) => { setSecret({ nom: `${fiche.prenom} ${fiche.nom}`, telephone: fiche.telephone, mdp }); setFiche(null); reload() }} onDone={() => { setFiche(null); reload() }} /> : null}
      {secret ? <Secret {...secret} onClose={() => setSecret(null)} /> : null}
    </>
  )
}

function ChoixRole({ role, setRole, ecole, setEcole, ecoles }: { role: RoleEquipe; setRole: (r: RoleEquipe) => void; ecole: string; setEcole: (e: string) => void; ecoles: AutoEcole[] }) {
  return (
    <>
      <label>Rôle<select id="role" value={role} onChange={(e) => setRole(e.target.value as RoleEquipe)}>{ORDRE.map((r) => <option key={r} value={r}>{ROLES[r].nom}</option>)}</select></label>
      <p className="muted" style={{ margin: 0 }}>{ROLES[role].texte}</p>
      {role === 'ecole' ? <label>Auto-école<select id="ecole" value={ecole} onChange={(e) => setEcole(e.target.value)}><option value="">Choisir…</option>{ecoles.map((a) => <option key={a.id} value={a.id}>{a.nom}</option>)}</select></label> : null}
    </>
  )
}

function Ajout({ ecoles, onClose, onDone }: { ecoles: AutoEcole[]; onClose: () => void; onDone: (m: Membre, mdp: string) => void }) {
  const [f, setF] = useState({ prenom: '', nom: '', telephone: '' })
  const [role, setRole] = useState<RoleEquipe>('support')
  const [ecole, setEcole] = useState('')
  const a = useAction()
  return (
    <Modal title="Ajouter un membre de l'équipe" onClose={onClose}>
      <div style={{ display: 'grid', gap: 12 }}>
        <div className="form">
          <label>Prénom<input id="prenom" value={f.prenom} onChange={(e) => setF({ ...f, prenom: e.target.value })} /></label>
          <label>Nom<input id="nom" value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} /></label>
        </div>
        <label>Téléphone (sert d'identifiant)<input id="telephone" inputMode="tel" value={f.telephone} onChange={(e) => setF({ ...f, telephone: e.target.value })} placeholder="07 00 00 00 00" /></label>
        <ChoixRole role={role} setRole={setRole} ecole={ecole} setEcole={setEcole} ecoles={ecoles} />
        <p className="muted" style={{ margin: 0 }}>Un mot de passe provisoire s'affichera une seule fois. Le membre le changera à sa première connexion.</p>
        <Msg msg={a.msg} />
        <div className="row">
          <button className="btn accent" disabled={a.busy} onClick={() => a.run(async () => {
            const r = await api<{ membre: Membre; motDePasseProvisoire: string }>('/gestion/equipe', 'POST', { ...f, role, autoEcoleId: role === 'ecole' ? ecole : undefined })
            onDone(r.membre, r.motDePasseProvisoire)
          })}>Créer l'accès</button>
          <button className="btn" onClick={onClose}>Annuler</button>
        </div>
      </div>
    </Modal>
  )
}

function Fiche({ m, moi, ecoles, onClose, onSecret, onDone }: { m: Membre; moi: boolean; ecoles: AutoEcole[]; onClose: () => void; onSecret: (mdp: string) => void; onDone: () => void }) {
  const [role, setRole] = useState<RoleEquipe>(m.role as RoleEquipe)
  const [ecole, setEcole] = useState(m.autoEcoleId ?? '')
  const [confirm, setConfirm] = useState<'desactiver' | 'reinit' | null>(null)
  const a = useAction()
  const changerRole = role !== m.role || (role === 'ecole' && ecole !== (m.autoEcoleId ?? ''))
  return (
    <Modal title={`${m.prenom} ${m.nom}`} onClose={onClose}>
      <div style={{ display: 'grid', gap: 12 }}>
        <p className="muted" style={{ margin: 0 }}>Téléphone {telFr(m.telephone)} · Dernière connexion : {dateHeure(m.derniereConnexion)}</p>
        {moi ? <p className="muted">C'est votre compte : vous ne pouvez pas retirer vos propres droits.</p> : (
          <>
            <ChoixRole role={role} setRole={setRole} ecole={ecole} setEcole={setEcole} ecoles={ecoles} />
            <button className="btn primary" style={{ justifySelf: 'start' }} disabled={!changerRole || a.busy} onClick={async () => { if (await a.run(() => api(`/gestion/equipe/${m.id}`, 'PATCH', { role, autoEcoleId: role === 'ecole' ? ecole : undefined }))) onDone() }}>Enregistrer le rôle</button>
          </>
        )}
        <Msg msg={a.msg} />
        <div className="row" style={{ borderTop: '1px solid var(--line)', paddingTop: 14 }}>
          <button className="btn" onClick={() => setConfirm('reinit')}><KeyRound size={16} /> Nouveau mot de passe provisoire</button>
          {!moi ? (m.actif
            ? <button className="btn danger" onClick={() => setConfirm('desactiver')}>Désactiver l'accès</button>
            : <button className="btn" disabled={a.busy} onClick={async () => { if (await a.run(() => api(`/gestion/equipe/${m.id}`, 'PATCH', { actif: true }))) onDone() }}>Réactiver l'accès</button>) : null}
        </div>
      </div>
      {confirm === 'desactiver' ? <Confirm title="Désactiver l'accès ?" text={`${m.prenom} ne pourra plus se connecter, tout de suite. Son historique est conservé et vous pourrez le réactiver.`} confirm="Désactiver" danger onClose={() => setConfirm(null)} onOk={async () => { setConfirm(null); if (await a.run(() => api(`/gestion/equipe/${m.id}`, 'PATCH', { actif: false }))) onDone() }} /> : null}
      {confirm === 'reinit' ? <Confirm title="Créer un nouveau mot de passe provisoire ?" text={`L'ancien mot de passe de ${m.prenom} ne marchera plus. Vous lui donnerez le nouveau, qu'il changera à sa connexion.`} confirm="Créer" onClose={() => setConfirm(null)} onOk={async () => { setConfirm(null); await a.run(async () => { const r = await api<{ motDePasseProvisoire: string }>(`/gestion/equipe/${m.id}/reinitialiser`, 'POST'); onSecret(r.motDePasseProvisoire) }) }} /> : null}
    </Modal>
  )
}

function Secret({ nom, telephone, mdp, onClose }: { nom: string; telephone: string; mdp: string; onClose: () => void }) {
  const [copie, setCopie] = useState(false)
  return (
    <Modal title="Accès prêt" onClose={onClose}>
      <p>Donnez ces informations à <b>{nom}</b>, de vive voix ou par message privé :</p>
      <p className="muted">Téléphone : {telFr(telephone)} · Mot de passe provisoire :</p>
      <div className="secret">{mdp}</div>
      <p className="muted">Il ne s'affichera plus. À sa première connexion, {nom.split(' ')[0]} choisira son propre mot de passe.</p>
      <div className="row">
        <button className="btn" onClick={async () => { try { await navigator.clipboard.writeText(mdp); setCopie(true) } catch { setCopie(false) } }}><Copy size={16} /> {copie ? 'Copié' : 'Copier'}</button>
        <button className="btn primary" onClick={onClose}>C'est noté</button>
      </div>
    </Modal>
  )
}
