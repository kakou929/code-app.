// Messages : conversations entre chaque élève et l'équipe, écrites depuis l'appli (Profil, « Écrire à l'équipe »).
import { useEffect, useRef, useState } from 'react'
import { Reply, Send } from 'lucide-react'
import { api, dateHeure, telFr, type Fil, type MessageFil } from '../api'
import { useLoad, useAction, Loading, Err, Msg, Modal, Oui, PageHead, Table, ilYa } from '../ui'

export default function Messages() {
  const { data, error, reload } = useLoad<Fil[]>('/gestion/messages')
  const [ouvert, setOuvert] = useState<Fil | null>(null)
  // Chat en direct : la liste se met à jour toute seule toutes les 8 secondes.
  useEffect(() => { const t = setInterval(() => { reload() }, 8000); return () => clearInterval(t) }, [reload])
  if (error) return <Err e={error} retry={reload} />
  if (!data) return <Loading />
  const nonLus = data.reduce((s, f) => s + f.nonLus, 0)
  return (
    <>
      <PageHead trail={['Messages', 'Liste']} title="Messages" sub={nonLus ? `${nonLus} message${nonLus > 1 ? 's' : ''} d'élève${nonLus > 1 ? 's' : ''} pas encore lu${nonLus > 1 ? 's' : ''}` : 'Les élèves écrivent à l\'équipe depuis l\'appli, onglet Profil.'} />
      <Table rows={data} onRow={setOuvert} search={(f) => `${f.eleve} ${f.dernier.texte}`} empty="Aucun message"
        filtres={[{ label: 'État', options: [['non', 'À lire'], ['oui', 'Lus']], test: (f, v) => (v === 'non' ? f.nonLus > 0 : f.nonLus === 0) }]}
        cols={[
          { h: 'Élève', c: (f) => <b>{f.eleve}</b>, sort: (f) => f.eleve },
          { h: 'Expéditeur', c: (f) => (f.dernier.de === 'eleve' ? 'Élève' : 'Équipe') },
          { h: 'Message', c: (f) => <div className="clamp">{f.dernier.texte}</div> },
          { h: 'Messages', c: (f) => f.nombre },
          { h: 'Lu', c: (f) => <Oui v={f.nonLus === 0} titre={f.nonLus ? `${f.nonLus} à lire` : 'Lu'} /> },
          { h: 'Envoyé', c: (f) => <span title={dateHeure(f.dernier.creeLe)}>{ilYa(f.dernier.creeLe)}</span>, sort: (f) => f.dernier.creeLe },
          { h: ' ', c: (f) => <button className="btn lien" onClick={(e) => { e.stopPropagation(); setOuvert(f) }}><Reply size={16} /> Répondre</button> },
        ]} />
      {ouvert ? <Conversation f={ouvert} onClose={() => { setOuvert(null); reload() }} /> : null}
    </>
  )
}

function Conversation({ f, onClose }: { f: Fil; onClose: () => void }) {
  const { data, error, reload } = useLoad<{ eleve: { nom: string; telephone: string }; messages: MessageFil[] }>(`/gestion/messages/${f.eleveId}`)
  const [texte, setTexte] = useState('')
  const { busy, msg, run } = useAction()
  const bas = useRef<HTMLDivElement>(null)
  // Chat en direct : les nouveaux messages de l'élève arrivent toutes les 3 secondes, sans recharger.
  useEffect(() => { const t = setInterval(() => { reload() }, 3000); return () => clearInterval(t) }, [reload])
  const nb = data?.messages.length ?? 0
  useEffect(() => { bas.current?.scrollIntoView({ block: 'end' }) }, [nb])
  const envoyer = () => { if (texte.trim() && !busy) run(async () => { await api(`/gestion/messages/${f.eleveId}`, 'POST', { texte }); setTexte(''); reload() }) }
  return (
    <Modal title={f.eleve} onClose={onClose}>
      <p className="muted" style={{ marginTop: -8 }}><span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 4, background: '#3ecf8e', marginRight: 6 }} />Chat en direct · Téléphone : {telFr(f.telephone)}</p>
      {error ? <Err e={error} retry={reload} /> : !data ? <Loading /> : (
        <div className="chat">
          {data.messages.map((m) => (
            <div key={m.id} className={`bulle ${m.de === 'equipe' ? 'moi' : 'eux'}`}>{m.texte}<small>{m.de === 'equipe' ? `${m.parNom ?? 'Équipe'} · ` : ''}{dateHeure(m.creeLe)}</small></div>
          ))}
          <div ref={bas} />
        </div>
      )}
      <Msg msg={msg} />
      <form className="row" style={{ flexWrap: 'nowrap', marginTop: 8 }} onSubmit={(e) => { e.preventDefault(); envoyer() }}>
        <textarea rows={2} value={texte} onChange={(e) => setTexte(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); envoyer() } }} maxLength={1000} placeholder="Votre réponse (Entrée pour envoyer)" aria-label="Votre réponse" />
        <button className="btn primary" disabled={busy || !texte.trim()}><Send size={16} /> Envoyer</button>
      </form>
    </Modal>
  )
}
