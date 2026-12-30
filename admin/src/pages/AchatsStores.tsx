// Achats intégrés : accès complet au code acheté dans Google Play ou l'App Store, vérifié par le serveur.
import { dateHeure } from '../api'
import { useLoad, Loading, Err, PageHead, Table, Oui } from '../ui'

type AchatStore = { id: string; store: 'google' | 'apple'; produit: string; commande: string | null; essai: boolean; le: string; eleveId: string; eleveNom: string }
const STORES: Record<string, string> = { google: 'Google Play', apple: 'App Store' }

export default function AchatsStores() {
  const { data, error, reload } = useLoad<AchatStore[]>('/gestion/achats-stores')
  if (error) return <Err e={error} retry={reload} />
  if (!data) return <Loading />
  return (
    <>
      <PageHead trail={['Achats dans les stores', 'Liste']} title="Achats dans les stores"
        sub={data.length ? `${data.length} achat${data.length > 1 ? 's' : ''} de l'accès complet au code` : "Les achats de l'accès complet au code faits dans Google Play ou l'App Store apparaîtront ici."} />
      <Table rows={data} search={(a) => `${a.eleveNom} ${a.commande ?? ''}`} empty="Aucun achat"
        filtres={[{ label: 'Store', options: [['google', 'Google Play'], ['apple', 'App Store']], test: (a, v) => a.store === v }]}
        cols={[
          { h: 'Élève', c: (a) => <b>{a.eleveNom}</b>, sort: (a) => a.eleveNom },
          { h: 'Store', c: (a) => STORES[a.store] ?? a.store, sort: (a) => a.store },
          { h: 'Acheté le', c: (a) => dateHeure(a.le), sort: (a) => a.le },
          { h: 'N° de commande', c: (a) => a.commande ?? '-' },
          { h: 'Achat de test', c: (a) => <Oui v={a.essai} /> },
        ]} />
      <p className="muted" style={{ fontSize: 13, marginTop: 12 }}>Le prix et les remboursements se gèrent dans Google Play Console et App Store Connect. Le montant encaissé vous est versé par le store, commission déduite.</p>
    </>
  )
}
