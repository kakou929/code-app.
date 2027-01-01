// Mots de passe : scrypt (module crypto de Node) avec un sel unique. Sessions : jeton JWT signé.
import { scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';

export const ROLES = ['eleve', 'moniteur', 'ecole', 'support', 'gestionnaire', 'admin'];
/** Rôles de l'équipe (espace admin). L'élève utilise l'appli mobile. */
export const ROLES_EQUIPE = ['admin', 'gestionnaire', 'support', 'ecole'];

export function hashPassword(plain) {
  const salt = randomBytes(16).toString('hex');
  return `scrypt$${salt}$${scryptSync(plain, salt, 64).toString('hex')}`;
}

/** Empreinte d'essai : la vérification prend le même temps qu'un compte existe ou non. */
const FAUX = hashPassword('compte-inexistant-mondial-code');

export function verifyPassword(plain, stored) {
  if (typeof stored !== 'string' || !stored.startsWith('scrypt$')) stored = FAUX;
  if (typeof plain !== 'string') return false;
  const [, salt, hash] = stored.split('$');
  const candidate = scryptSync(plain, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return expected.length === candidate.length && timingSafeEqual(candidate, expected);
}

/** Élèves : 30 jours (appli mobile). Personnel : 12 heures. */
/** v : version du jeton. Elle change quand le mot de passe change ou que l'accès est retiré, ce qui coupe les autres sessions. */
export function signToken(user, secret) {
  return jwt.sign({ sub: user.id, role: user.role, v: user.jv ?? 0 }, secret, { algorithm: 'HS256', issuer: 'mondial-code', expiresIn: user.role === 'eleve' ? '30d' : '12h' });
}

/** Mots de passe trop faciles à deviner, refusés à la création et au changement. */
export function motDePasseFaible(mdp, telephone = '') {
  const m = String(mdp).toLowerCase();
  const chiffres = String(telephone).replace(/\D/g, '');
  if (/^(.)\1+$/.test(m)) return true;
  if ('0123456789012345678909876543210'.includes(m) || 'azertyuiopqwertyuiop'.includes(m)) return true;
  if (chiffres && (m.includes(chiffres.slice(-8)) || chiffres.includes(m))) return true;
  return ['motdepasse', 'password', 'ovolant', 'mondialcode', 'mondial123', 'azerty123', 'qwerty123', 'abidjan', 'iloveyou', 'bonjour1', 'soleil123', 'jesus123', 'dieu1234'].some((x) => m.startsWith(x));
}

export function readUser(secret) {
  return (req, _res, next) => {
    const h = req.get('authorization') ?? '';
    if (h.startsWith('Bearer ')) {
      try {
        const p = jwt.verify(h.slice(7), secret, { algorithms: ['HS256'], issuer: 'mondial-code' });
        req.user = { id: p.sub, role: p.role, v: p.v ?? 0 };
      } catch {
        req.user = null;
      }
    }
    next();
  };
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ erreur: 'Connexion requise.' });
    if (roles.length && !roles.includes(req.user.role)) return res.status(403).json({ erreur: "Vous n'avez pas accès à cette fonction." });
    next();
  };
}
