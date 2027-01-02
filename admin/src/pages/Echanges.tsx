// Tous les échanges de la plateforme : messages entre les élèves et l'équipe, réservations de leçons,
// commentaires des moniteurs et avis des élèves, du plus récent au plus ancien.
import { dateHeure } from '../api'
import { useLoad, Loading, Err, Table, PageHead } from '../ui'

type Echange = { id: string; type: 'message' | 'reservation' | 'commentaire' | 'avis'; le: string; de: string; vers: string; texte: string; eleveId: string }
const TYPES: [string, string][] = [['message', 'Message'], ['reservation', 'Réservation'], ['commentaire', 'Commentaire du moniteur'], ['avis', "Avis de l'élève"]]
const COULEURS: Record<string, string> = { message: 'b-blue', reservation: 'b-yellow', commentaire: 'b-green', avis: 'b-gray' }

export default function Echanges() {
  const { data, error, reload } = useLoad<Echange[]>('/gestion/echanges')
  if (error) return <Err e={error} retry={reload} />
  if (!data) return <Loading />
  return (
    <>
      <PageHead trail={['Utilisateurs', 'Tous les échanges']} title="Tous les échanges" sub={`${data.length} échange${data.length > 1 ? 's' : ''} sur la plateforme`} />
      <p className="muted" style={{ marginTop: -14, marginBottom: 20 }}>Messages des élèves et de l'équipe, réservations de leçons, commentaires des moniteurs et avis des élèves. Pour répondre à un élève, ouvrez la page Messages.</p>
      <Table rows={data} parPage={20} search={(x) => `${x.de} ${x.vers} ${x.texte}`} filtres={[{ label: 'Type', options: TYPES, test: (x, v) => x.type === v }]} empty="Les échanges apparaîtront ici." cols={[
        { h: 'Type', c: (x) => <span className={`badge ${COULEURS[x.type] ?? 'b-gray'}`}>{TYPES.find(([k]) => k === x.type)?.[1] ?? x.type}</span> },
        { h: 'De', c: (x) => <b>{x.de}</b> },
        { h: 'À', c: (x) => x.vers },
        { h: 'Contenu', c: (x) => <span className="clamp">{x.texte}</span> },
        { h: 'Date', c: (x) => dateHeure(x.le), sort: (x) => x.le },
      ]} />
    </>
  )
}
