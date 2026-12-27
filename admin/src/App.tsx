// Espace admin d'Ovolant : séparé de l'appli élèves, branché sur la même API Node.js.
// Chaque rôle ne voit que ses pages ; le serveur refuse de toute façon le reste.
import { useEffect, useState, type ComponentType } from 'react'
import { BookOpen, Building2, ClipboardList, Megaphone, Image as ImageIcon, Wallet, House, KeyRound, LogOut, Menu, ScrollText, Settings, ShieldCheck, Users, UsersRound } from 'lucide-react'
import { api, setToken, setOnExpire, PREVIEW, ApiError, ROLES, type Role, type Session } from './api'
import { useLoad } from './ui'
import { COMPTES_DEMO } from './preview'
import Tableau from './pages/Tableau'
import Demandes from './pages/Demandes'
import Eleves from './pages/Eleves'
import Ecoles from './pages/Ecoles'
import Equipe from './pages/Equipe'
import Journal from './pages/Journal'
import Reglages from './pages/Reglages'
import Images from './pages/Images'
import Paiements from './pages/Paiements'
import Promo from './pages/Promo'
import Cours from './pages/Cours'
import Compte from './pages/Compte'

export type PageProps = { session: Session; go: (k: string) => void }
type Page = { key: string; label: string; icon: ComponentType<{ size?: number }>; roles: Role[]; el: ComponentType<PageProps>; groupe?: string }

const EQUIPE: Role[] = ['admin', 'gestionnaire', 'support', 'ecole']
const PAGES: Page[] = [
  { key: 'tableau', label: 'Tableau de bord', icon: House, roles: EQUIPE, el: Tableau },
  { key: 'demandes', label: 'Demandes', icon: ClipboardList, roles: EQUIPE, el: Demandes, groupe: 'Élèves' },
  { key: 'promo', label: 'Inscriptions promo', icon: Megaphone, roles: ['admin', 'gestionnaire', 'support'], el: Promo, groupe: 'Élèves' },
  { key: 'eleves', label: 'Élèves', icon: Users, roles: EQUIPE, el: Eleves, groupe: 'Élèves' },
  { key: 'paiements', label: 'Paiements et reçus', icon: Wallet, roles: ['admin', 'gestionnaire'], el: Paiements, groupe: 'Élèves' },
  { key: 'ecoles', label: 'Auto-écoles et offres', icon: Building2, roles: EQUIPE, el: Ecoles, groupe: 'Catalogue' },
  { key: 'cours', label: 'Cours théoriques', icon: BookOpen, roles: ['admin', 'gestionnaire'], el: Cours, groupe: 'Catalogue' },
  { key: 'images', label: 'Images des rubriques', icon: ImageIcon, roles: ['admin', 'gestionnaire'], el: Images, groupe: 'Catalogue' },
  { key: 'equipe', label: 'Mon équipe', icon: UsersRound, roles: ['admin'], el: Equipe, groupe: 'Administration' },
  { key: 'journal', label: 'Historique des actions', icon: ScrollText, roles: ['admin'], el: Journal, groupe: 'Administration' },
  { key: 'reglages', label: 'Réglages de l\'appli', icon: Settings, roles: ['admin'], el: Reglages, groupe: 'Administration' },
  { key: 'compte', label: 'Mon compte', icon: KeyRound, roles: EQUIPE, el: Compte, groupe: 'Administration' },
]
const KEY = 'code.admin.session'

function lireSession(): Session | null {
  try { const raw = sessionStorage.getItem(KEY); return raw ? (JSON.parse(raw) as Session) : null } catch { return null }
}
function garderSession(s: Session | null) {
  try { if (s) sessionStorage.setItem(KEY, JSON.stringify(s)); else sessionStorage.removeItem(KEY) } catch { /* stockage indisponible dans l'aperçu */ }
}

export default function App() {
  const [session, setSession] = useState<Session | null>(() => { const s = lireSession(); setToken(s?.jeton ?? null); return s })
  const sortir = () => { garderSession(null); setToken(null); setSession(null) }
  useEffect(() => { setOnExpire(sortir); return () => setOnExpire(null) }, [])
  const entrer = (s: Session) => { setToken(s.jeton); garderSession(s); setSession(s) }
  if (!session) return <Connexion onOk={entrer} />
  if (session.utilisateur.aChanger) return <PremierMotDePasse session={session} onOk={() => entrer({ ...session, utilisateur: { ...session.utilisateur, aChanger: false } })} onLogout={sortir} />
  return <Shell session={session} onLogout={sortir} />
}

function Shell({ session, onLogout }: { session: Session; onLogout: () => void }) {
  const role = session.utilisateur.role
  const pages = PAGES.filter((p) => p.roles.includes(role))
  const fromHash = () => (pages.some((p) => p.key === location.hash.slice(1)) ? location.hash.slice(1) : 'tableau')
  const [page, setPage] = useState(fromHash)
  const [open, setOpen] = useState(false)
  const resume = useLoad<{ demandesNouvelles: number }>('/gestion/resume')

  useEffect(() => {
    const m = () => resume.reload()
    addEventListener('code:maj', m)
    return () => removeEventListener('code:maj', m)
  }, [resume.reload])
  useEffect(() => {
    const h = () => setPage(fromHash())
    addEventListener('hashchange', h)
    return () => removeEventListener('hashchange', h)
  })
  const go = (k: string) => {
    setPage(k); setOpen(false)
    try { history.replaceState(null, '', `#${k}`) } catch { /* ignoré */ }
    resume.reload()
  }
  const current = pages.find((p) => p.key === page) ?? pages[0]
  const u = session.utilisateur
  const initiales = `${u.prenom[0] ?? ''}${u.nom[0] ?? ''}`.toUpperCase()
  const groupes = [...new Set(pages.map((p) => p.groupe ?? ''))]
  const El = current.el
  return (
    <div className="layout">
      <nav className={`side${open ? ' open' : ''}`} aria-label="Menu principal">
        <div className="brand"><div className="logo" aria-hidden="true">O</div><div><b>Ovolant</b><small>Espace admin</small></div></div>
        {groupes.map((g) => (
          <div key={g}>
            {g ? <div className="group">{g}</div> : null}
            {pages.filter((p) => (p.groupe ?? '') === g).map((p) => (
              <button key={p.key} className={`nav${p.key === current.key ? ' on' : ''}`} onClick={() => go(p.key)} aria-current={p.key === current.key ? 'page' : undefined}>
                <p.icon size={20} />{p.label}
                {p.key === 'demandes' && resume.data?.demandesNouvelles ? <span className="count">{resume.data.demandesNouvelles}</span> : null}
              </button>
            ))}
          </div>
        ))}
      </nav>
      {open ? <div className="drawer-bg" style={{ zIndex: 14 }} onClick={() => setOpen(false)} /> : null}
      <main className="main">
        <div className="top">
          <button className="btn burger" onClick={() => setOpen(!open)} aria-label="Ouvrir le menu"><Menu size={20} /></button>
          {PREVIEW ? <span className="demo">Aperçu · données de démonstration</span> : null}
          <span className="muted"><ShieldCheck size={16} style={{ verticalAlign: '-3px' }} /> {ROLES[role as Exclude<Role, 'eleve'>]?.nom ?? role}</span>
          <div className="avatar" title={`${u.prenom} ${u.nom}`}>{initiales}</div>
          <button className="btn" onClick={onLogout}><LogOut size={18} /> Déconnexion</button>
        </div>
        <El session={session} go={go} />
      </main>
    </div>
  )
}

function Connexion({ onOk }: { onOk: (s: Session) => void }) {
  const [telephone, setTelephone] = useState('')
  const [motDePasse, setMotDePasse] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const entrer = async (t: string, m: string) => {
    setBusy(true); setErr(null)
    try {
      const s = await api<Session>('/auth/connexion', 'POST', { telephone: t, motDePasse: m })
      if (s.utilisateur.role === 'eleve') throw new ApiError('Les élèves se connectent dans l\'appli mobile Ovolant.', 403)
      onOk(s)
    } catch (e) { setErr(e instanceof ApiError ? e.message : 'Une erreur est survenue.') } finally { setBusy(false) }
  }
  return (
    <div className="login">
      <form className="card" onSubmit={(e) => { e.preventDefault(); entrer(telephone, motDePasse) }}>
        <div className="brand" style={{ padding: 0 }}><div className="logo" aria-hidden="true">O</div><div><b>Ovolant</b><small>Espace admin de l'équipe</small></div></div>
        <label>Téléphone<input id="telephone" inputMode="tel" autoComplete="username" value={telephone} onChange={(e) => setTelephone(e.target.value)} placeholder="07 00 00 00 00" /></label>
        <label>Mot de passe<input id="motDePasse" type="password" autoComplete="current-password" value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} /></label>
        {err ? <div className="msg err">{err}</div> : null}
        <button className="btn primary" disabled={busy || !telephone || !motDePasse}>Se connecter</button>
        {PREVIEW ? (
          <div className="quick">
            <p className="muted" style={{ margin: '8px 0 0' }}>Aperçu : entrez avec un compte de démonstration.</p>
            {COMPTES_DEMO.map((c) => (
              <button type="button" key={c.id} className="btn" disabled={busy} onClick={() => entrer(c.telephone, 'demo')}>
                Entrer comme {ROLES[c.role as Exclude<Role, 'eleve'>].nom}
              </button>
            ))}
          </div>
        ) : null}
      </form>
    </div>
  )
}

function PremierMotDePasse({ session, onOk, onLogout }: { session: Session; onOk: () => void; onLogout: () => void }) {
  const [actuel, setActuel] = useState('')
  const [nouveau, setNouveau] = useState('')
  const [err, setErr] = useState<string | null>(null)
  return (
    <div className="login">
      <form className="card" onSubmit={async (e) => {
        e.preventDefault(); setErr(null)
        try { await api('/moi/mot-de-passe', 'POST', { actuel, nouveau }); onOk() } catch (x) { setErr(x instanceof ApiError ? x.message : 'Erreur.') }
      }}>
        <h2>Bienvenue {session.utilisateur.prenom}</h2>
        <p className="muted">Choisissez votre propre mot de passe pour remplacer le mot de passe provisoire reçu.</p>
        <label>Mot de passe provisoire<input id="provisoire" type="password" autoComplete="current-password" value={actuel} onChange={(e) => setActuel(e.target.value)} /></label>
        <label>Nouveau mot de passe (8 caractères au moins)<input id="nouveau" type="password" autoComplete="new-password" value={nouveau} onChange={(e) => setNouveau(e.target.value)} /></label>
        {err ? <div className="msg err">{err}</div> : null}
        <button className="btn primary" disabled={!actuel || nouveau.length < 8}>Enregistrer et entrer</button>
        <button type="button" className="btn" onClick={onLogout}>Annuler</button>
      </form>
    </div>
  )
}
