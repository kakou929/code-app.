// Espace admin de Mondial Code : séparé de l'appli élèves, branché sur la même API Node.js.
// Chaque rôle ne voit que ses pages ; le serveur refuse de toute façon le reste.
import { useEffect, useRef, useState, type ComponentType } from 'react'
import { Bell, BookOpen, Building2, CalendarClock, CalendarDays, Car, ChevronUp, CircleQuestionMark, GraduationCap, House, Image as ImageIcon, KeyRound, Library, MessagesSquare, CalendarCheck, ListChecks, LogOut, Megaphone, Menu, MessageSquareText, ScrollText, Search, Settings, Star, UserRound, Users, UsersRound, Wallet, Smartphone, Rocket } from 'lucide-react'
import { api, setToken, setOnExpire, setOnJeton, PREVIEW, ApiError, ROLES, type Role, type Session } from './api'
import { useLoad } from './ui'
import { COMPTES_DEMO } from './preview'
import logo from './assets/logo.png'
import Tableau from './pages/Tableau'
import AchatsStores from './pages/AchatsStores'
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
import Series from './pages/Series'
import Questions from './pages/Questions'
import Tentatives from './pages/Tentatives'
import Notifications from './pages/Notifications'
import Affiches from './pages/Affiches'
import Messages from './pages/Messages'
import Attestations from './pages/Attestations'
import { Moniteurs, Vehicules } from './pages/Parc'
import Notes from './pages/Notes'
import Calendrier from './pages/Calendrier'
import Lecons from './pages/Lecons'
import Echanges from './pages/Echanges'

export type PageProps = { session: Session; go: (k: string) => void }
type Page = { key: string; label: string; icon: ComponentType<{ size?: number }>; roles: Role[]; el: ComponentType<PageProps>; groupe?: string }

const EQUIPE: Role[] = ['admin', 'gestionnaire', 'support', 'ecole']
const PILOTES: Role[] = ['admin', 'gestionnaire', 'support']
const CATALOGUE: Role[] = ['admin', 'gestionnaire']
const PAGES: Page[] = [
  { key: 'tableau', label: 'Tableau de bord', icon: House, roles: EQUIPE, el: Tableau },
  { key: 'affiches', label: 'Lancer une offre', icon: Rocket, roles: CATALOGUE, el: Affiches, groupe: 'Offres' },
  { key: 'eleves', label: 'Élèves', icon: Users, roles: EQUIPE, el: Eleves, groupe: 'Utilisateurs' },
  { key: 'calendrier', label: 'Calendrier des examens', icon: CalendarDays, roles: EQUIPE, el: Calendrier, groupe: 'Utilisateurs' },
  { key: 'notes', label: 'Notes des élèves', icon: Star, roles: EQUIPE, el: Notes, groupe: 'Utilisateurs' },
  { key: 'promo', label: 'Inscriptions', icon: Megaphone, roles: PILOTES, el: Promo, groupe: 'Utilisateurs' },
  { key: 'attestations', label: 'Attestations de formation', icon: GraduationCap, roles: EQUIPE, el: Attestations, groupe: 'Utilisateurs' },
  { key: 'notifications', label: 'Notifications', icon: Bell, roles: PILOTES, el: Notifications, groupe: 'Utilisateurs' },
  { key: 'messages', label: 'Messages', icon: MessageSquareText, roles: EQUIPE, el: Messages, groupe: 'Utilisateurs' },
  { key: 'echanges', label: 'Tous les échanges', icon: MessagesSquare, roles: ['admin', 'gestionnaire', 'ecole'], el: Echanges, groupe: 'Utilisateurs' },
  { key: 'series', label: 'Séries', icon: BookOpen, roles: CATALOGUE, el: Series, groupe: 'Code de la route' },
  { key: 'questions', label: 'Questions', icon: CircleQuestionMark, roles: CATALOGUE, el: Questions, groupe: 'Code de la route' },
  { key: 'cours', label: 'Cours théoriques', icon: Library, roles: CATALOGUE, el: Cours, groupe: 'Code de la route' },
  { key: 'tentatives', label: 'Tentatives de quiz', icon: ListChecks, roles: EQUIPE, el: Tentatives, groupe: 'Code de la route' },
  { key: 'images', label: 'Images des rubriques', icon: ImageIcon, roles: CATALOGUE, el: Images, groupe: 'Code de la route' },
  { key: 'ecoles', label: 'Auto-écoles et offres', icon: Building2, roles: EQUIPE, el: Ecoles, groupe: 'Conduite' },
  { key: 'moniteurs', label: 'Moniteurs', icon: UserRound, roles: EQUIPE, el: Moniteurs, groupe: 'Conduite' },
  { key: 'vehicules', label: 'Véhicules', icon: Car, roles: EQUIPE, el: Vehicules, groupe: 'Conduite' },
  { key: 'lecons', label: 'Leçons avec un moniteur', icon: CalendarCheck, roles: ['admin', 'gestionnaire', 'ecole'], el: Lecons, groupe: 'Conduite' },
  { key: 'demandes', label: 'Réservations et demandes', icon: CalendarClock, roles: EQUIPE, el: Demandes, groupe: 'Conduite' },
  { key: 'paiements', label: 'Paiements et reçus', icon: Wallet, roles: CATALOGUE, el: Paiements, groupe: 'Paiements' },
  { key: 'achats-stores', label: 'Achats dans les stores', icon: Smartphone, roles: CATALOGUE, el: AchatsStores, groupe: 'Paiements' },
  { key: 'equipe', label: 'Mon équipe', icon: UsersRound, roles: ['admin'], el: Equipe, groupe: 'Administration' },
  { key: 'journal', label: 'Historique des actions', icon: ScrollText, roles: ['admin'], el: Journal, groupe: 'Administration' },
  { key: 'reglages', label: 'Réglages et tarifs', icon: Settings, roles: ['admin'], el: Reglages, groupe: 'Administration' },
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
  useEffect(() => { setOnJeton((j) => setSession((s) => { if (!s) return s; const n = { ...s, jeton: j }; garderSession(n); return n })); return () => setOnJeton(null) }, [])
  const entrer = (s: Session) => { setToken(s.jeton); garderSession(s); setSession(s) }
  if (!session) return <Connexion onOk={entrer} />
  if (session.utilisateur.aChanger) return <PremierMotDePasse session={session} onOk={() => setSession((s) => { if (!s) return s; const n = { ...s, utilisateur: { ...s.utilisateur, aChanger: false } }; setToken(n.jeton); garderSession(n); return n })} onLogout={sortir} />
  return <Shell session={session} onLogout={sortir} />
}

/** Son léger de notification (deux notes douces), joué par le navigateur sans fichier audio. */
function sonnerite() {
  try {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!C) return
    const ctx = new C()
    const jouer = (freq: number, debut: number) => {
      const o = ctx.createOscillator(); const g = ctx.createGain()
      o.type = 'sine'; o.frequency.value = freq
      g.gain.setValueAtTime(0.0001, ctx.currentTime + debut)
      g.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + debut + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + debut + 0.35)
      o.connect(g); g.connect(ctx.destination); o.start(ctx.currentTime + debut); o.stop(ctx.currentTime + debut + 0.4)
    }
    jouer(880, 0); jouer(1320, 0.14)
    setTimeout(() => ctx.close().catch(() => {}), 900)
  } catch { /* son indisponible */ }
}

const Marque = () => <div className="brand"><div className="logo"><img src={logo} alt="" /></div><div><b>Mondial Code</b><small>Espace admin</small></div></div>

function Shell({ session, onLogout }: { session: Session; onLogout: () => void }) {
  const role = session.utilisateur.role
  const pages = PAGES.filter((p) => p.roles.includes(role))
  const fromHash = () => (pages.some((p) => p.key === location.hash.slice(1)) ? location.hash.slice(1) : 'tableau')
  const [page, setPage] = useState(fromHash)
  const [open, setOpen] = useState(false)
  const [fermes, setFermes] = useState<Set<string>>(new Set())
  const [menu, setMenu] = useState(false)
  const [q, setQ] = useState('')
  const resume = useLoad<{ demandesNouvelles: number; eleves?: number; messagesNonLus?: number; promoARappeler?: number | null; paiementsDeclares?: number | null; alertesNonLues?: number; leconsAValider?: number }>('/gestion/resume')
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const m = () => resume.reload()
    addEventListener('code:maj', m)
    return () => removeEventListener('code:maj', m)
  }, [resume.reload])
  // Nouveautés : vérifiées toutes les 20 secondes ; un son léger quand un élève s'inscrit, s'inscrit à la promo,
  // écrit, réserve ou déclare un paiement.
  useEffect(() => {
    const t = setInterval(() => { resume.reload() }, 20000)
    return () => clearInterval(t)
  }, [resume.reload])
  const [elevesVus, setElevesVus] = useState<number | null>(() => { try { const v = localStorage.getItem('code.admin.elevesVus'); return v === null ? null : Number(v) } catch { return null } })
  const total = resume.data ? (resume.data.eleves ?? 0) + (resume.data.promoARappeler ?? 0) + (resume.data.messagesNonLus ?? 0) + (resume.data.demandesNouvelles ?? 0) + (resume.data.paiementsDeclares ?? 0) + (resume.data.leconsAValider ?? 0) : null
  const precedent = useRef<number | null>(null)
  useEffect(() => {
    if (total === null) return
    if (precedent.current !== null && total > precedent.current) sonnerite()
    precedent.current = total
  }, [total])
  useEffect(() => {
    // Première visite : les élèves déjà là ne comptent pas comme nouveaux.
    if (elevesVus === null && resume.data?.eleves !== undefined) marquerElevesVus(resume.data.eleves)
  }, [resume.data?.eleves, elevesVus])
  const marquerElevesVus = (n: number) => { setElevesVus(n); try { localStorage.setItem('code.admin.elevesVus', String(n)) } catch { /* aperçu */ } }
  useEffect(() => { if (page === 'eleves' && resume.data?.eleves !== undefined) marquerElevesVus(resume.data.eleves) }, [page, resume.data?.eleves])
  useEffect(() => {
    const h = () => setPage(fromHash())
    addEventListener('hashchange', h)
    return () => removeEventListener('hashchange', h)
  })
  useEffect(() => {
    if (!menu) return
    const f = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenu(false) }
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false)
    addEventListener('mousedown', f); addEventListener('keydown', k)
    return () => { removeEventListener('mousedown', f); removeEventListener('keydown', k) }
  }, [menu])
  const go = (k: string) => {
    setPage(k); setOpen(false); setMenu(false); setQ('')
    try { history.replaceState(null, '', `#${k}`) } catch { /* ignoré */ }
    scrollTo(0, 0)
    resume.reload()
  }
  const current = pages.find((p) => p.key === page) ?? pages[0]
  const u = session.utilisateur
  const initiales = `${u.prenom[0] ?? ''}${u.nom[0] ?? ''}`.toUpperCase()
  const groupes = [...new Set(pages.map((p) => p.groupe ?? ''))]
  const El = current.el
  const nouveauxEleves = Math.max(0, (resume.data?.eleves ?? 0) - (elevesVus ?? resume.data?.eleves ?? 0))
  const compteur = (k: string) => (k === 'eleves' ? nouveauxEleves : k === 'demandes' ? resume.data?.demandesNouvelles : k === 'messages' ? resume.data?.messagesNonLus : k === 'promo' ? resume.data?.promoARappeler : k === 'paiements' ? resume.data?.paiementsDeclares : k === 'calendrier' ? resume.data?.alertesNonLues : k === 'lecons' ? resume.data?.leconsAValider : 0) || 0
  const aTraiter = pages.reduce((n, p) => n + compteur(p.key), 0)
  useEffect(() => { document.title = aTraiter ? `(${aTraiter}) Mondial Code · Espace admin` : 'Mondial Code · Espace admin' }, [aTraiter])
  const trouves = q.trim() ? pages.filter((p) => `${p.label} ${p.groupe ?? ''}`.toLowerCase().includes(q.trim().toLowerCase())) : []
  return (
    <div className="layout">
      <header className="topbar">
        <button className="btn burger" onClick={() => setOpen(!open)} aria-label="Ouvrir le menu"><Menu size={20} /></button>
        <Marque />
        {PREVIEW ? <span className="demo">Aperçu · données de démonstration</span> : null}
        <div className="spacer" />
        <div className="search" style={{ position: 'relative' }}>
          <Search size={18} />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher" aria-label="Rechercher une page"
            onKeyDown={(e) => { if (e.key === 'Enter' && trouves[0]) go(trouves[0].key) }} />
          {trouves.length ? (
            <div className="card menu-compte" style={{ right: 0, top: 52, width: '100%' }}>
              {trouves.slice(0, 8).map((p) => <button key={p.key} className="btn" onClick={() => go(p.key)}><p.icon size={16} /> {p.label}</button>)}
            </div>
          ) : null}
        </div>
        <div ref={menuRef} style={{ position: 'relative' }}>
          <button className="avatar" onClick={() => setMenu(!menu)} aria-label={`Compte de ${u.prenom} ${u.nom}`} aria-expanded={menu}>{initiales}</button>
          {menu ? (
            <div className="card menu-compte" style={{ right: 0, top: 52 }}>
              <div className="who"><b>{u.prenom} {u.nom}</b><div className="muted" style={{ fontSize: 13 }}>{ROLES[role as Exclude<Role, 'eleve'>]?.nom ?? role}</div></div>
              <button className="btn" onClick={() => go('compte')}><KeyRound size={16} /> Mon compte</button>
              <button className="btn" onClick={onLogout}><LogOut size={16} /> Déconnexion</button>
            </div>
          ) : null}
        </div>
      </header>
      <nav className={`side${open ? ' open' : ''}`} aria-label="Menu principal">
        {groupes.map((g) => {
          const ferme = fermes.has(g)
          return (
            <div key={g}>
              {g ? (
                <button className={`group${ferme ? ' ferme' : ''}`} aria-expanded={!ferme} onClick={() => setFermes((f) => { const n = new Set(f); if (n.has(g)) n.delete(g); else n.add(g); return n })}>
                  {g}<ChevronUp size={18} />
                </button>
              ) : null}
              {!ferme ? pages.filter((p) => (p.groupe ?? '') === g).map((p) => (
                <button key={p.key} className={`nav${p.key === current.key ? ' on' : ''}`} onClick={() => go(p.key)} aria-current={p.key === current.key ? 'page' : undefined}>
                  <p.icon size={22} />{p.label}
                  {compteur(p.key) ? <span className="count rouge" aria-label={`${compteur(p.key)} nouveau${compteur(p.key) > 1 ? 'x' : ''}`}>{compteur(p.key)}</span> : null}
                </button>
              )) : null}
            </div>
          )
        })}
      </nav>
      {open ? <div className="drawer-bg" style={{ zIndex: 14 }} onClick={() => setOpen(false)} /> : null}
      <main className="main">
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
      if (s.utilisateur.role === 'eleve') throw new ApiError('Les élèves se connectent dans l\'appli mobile Mondial Code.', 403)
      onOk(s)
    } catch (e) { setErr(e instanceof ApiError ? e.message : 'Une erreur est survenue.') } finally { setBusy(false) }
  }
  return (
    <div className="login">
      <form className="card" onSubmit={(e) => { e.preventDefault(); entrer(telephone, motDePasse) }}>
        <Marque />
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
