import { useEffect, useState } from 'react'
import { api, telFr } from '../api'
import { useAction, Msg } from '../ui'

type Config = { telephoneAide: string; emailAide: string; lienPaiement: string; prixFormule: number }

export default function Reglages() {
  const [tel, setTel] = useState('')
  const [mail, setMail] = useState('')
  const [lien, setLien] = useState('')
  const [prix, setPrix] = useState('35000')
  const a = useAction()
  useEffect(() => {
    api<Config>('/config').then((c) => { setTel(c.telephoneAide ? telFr(c.telephoneAide) : ''); setMail(c.emailAide); setLien(c.lienPaiement ?? ''); setPrix(String(c.prixFormule ?? 35000)) }).catch(() => undefined)
  }, [])
  return (
    <>
      <h1>Réglages de l'appli</h1>
      <div className="card" style={{ display: 'grid', gap: 14, maxWidth: 560 }}>
        <label>Numéro du service d'aide<input id="telAide" inputMode="tel" value={tel} onChange={(e) => setTel(e.target.value)} placeholder="07 00 00 00 00" /></label>
        <p className="muted" style={{ margin: 0 }}>Il active les boutons Appeler et WhatsApp dans l'appli élèves. Laissez vide pour les griser.</p>
        <label>E-mail d'aide (facultatif)<input id="mailAide" type="email" value={mail} onChange={(e) => setMail(e.target.value)} /></label>
        <h2 style={{ margin: '8px 0 0', fontSize: 17 }}>Formule Code + conduite</h2>
        <label>Prix de la formule (FCFA)<input id="prixFormule" inputMode="numeric" value={prix} onChange={(e) => setPrix(e.target.value.replace(/\D/g, ''))} /></label>
        <label>Lien de paiement<input id="lienPaiement" type="url" value={lien} onChange={(e) => setLien(e.target.value.trim())} placeholder="https://…" /></label>
        <p className="muted" style={{ margin: 0 }}>L'adresse de votre page de paiement (Wave, Orange Money, MTN MoMo, banque…), commençant par https://. Elle active le bouton Payer de la page « Nos offres ». Laissez vide pour le griser.</p>
        <Msg msg={a.msg} />
        <button className="btn accent" style={{ justifySelf: 'start' }} disabled={a.busy} onClick={() => a.run(() => api('/gestion/config', 'PUT', { telephoneAide: tel.replace(/\D/g, ''), emailAide: mail, lienPaiement: lien, prixFormule: Number(prix || 0) }), 'Réglages enregistrés. L\'appli les prendra à sa prochaine ouverture.')}>Enregistrer</button>
      </div>
    </>
  )
}
