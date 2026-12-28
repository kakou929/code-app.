// Séries du code de la route : les thèmes de questions que l'élève voit dans « Séries de quiz ».
import { useState } from 'react'
import { Eye, Pencil, Plus } from 'lucide-react'
import { api, type Serie } from '../api'
import { useLoad, useAction, Loading, Err, Msg, Modal, Oui, PageHead, Table } from '../ui'
import type { PageProps } from '../App'

const NOMS_ICONES: Record<string, string> = { traffic: 'Feux', driver: 'Conducteur', road: 'Route', speed: 'Vitesse', priority: 'Priorité', danger: 'Danger', firstAid: 'Secours', shield: 'Sécurité', key: 'Clé', doc: 'Document', cours: 'Livre', conduite: 'Volant', bus: 'Bus', flag: 'Drapeau', pin: 'Lieu', clock: 'Horloge', bulb: 'Idée', star: 'Étoile', users: 'Usagers', rain: 'Pluie' }

export default function Series({ go }: PageProps) {
  const { data, error, reload } = useLoad<{ icones: string[]; series: Serie[] }>('/gestion/series')
  const [edit, setEdit] = useState<Partial<Serie> | null>(null)
  if (error) return <Err e={error} retry={reload} />
  if (!data) return <Loading />
  return (
    <>
      <PageHead trail={['Séries', 'Liste']} title="Séries" sub="Les thèmes de questions proposés dans l'appli, onglet Code, « Séries de quiz ».">
        <button className="btn primary" onClick={() => setEdit({ titre: '', icon: data.icones[0], actif: true })}><Plus size={18} /> Créer</button>
      </PageHead>
      <Table rows={data.series} search={(s) => s.titre} empty="Aucune série" filtres={[{ label: 'Active', options: [['oui', 'Oui'], ['non', 'Non']], test: (s, v) => s.actif === (v === 'oui') }]} cols={[
        { h: '#', c: (s) => s.ordre, sort: (s) => s.ordre },
        { h: 'Nom', c: (s) => <b>{s.titre}</b>, sort: (s) => s.titre },
        { h: 'Icône', c: (s) => <span className="badge b-blue">{NOMS_ICONES[s.icon] ?? s.icon}</span> },
        { h: 'Questions', c: (s) => s.questions, sort: (s) => s.questions },
        { h: 'Actives', c: (s) => s.actives, sort: (s) => s.actives },
        { h: 'Active', c: (s) => <Oui v={s.actif} /> },
        { h: ' ', c: (s) => (
          <div className="row" style={{ gap: 4, flexWrap: 'nowrap' }}>
            <button className="btn lien gris" onClick={() => go('questions')}><Eye size={16} /> Questions</button>
            <button className="btn lien" onClick={() => setEdit(s)}><Pencil size={16} /> Modifier</button>
          </div>
        ) },
      ]} />
      {edit ? <EditionSerie s={edit} icones={data.icones} onClose={() => setEdit(null)} onOk={() => { setEdit(null); reload() }} /> : null}
    </>
  )
}

function EditionSerie({ s, icones, onClose, onOk }: { s: Partial<Serie>; icones: string[]; onClose: () => void; onOk: () => void }) {
  const [titre, setTitre] = useState(s.titre ?? '')
  const [icon, setIcon] = useState(s.icon ?? icones[0])
  const [ordre, setOrdre] = useState(String(s.ordre ?? ''))
  const [actif, setActif] = useState(s.actif ?? true)
  const { busy, msg, run } = useAction()
  const envoyer = () => run(async () => {
    const corps = { titre, icon, actif, ...(ordre ? { ordre: Number(ordre) } : {}) }
    await (s.id ? api(`/gestion/series/${s.id}`, 'PUT', corps) : api('/gestion/series', 'POST', corps))
    onOk()
  })
  return (
    <Modal title={s.id ? `Modifier « ${s.titre} »` : 'Nouvelle série'} onClose={onClose}>
      <div style={{ display: 'grid', gap: 14 }}>
        <label>Nom de la série<input value={titre} onChange={(e) => setTitre(e.target.value)} maxLength={80} /></label>
        <div className="form">
          <label>Icône<select value={icon} onChange={(e) => setIcon(e.target.value)}>{icones.map((i) => <option key={i} value={i}>{NOMS_ICONES[i] ?? i}</option>)}</select></label>
          <label>Ordre<input type="number" min={0} value={ordre} onChange={(e) => setOrdre(e.target.value)} placeholder="À la fin" /></label>
        </div>
        <label className="case"><input type="checkbox" checked={actif} onChange={(e) => setActif(e.target.checked)} /> Visible dans l'appli</label>
        <Msg msg={msg} />
        <div className="row"><button className="btn primary" disabled={busy || !titre.trim()} onClick={envoyer}>{s.id ? 'Enregistrer' : 'Créer la série'}</button><button className="btn" onClick={onClose}>Annuler</button></div>
      </div>
    </Modal>
  )
}
