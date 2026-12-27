// Mots de passe : scrypt (module crypto de Node) avec un sel unique. Sessions : jeton JWT signé.
import { scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';

export const ROLES = ['eleve', 'ecole', 'support', 'gestionnaire', 'admin'];
/** Rôles de l'équipe (espace admin). L'élève utilise l'appli mobile. */
export const ROLES_EQUIPE = ['admin', 'gestionnaire', 'support', 'ecole'];

export function hashPassword(plain) {
  const salt = randomBytes(16).toString('hex');
  return `scrypt$${salt}$${scryptSync(plain, salt, 64).toString('hex')}`;
}

export function verifyPassword(plain, stored) {
  if (typeof plain !== 'string' || typeof stored !== 'string' || !stored.startsWith('scrypt$')) return false;
  const [, salt, hash] = stored.split('$');
  const candidate = scryptSync(plain, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return expected.length === candidate.length && timingSafeEqual(candidate, expected);
}

/** Élèves : 30 jours (appli mobile). Personnel : 12 heures. */
export function signToken(user, secret) {
  return jwt.sign({ sub: user.id, role: user.role }, secret, { expiresIn: user.role === 'eleve' ? '30d' : '12h' });
}

export function readUser(secret) {
  return (req, _res, next) => {
    const h = req.get('authorization') ?? '';
    if (h.startsWith('Bearer ')) {
      try {
        const p = jwt.verify(h.slice(7), secret);
        req.user = { id: p.sub, role: p.role };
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
