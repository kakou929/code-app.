import { useEffect, useState } from 'react'
import { api, telFr } from '../api'
import { useAction, Msg, PageHead } from '../ui'

type Config = { telephoneAide: string; emailAide: string; lienPaiement: string; prixFormule: number; prixPriseEnCharge?: number; prixKm?: number; prixLecon?: number; fraisVisite?: number; fraisPermis?: number; paiement?: { wave: { numero: string; lien: string }; orange: { numero: string } }; banniere?: { active: boolean; texte: string; lien: string } }

/** État des alertes immédiates (Firebase) sur le serveur. */
function EtatAlertes() {
  const [e, setE] = useState<{ actif: boolean; appareils: number; eleves: number } | null>(null)
  useEffect(() => { api<{ actif: boolean; appareils: number; eleves: number }>('/gestion/push').then(setE).catch(() => setE(null)) }, [])
  if (!e) return null
  return (
    <div className="card" style={{ display: 'grid', gap: 6 }}>
      <h2 style={{ margin: 0, fontSize: 17 }}>Alertes immédiates (Firebase)</h2>
      {e.actif
        ? <p style={{ margin: 0 }}><b style={{ color: 'var(--green, #3ecf8e)' }}>Actives sur le serveur.</b> {e.eleves} élève{e.eleves > 1 ? 's' : ''} {e.eleves > 1 ? 'peuvent' : 'peut'} les recevoir ({e.appareils} téléphone{e.appareils > 1 ? 's' : ''}). Un téléphone s'ajoute quand l'élève se connecte avec la nouvelle appli.</p>
        : <p style={{ margin: 0 }}><b style={{ color: 'var(--amber, #f5a524)' }}>Pas encore réglées sur le serveur.</b> Ajoutez FIREBASE_SERVICE_ACCOUNT_JSON dans Render (voir HEBERGEMENT.md), puis redémarrez le serveur.</p>}
    </div>
  )
}

export default function Reglages() {
  const [tel, setTel] = useState('')
  const [mail, setMail] = useState('')
  const [lien, setLien] = useState('')
  const [prix, setPrix] = useState('35000')
  const [prise, setPrise] = useState('1000')
  const [parKm, setParKm] = useState('300')
  const [lecon, setLecon] = useState('5000')
  const [waveNum, setWaveNum] = useState('')
  const [waveLien, setWaveLien] = useState('')
  const [orangeNum, setOrangeNum] = useState('')
  const [visite, setVisite] = useState('21100')
  const [permis, setPermis] = useState('12500')
  const [pubActive, setPubActive] = useState(false)
  const [pubTexte, setPubTexte] = useState('')
  const [pubLien, setPubLien] = useState('')
  const a = useAction()
  useEffect(() => {
    api<Config>('/config').then((c) => { setTel(c.telephoneAide ? telFr(c.telephoneAide) : ''); setMail(c.emailAide); setLien(c.lienPaiement ?? ''); setPrix(String(c.prixFormule ?? 35000)); setPrise(String(c.prixPriseEnCharge ?? 1000)); setParKm(String(c.prixKm ?? 300)); setLecon(String(c.prixLecon ?? 5000)); setWaveNum(c.paiement?.wave.numero ? telFr(c.paiement.wave.numero) : ''); setWaveLien(c.paiement?.wave.lien ?? ''); setOrangeNum(c.paiement?.orange.numero ? telFr(c.paiement.orange.numero) : ''); setVisite(String(c.fraisVisite ?? 21100)); setPermis(String(c.fraisPermis ?? 12500)); setPubActive(c.banniere?.active === true); setPubTexte(c.banniere?.texte ?? ''); setPubLien(c.banniere?.lien ?? '') }).catch(() => undefined)
  }, [])
  return (
    <>
      <PageHead trail={['Réglages', 'Appli']} title="Réglages et tarifs" sub="Numéro d'aide, lien de paiement, prix de la promotion et des trajets." />
      <div style={{ maxWidth: 560, marginBottom: 16 }}><EtatAlertes /></div>
      <div className="card" style={{ display: 'grid', gap: 14, maxWidth: 560 }}>
        <label>Numéro du service d'aide<input id="telAide" inputMode="tel" value={tel} onChange={(e) => setTel(e.target.value)} placeholder="07 00 00 00 00" /></label>
        <p className="muted" style={{ margin: 0 }}>Il active les boutons Appeler et WhatsApp dans l'appli élèves. Laissez vide pour les griser.</p>
        <label>E-mail d'aide (facultatif)<input id="mailAide" type="email" value={mail} onChange={(e) => setMail(e.target.value)} /></label>
        <h2 style={{ margin: '8px 0 0', fontSize: 17 }}>Formule Code + conduite</h2>
        <label>Prix de la formule (FCFA)<input id="prixFormule" inputMode="numeric" value={prix} onChange={(e) => setPrix(e.target.value.replace(/\D/g, ''))} /></label>
        <label>Lien de paiement<input id="lienPaiement" type="url" value={lien} onChange={(e) => setLien(e.target.value.trim())} placeholder="https://…" /></label>
        <p className="muted" style={{ margin: 0 }}>L'adresse de votre page de paiement (Wave, Orange Money, MTN MoMo, banque…), commençant par https://. Elle active le bouton Payer de la page « Nos offres ». Laissez vide pour le griser.</p>
        <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
          <label style={{ flex: 1, minWidth: 180 }}>Visite médicale (FCFA)<input inputMode="numeric" value={visite} onChange={(e) => setVisite(e.target.value.replace(/\D/g, ''))} /></label>
          <label style={{ flex: 1, minWidth: 180 }}>Retrait du permis (FCFA)<input inputMode="numeric" value={permis} onChange={(e) => setPermis(e.target.value.replace(/\D/g, ''))} /></label>
        </div>
        <p className="muted" style={{ margin: 0 }}>Frais payés en dehors de l'auto-école, affichés sous la formule dans l'appli avec le total du permis.</p>
        <h2 style={{ margin: '8px 0 0', fontSize: 17 }}>Wave et Orange Money</h2>
        <div className="grid2" style={{ gap: 12 }}>
          <label>Numéro marchand Wave<input id="waveNum" inputMode="tel" value={waveNum} onChange={(e) => setWaveNum(e.target.value)} placeholder="07 00 00 00 00" /></label>
          <label>Numéro Orange Money<input id="orangeNum" inputMode="tel" value={orangeNum} onChange={(e) => setOrangeNum(e.target.value)} placeholder="07 00 00 00 00" /></label>
        </div>
        <label>Lien de paiement Wave (facultatif)<input id="waveLien" type="url" value={waveLien} onChange={(e) => setWaveLien(e.target.value.trim())} placeholder="https://pay.wave.com/…" /></label>
        <PaiementAuto />
        <p className="muted" style={{ margin: 0 }}>Paiement avec référence, toujours possible en secours : l'élève voit ces numéros quand il paie. Après son paiement, il saisit la référence de la transaction ; vous la vérifiez dans Paiements et reçus, et le reçu part tout seul. Utilisez vos comptes marchands Wave Business et Orange Money.</p>
        <h2 style={{ margin: '8px 0 0', fontSize: 17 }}>Bannière publicitaire</h2>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input id="pubActive" type="checkbox" style={{ width: 'auto', minHeight: 0 }} checked={pubActive} onChange={(e) => setPubActive(e.target.checked)} /> Afficher la bannière en haut de toutes les rubriques de l'appli</label>
        <label>Texte de la bannière (facultatif)<input id="pubTexte" maxLength={240} value={pubTexte} onChange={(e) => setPubTexte(e.target.value)} placeholder="Ex. Lavage auto -20 % | Code gratuit pour tous" /><small className="muted">Plusieurs annonces : séparez-les par une barre « | », elles défilent l'une après l'autre.</small></label>
        <label>Lien quand on touche la bannière (facultatif)<input id="pubLien" type="url" value={pubLien} onChange={(e) => setPubLien(e.target.value.trim())} placeholder="https://…" /></label>
        <p className="muted" style={{ margin: 0 }}>L'image de la bannière se choisit dans Images des rubriques, ligne « Bannière publicitaire » (format large, environ 1200 × 300). Sans image, la bannière montre seulement le texte.</p>
        <h2 style={{ margin: '8px 0 0', fontSize: 17 }}>Commande de véhicule</h2>
        <div className="grid2" style={{ gap: 12 }}>
          <label>Prise en charge (FCFA)<input id="prixPrise" inputMode="numeric" value={prise} onChange={(e) => setPrise(e.target.value.replace(/\D/g, ''))} /></label>
          <label>Prix par km (FCFA)<input id="prixKm" inputMode="numeric" value={parKm} onChange={(e) => setParKm(e.target.value.replace(/\D/g, ''))} /></label>
          <label>Prix d'une leçon d'1 h avec un moniteur (FCFA)<input id="prixLecon" inputMode="numeric" value={lecon} onChange={(e) => setLecon(e.target.value.replace(/\D/g, ''))} /></label>
        </div>
        <p className="muted" style={{ margin: 0 }}>Prix du trajet = prise en charge + prix par km × distance, arrondi à la centaine. Exemple pour 5 km : {(Math.ceil((Number(prise || 0) + 5 * Number(parKm || 0)) / 100) * 100).toLocaleString('fr-FR')} FCFA.</p>
        <Msg msg={a.msg} />
        <button className="btn accent" style={{ justifySelf: 'start' }} disabled={a.busy} onClick={() => a.run(() => api('/gestion/config', 'PUT', { telephoneAide: tel.replace(/\D/g, ''), emailAide: mail, lienPaiement: lien, prixFormule: Number(prix || 0), prixPriseEnCharge: Number(prise || 0), prixKm: Number(parKm || 0), prixLecon: Number(lecon || 0), fraisVisite: Number(visite || 0), fraisPermis: Number(permis || 0), waveNumero: waveNum.replace(/\D/g, ''), waveLien, orangeNumero: orangeNum.replace(/\D/g, ''), banniereActive: pubActive, banniereTexte: pubTexte.trim(), banniereLien: pubLien }), 'Réglages enregistrés. L\'appli les prendra à sa prochaine ouverture.')}>Enregistrer</button>
      </div>
    </>
  )
}

/** État du paiement automatique. Les clés ne se saisissent pas ici : elles restent sur le serveur (variables d'environnement). */
function PaiementAuto() {
  const [a, setA] = useState<{ wave: boolean; orange: boolean } | null>(null)
  useEffect(() => { api<{ actif: { wave: boolean; orange: boolean } }>('/gestion/paiements-en-ligne').then((r) => setA(r.actif)).catch(() => undefined) }, [])
  if (!a) return null
  return (
    <div className="card" style={{ padding: 14, display: 'grid', gap: 8 }}>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <b>Paiement automatique</b>
        <span className={`badge ${a.wave ? 'b-green' : 'b-gray'}`}>Wave : {a.wave ? 'ouvert' : 'fermé'}</span>
        <span className={`badge ${a.orange ? 'b-green' : 'b-gray'}`}>Orange Money : {a.orange ? 'ouvert' : 'fermé'}</span>
      </div>
      <p className="muted" style={{ margin: 0 }}>Par sécurité, les clés ne se saisissent pas dans cette page : elles se mettent dans les réglages de l'hébergeur du serveur (WAVE_API_KEY, WAVE_WEBHOOK_SECRET, CINETPAY_APIKEY, CINETPAY_SITE_ID, CINETPAY_SECRET_KEY, PUBLIC_URL). Le mode d'emploi du serveur explique comment.</p>
    </div>
  )
}
