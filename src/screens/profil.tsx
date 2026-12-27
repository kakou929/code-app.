// Onglet Profil : profil élève (enregistré sur le téléphone), progression, réglages, conditions.
import { useState } from 'react';
import { Text, View } from 'react-native';
import { C, F, S } from '../theme';
import { useNav } from '../nav';
import { useApp, ecoleDe, type Profil } from '../state';
import { APP, EXAMEN } from '../config';
import { QUESTIONS } from '../data/questions';
import { ALL_LESSONS } from '../data/lessons';
import { daysUntil, readiness } from '../logic/quiz.ts';
import { Button, Card, Chip, Dialog, Field, Screen, Section } from '../components/ui';
import { Icon } from '../components/Icon';
import { dateFr } from './conduite';

export function ProfilHome() {
  const nav = useNav();
  const { profil, progress, resetProgress, saveProfil, enLigne, connecte, autoEcoles, deconnexion, supprimerCompte } = useApp();
  const [reset, setReset] = useState(false);
  const [quitter, setQuitter] = useState(false);
  const [erreur, setErreur] = useState('');
  const vues = Object.keys(progress.answers).length;
  const lecons = Object.keys(progress.lessonsDone).length;
  const avant = daysUntil(profil?.dateExamen);
  const lignes = [
    { l: 'Questions vues', v: `${vues}/${QUESTIONS.length}` },
    { l: 'Leçons terminées', v: `${lecons}/${ALL_LESSONS.length}` },
    { l: 'Examens blancs', v: String(progress.exams.length) },
    { l: 'Examens blancs réussis', v: String(progress.exams.filter((e) => e.score >= EXAMEN.reussite).length) },
    { l: 'Niveau de préparation', v: `${readiness(QUESTIONS, progress)}/100` },
  ];
  return (
    <Screen title="Profil" subtitle={profil ? undefined : `Créez votre profil ${APP.nom} pour que votre auto-école suive votre préparation.`}>
      {profil ? (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: S.lg }}>
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: C.accentInk, fontSize: 22, fontWeight: '900' }}>{(profil.prenom[0] ?? '') + (profil.nom[0] ?? '')}</Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={F.h2}>{profil.prenom} {profil.nom}</Text>
            <Text style={F.small}>Permis {profil.categorie}{profil.autoEcoleId ? ` · ${ecoleDe(autoEcoles, profil.autoEcoleId)?.nom ?? ''}` : ''}</Text>
            {profil.dateExamen ? <Text style={{ color: C.accent, fontSize: 13, fontWeight: '700' }}>Examen le {dateFr(profil.dateExamen)}{avant !== null && avant >= 0 ? ` (dans ${avant} j)` : ''}</Text> : null}
          </View>
          <Button label="Modifier" variant="ghost" onPress={() => nav.push({ name: 'EditProfil' })} style={{ minHeight: 40, paddingHorizontal: S.lg }} />
        </Card>
      ) : (
        <View style={{ gap: S.sm }}>
          <Button label="S'inscrire" onPress={() => nav.push(enLigne ? { name: 'Compte', mode: 'inscription' } : { name: 'EditProfil' })} />
          {enLigne ? <Button label="Se connecter" variant="ghost" onPress={() => nav.push({ name: 'Compte', mode: 'connexion' })} /> : null}
          <Button label="Conditions et confidentialité" variant="ghost" onPress={() => nav.push({ name: 'Conditions' })} />
        </View>
      )}

      <Section title="Ma progression" />
      <Card style={{ paddingVertical: S.sm }}>
        {lignes.map((x, i) => (
          <View key={x.l} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: S.md, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
            <Text style={F.body}>{x.l}</Text>
            <Text style={[F.body, { color: C.muted, fontWeight: '700' }]}>{x.v}</Text>
          </View>
        ))}
      </Card>

      <Section title="Numéros d'urgence" />
      <Card style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
        {[{ n: '180', l: 'Pompiers' }, { n: '185', l: 'SAMU' }, { n: '110', l: 'Police' }].map((x) => (
          <View key={x.n} style={{ alignItems: 'center' }}>
            <Text style={{ color: C.accent, fontSize: 24, fontWeight: '900' }}>{x.n}</Text>
            <Text style={F.small}>{x.l}</Text>
          </View>
        ))}
      </Card>

      {profil ? (
        <>
          <Section title="Réglages" />
          <View style={{ gap: S.sm }}>
            <Button label="Conditions et confidentialité" variant="ghost" onPress={() => nav.push({ name: 'Conditions' })} />
            <Button label="Remettre ma progression à zéro" variant="ghost" onPress={() => setReset(true)} />
            {connecte ? <Button label="Se déconnecter" variant="ghost" onPress={deconnexion} /> : null}
            <Button label={connecte ? 'Supprimer mon compte' : 'Supprimer mon profil'} variant="danger" onPress={() => setQuitter(true)} />
            {erreur ? <Text style={{ color: C.ko, textAlign: 'center' }}>{erreur}</Text> : null}
          </View>
        </>
      ) : null}
      <Text style={[F.small, { textAlign: 'center', marginTop: S.xl }]}>{APP.nom} version {APP.version}</Text>

      <Dialog visible={reset} title="Tout remettre à zéro ?" text="Vos réponses, erreurs, examens blancs et leçons terminées seront effacés de ce téléphone." confirm="Effacer" danger
        onClose={() => setReset(false)} onConfirm={() => { resetProgress(); setReset(false); }} />
      <Dialog visible={quitter} title={connecte ? 'Supprimer votre compte ?' : 'Supprimer votre profil ?'}
        text={connecte ? 'Votre compte, vos demandes et votre progression enregistrés sur le serveur seront effacés définitivement.' : 'Votre nom et votre numéro seront effacés de ce téléphone. Votre progression est conservée.'}
        confirm="Supprimer" danger onClose={() => setQuitter(false)}
        onConfirm={() => { setQuitter(false); (connecte ? supprimerCompte() : saveProfil(null)).catch((e) => setErreur((e as Error).message)); }} />
    </Screen>
  );
}

export function EditProfil() {
  const nav = useNav();
  const { profil, saveProfil, autoEcoles, connecte } = useApp();
  const [envoi, setEnvoi] = useState(false);
  const [p, setP] = useState<Profil>(profil ?? { prenom: '', nom: '', telephone: '', categorie: 'B', creeLe: Date.now() });
  const [erreur, setErreur] = useState('');
  const set = (k: keyof Profil) => (v: string) => setP((x) => ({ ...x, [k]: v }));

  const enregistrer = async () => {
    if (!p.prenom.trim() || !p.nom.trim()) return setErreur('Indiquez votre prénom et votre nom.');
    const tel = p.telephone.replace(/\D/g, '');
    if (tel && tel.length !== 10) return setErreur('Le numéro doit avoir 10 chiffres, par exemple 07 00 00 00 00.');
    if (p.dateExamen && !/^\d{4}-\d{2}-\d{2}$/.test(p.dateExamen)) return setErreur('Date d\'examen au format AAAA-MM-JJ, par exemple 2027-03-15.');
    setEnvoi(true);
    try {
      await saveProfil({ ...p, prenom: p.prenom.trim(), nom: p.nom.trim(), telephone: tel, dateExamen: p.dateExamen || undefined });
      nav.back();
    } catch (e) { setErreur((e as Error).message); } finally { setEnvoi(false); }
  };

  return (
    <Screen title={profil ? 'Modifier mon profil' : 'Créer mon profil'} back noTabBar>
      <Field label="Prénom" value={p.prenom} onChangeText={set('prenom')} autoComplete="given-name" />
      <Field label="Nom" value={p.nom} onChangeText={set('nom')} autoComplete="family-name" />
      {connecte ? <Field label="Téléphone" value={p.telephone} editable={false} hint="Votre numéro sert d'identifiant de connexion." />
        : <Field label="Téléphone" value={p.telephone} onChangeText={set('telephone')} keyboardType="phone-pad" placeholder="07 00 00 00 00" hint="Ajouté à vos demandes, pour que l'auto-école vous rappelle." />}
      <Text style={{ color: C.muted, fontSize: 13, fontWeight: '700', marginBottom: 6 }}>Permis préparé</Text>
      <View style={{ flexDirection: 'row', gap: S.sm, marginBottom: S.lg }}>
        {(['B', 'A', 'C'] as const).map((c) => <Chip key={c} label={`Permis ${c}`} active={p.categorie === c} onPress={() => setP((x) => ({ ...x, categorie: c }))} />)}
      </View>
      <Text style={{ color: C.muted, fontSize: 13, fontWeight: '700', marginBottom: 6 }}>Mon auto-école</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.sm, marginBottom: S.lg }}>
        <Chip label="Pas encore" active={!p.autoEcoleId} onPress={() => setP((x) => ({ ...x, autoEcoleId: undefined }))} />
        {autoEcoles.map((a) => <Chip key={a.id} label={a.nom} active={p.autoEcoleId === a.id} onPress={() => setP((x) => ({ ...x, autoEcoleId: a.id }))} />)}
      </View>
      <Field label="Date de l'examen du code (facultatif)" value={p.dateExamen ?? ''} onChangeText={set('dateExamen')} placeholder="AAAA-MM-JJ" />
      {erreur ? <View style={{ flexDirection: 'row', gap: S.sm, marginBottom: S.lg }}><Icon name="danger" size={18} color={C.ko} /><Text style={{ color: C.ko, flex: 1 }}>{erreur}</Text></View> : null}
      <Button label={envoi ? 'Enregistrement…' : 'Enregistrer'} variant="accent" disabled={envoi} onPress={enregistrer} />
      <Text style={[F.small, { textAlign: 'center', marginTop: S.md }]}>{connecte ? 'Votre auto-école voit votre nom, votre numéro et votre progression.' : 'Ces informations restent sur votre téléphone.'}</Text>
    </Screen>
  );
}

export function Conditions() {
  const { enLigne } = useApp();
  return (
    <Screen title="Conditions et confidentialité" back>
      {[
        enLigne
          ? ['Vos données', `Avec un compte, ${APP.nom} enregistre sur son serveur votre nom, votre numéro, votre mot de passe (protégé, jamais lisible), vos demandes et votre progression. Ils servent à faire marcher l'appli et ne sont pas vendus.`]
          : ['Vos données', `${APP.nom} enregistre votre profil, vos réponses et vos heures de conduite uniquement sur votre téléphone. Rien n'est envoyé à un serveur.`],
        enLigne
          ? ['Auto-écoles', 'L\'auto-école que vous choisissez, ou à qui vous envoyez une demande, voit votre nom, votre numéro, vos demandes et le résumé de votre préparation.']
          : ['Demandes aux auto-écoles', 'Quand vous envoyez une demande par WhatsApp ou par téléphone, c\'est vous qui la transmettez à l\'auto-école, avec les informations que vous choisissez.'],
        ['Contenu pédagogique', `Les questions et les cours aident à réviser. Ils ne remplacent pas la formation d'une auto-école agréée. Le format de l'examen (${EXAMEN.questions} questions, ${EXAMEN.reussite} bonnes réponses) est donné à titre indicatif.`],
        ['Paiements', 'Aucun paiement ne se fait dans l\'appli. Les prix et inscriptions se règlent directement avec l\'auto-école.'],
        ['Effacer vos données', enLigne ? 'Dans Profil, « Supprimer mon compte » efface définitivement votre compte, vos demandes et votre progression du serveur.' : 'Dans Profil, vous pouvez remettre votre progression à zéro ou supprimer votre profil à tout moment.'],
      ].map(([t, x]) => (
        <View key={t} style={{ marginBottom: S.xl }}>
          <Text style={[F.h3, { marginBottom: 6 }]}>{t}</Text>
          <Text style={[F.body, { color: C.muted }]}>{x}</Text>
        </View>
      ))}
    </Screen>
  );
}

/** Inscription ou connexion à un compte en ligne. */
export function Compte({ mode }: { mode: 'inscription' | 'connexion' }) {
  const nav = useNav();
  const { inscription, connexion } = useApp();
  const [f, setF] = useState({ prenom: '', nom: '', telephone: '', motDePasse: '', categorie: 'B' as Profil['categorie'] });
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const insc = mode === 'inscription';
  const valider = async () => {
    setErreur('');
    const tel = f.telephone.replace(/\D/g, '');
    if (insc && (!f.prenom.trim() || !f.nom.trim())) return setErreur('Indiquez votre prénom et votre nom.');
    if (tel.length !== 10) return setErreur('Le numéro doit avoir 10 chiffres, par exemple 07 00 00 00 00.');
    if (f.motDePasse.length < 8) return setErreur('Le mot de passe doit avoir 8 caractères au moins.');
    setEnvoi(true);
    try {
      if (insc) await inscription({ prenom: f.prenom.trim(), nom: f.nom.trim(), telephone: tel, motDePasse: f.motDePasse, categorie: f.categorie });
      else await connexion(tel, f.motDePasse);
      nav.popToRoot();
    } catch (e) { setErreur((e as Error).message); } finally { setEnvoi(false); }
  };
  return (
    <Screen title={insc ? 'Créer mon compte' : 'Se connecter'} back noTabBar>
      {insc ? <>
        <Field label="Prénom" value={f.prenom} onChangeText={(v) => setF({ ...f, prenom: v })} autoComplete="given-name" />
        <Field label="Nom" value={f.nom} onChangeText={(v) => setF({ ...f, nom: v })} autoComplete="family-name" />
      </> : null}
      <Field label="Téléphone" value={f.telephone} onChangeText={(v) => setF({ ...f, telephone: v })} keyboardType="phone-pad" placeholder="07 00 00 00 00" autoComplete="tel" />
      <Field label="Mot de passe" value={f.motDePasse} onChangeText={(v) => setF({ ...f, motDePasse: v })} secureTextEntry autoComplete={insc ? 'new-password' : 'current-password'} hint={insc ? '8 caractères au moins.' : undefined} />
      {insc ? <>
        <Text style={{ color: C.muted, fontSize: 13, fontWeight: '700', marginBottom: 6 }}>Permis préparé</Text>
        <View style={{ flexDirection: 'row', gap: S.sm, marginBottom: S.lg }}>
          {(['B', 'A', 'C'] as const).map((c) => <Chip key={c} label={`Permis ${c}`} active={f.categorie === c} onPress={() => setF({ ...f, categorie: c })} />)}
        </View>
      </> : null}
      {erreur ? <View style={{ flexDirection: 'row', gap: S.sm, marginBottom: S.lg }}><Icon name="danger" size={18} color={C.ko} /><Text style={{ color: C.ko, flex: 1 }}>{erreur}</Text></View> : null}
      <Button label={envoi ? 'Patientez…' : insc ? 'Créer mon compte' : 'Se connecter'} variant="accent" disabled={envoi} onPress={valider} />
      <Button label={insc ? "J'ai déjà un compte" : 'Créer un compte'} variant="ghost" onPress={() => nav.replace({ name: 'Compte', mode: insc ? 'connexion' : 'inscription' })} style={{ marginTop: S.sm }} />
      {insc ? <Text style={[F.small, { textAlign: 'center', marginTop: S.md }]}>En créant un compte, vous acceptez les conditions d'utilisation de {APP.nom}.</Text> : null}
    </Screen>
  );
}
