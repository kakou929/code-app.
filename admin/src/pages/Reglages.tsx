import { useEffect, useState } from 'react'
import { api, telFr } from '../api'
import { useAction, Msg } from '../ui'

export default function Reglages() {
  const [tel, setTel] = useState('')
  const [mail, setMail] = useState('')
  const a = useAction()
  useEffect(() => { api<{ telephoneAide: string; emailAide: string }>('/config').then((c) => { setTel(c.telephoneAide ? telFr(c.telephoneAide) : ''); setMail(c.emailAide) }).catch(() => undefined) }, [])
  return (
    <>
      <h1>Réglages de l'appli</h1>
      <div className="card" style={{ display: 'grid', gap: 14, maxWidth: 560 }}>
        <label>Numéro du service d'aide<input id="telAide" inputMode="tel" value={tel} onChange={(e) => setTel(e.target.value)} placeholder="07 00 00 00 00" /></label>
        <p className="muted" style={{ margin: 0 }}>Il active les boutons Appeler et WhatsApp dans l'appli élèves. Laissez vide pour les griser.</p>
        <label>E-mail d'aide (facultatif)<input id="mailAide" type="email" value={mail} onChange={(e) => setMail(e.target.value)} /></label>
        <Msg msg={a.msg} />
        <button className="btn accent" style={{ justifySelf: 'start' }} disabled={a.busy} onClick={() => a.run(() => api('/gestion/config', 'PUT', { telephoneAide: tel.replace(/\D/g, ''), emailAide: mail }), 'Réglages enregistrés. L\'appli les prendra à sa prochaine ouverture.')}>Enregistrer</button>
      </div>
    </>
  )
}
