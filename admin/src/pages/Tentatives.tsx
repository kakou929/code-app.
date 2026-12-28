// Tentatives de quiz : examens blancs et séries terminées par les élèves dans l'appli.
import { dateHeure, type Tentative } from '../api'
import { useLoad, Loading, Err, Oui, PageHead, Table } from '../ui'

const TYPES: Record<string, string> = { examen: 'Examen blanc', niveau: 'Teste ton niveau', serie: 'Série', panneaux: 'Quiz panneaux', erreurs: 'Mes erreurs' }
const duree = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}` : `${s} s`)

export default function Tentatives() {
  const { data, error, reload } = useLoad<Tentative[]>('/gestion/tentatives')
  if (error) return <Err e={error} retry={reload} />
  if (!data) return <Loading />
  const reussies = data.filter((t) => t.reussi).length
  const moyenne = data.length ? Math.round(data.reduce((s, t) => s + t.pourcentage, 0) / data.length) : null
  return (
    <>
      <PageHead trail={['Tentatives de quiz', 'Liste']} title="Tentatives de quiz"
        sub={data.length ? `${data.length} tentative${data.length > 1 ? 's' : ''} · ${reussies} réussie${reussies > 1 ? 's' : ''} · moyenne ${moyenne} %` : 'Les examens blancs et séries terminés par les élèves apparaîtront ici.'} />
      <Table rows={data} search={(t) => `${t.eleve} ${t.serie}`} empty="Aucune tentative"
        filtres={[
          { label: 'Type', options: [...new Set(data.map((t) => t.type))].map((t) => [t, TYPES[t] ?? t]), test: (t, v) => t.type === v },
          { label: 'Réussie', options: [['oui', 'Oui'], ['non', 'Non']], test: (t, v) => t.reussi === (v === 'oui') },
        ]}
        cols={[
          { h: 'Élève', c: (t) => <b>{t.eleve}</b>, sort: (t) => t.eleve },
          { h: 'Série', c: (t) => t.serie, sort: (t) => t.serie },
          { h: 'Terminée le', c: (t) => dateHeure(t.le), sort: (t) => t.le },
          { h: 'Durée', c: (t) => duree(t.secondes), sort: (t) => t.secondes },
          { h: 'Bonnes réponses', c: (t) => `${t.score} / ${t.total}`, sort: (t) => t.score },
          { h: 'Score', c: (t) => <b style={{ color: t.reussi ? 'var(--green)' : t.pourcentage >= 50 ? '#facc15' : 'var(--red)' }}>{t.pourcentage} %</b>, sort: (t) => t.pourcentage },
          { h: 'Réussie', c: (t) => <Oui v={t.reussi} /> },
        ]} />
      <p className="muted" style={{ fontSize: 13, marginTop: 12 }}>Un examen blanc est réussi à 35 bonnes réponses sur 40, une série à 80 %.</p>
    </>
  )
}
