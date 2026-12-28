import { dateHeure, type Ligne } from '../api'
import { useLoad, Loading, Err, Table, PageHead } from '../ui'

const MOTS: [RegExp, string][] = [[/confirmee/g, 'confirmée'], [/refusee/g, 'refusée'], [/\becole\b/g, 'auto-école'], [/\bgestionnaire\b/g, 'gestionnaire'], [/\badmin\b/g, 'administrateur']]
const joli = (a: string) => { const t = MOTS.reduce((s, [r, v]) => s.replace(r, v), a); return t.charAt(0).toUpperCase() + t.slice(1) }

export default function Journal() {
  const { data, error, reload } = useLoad<Ligne[]>('/gestion/journal')
  if (error) return <Err e={error} retry={reload} />
  if (!data) return <Loading />
  return (
    <>
      <PageHead trail={['Historique', 'Liste']} title="Historique des actions" sub="Qui a fait quoi dans l'espace admin : connexions, demandes traitées, équipe, auto-écoles." />
      <Table rows={data} empty="Rien pour le moment." search={(l) => `${l.parNom} ${l.action} ${l.cibleNom ?? ''}`} cols={[
        { h: 'Quand', c: (l) => dateHeure(l.at) },
        { h: 'Qui', c: (l) => <b>{l.parNom}</b> },
        { h: 'Action', c: (l) => joli(l.action) },
        { h: 'Concerne', c: (l) => l.cibleNom ?? '—' },
      ]} />
    </>
  )
}
