// Petites fonctions de validation, sans dépendance. Chaque route décrit ses champs
// et rejette tout ce qui n'est pas attendu (pas de champs inconnus enregistrés).

export class ValidationError extends Error {
  constructor(details) {
    super('Données invalides.');
    this.details = details;
  }
}

const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

export const rules = {
  text: (max = 200, { required = true } = {}) => (v) => {
    if (v === undefined || v === null || v === '') return required ? 'requis' : null;
    if (typeof v !== 'string') return 'doit être un texte';
    if (v.trim().length > max) return `${max} caractères au plus`;
    return null;
  },
  int: (min, max, { required = true } = {}) => (v) => {
    if (v === undefined || v === null) return required ? 'requis' : null;
    if (!Number.isInteger(v)) return 'doit être un nombre entier';
    if (v < min || v > max) return `entre ${min} et ${max}`;
    return null;
  },
  date: ({ required = true } = {}) => (v) => {
    if (v === undefined || v === null || v === '') return required ? 'requis' : null;
    return isDate(v) ? null : 'date attendue au format AAAA-MM-JJ';
  },
  time: () => (v) => (typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? null : 'heure attendue au format HH:MM'),
  oneOf: (values, { required = true } = {}) => (v) => {
    if (v === undefined || v === null) return required ? 'requis' : null;
    return values.includes(v) ? null : `valeur parmi : ${values.join(', ')}`;
  },
  bool: ({ required = true } = {}) => (v) => {
    if (v === undefined) return required ? 'requis' : null;
    return typeof v === 'boolean' ? null : 'vrai ou faux attendu';
  },
  phoneCI: ({ required = true } = {}) => (v) => {
    if (v === undefined || v === null || v === '') return required ? 'requis' : null;
    const digits = String(v).replace(/\D/g, '');
    return /^(225)?\d{10}$/.test(digits) ? null : 'numéro ivoirien à 10 chiffres attendu';
  },
};

export function validate(body, schema) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ValidationError({ _: 'objet attendu' });
  const out = {};
  const details = {};
  for (const [key, check] of Object.entries(schema)) {
    const err = check(body[key]);
    if (err) details[key] = err;
    else if (body[key] !== undefined) out[key] = typeof body[key] === 'string' ? body[key].trim() : body[key];
  }
  if (Object.keys(details).length) throw new ValidationError(details);
  return out;
}
