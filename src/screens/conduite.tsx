// Onglet Conduite : offres des auto-écoles, demandes d'inscription et de leçon, livret, heures de conduite.
import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { C, F, R, S, fcfa } from '../theme';
import { useNav } from '../nav';
import { useApp, ecoleDe, type StatutDemande } from '../state';
import { APP } from '../config';
import { DEMO } from '../api';
import type { AutoEcole } from '../data/partners';
import { ETAPES, NIVEAUX, ALL_COMPETENCES, type NiveauCompetence } from '../data/competences';
import { Badge, Button, Card, Chip, Dialog, Empty, Field, Hero, ProgressBar, Row, Screen, Section } from '../components/ui';
import { Icon } from '../components/Icon';

const JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const dateFr = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  if (!y) return s;
  return new Date(y, m - 1, d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
};

function ouvrir(url: string) {
  Linking.openURL(url).catch(() => undefined);
}

/** Boutons Appeler et WhatsApp. Grisés tant que le numéro n'est pas renseigné. */
export function Contact({ tel, message }: { tel: string; message?: string }) {
  const ok = /^\d{8,15}$/.test(tel);
  return (
    <View style={{ gap: S.sm }}>
      <View style={{ flexDirection: 'row', gap: S.sm }}>
        <Button label="Appeler" icon="phone" variant="primary" disabled={!ok} onPress={() => ouvrir(`tel:+${tel}`)} style={{ flex: 1 }} />
        <Button label="WhatsApp" icon="whatsapp" variant="ghost" disabled={!ok} onPress={() => ouvrir(`https://wa.me/${tel}${message ? `?text=${encodeURIComponent(message)}` : ''}`)} style={{ flex: 1 }} />
      </View>
      <Text style={[F.small, { textAlign: 'center' }]}>{ok ? `+${tel}` : 'Numéro à renseigner avant la publication'}</Text>
    </View>
  );
}

export function ConduiteHome() {
  const nav = useNav();
  const { conduite, telephoneAide } = useApp();
  const ouvertes = conduite.demandes.filter((d) => !d.statut || d.statut === 'nouvelle' || d.statut === 'confirmee').length;
  const heures = conduite.seances.reduce((s, x) => s + x.minutes, 0) / 60;
  const acquis = ALL_COMPETENCES.filter((c) => conduite.competences[c.id] === 2).length;
  return (
    <Screen title="Conduite">
      <Hero title="Permis de conduire" text="Vos heures de conduite avec les auto-écoles partenaires de Code." illus="ilCarFront">
        <View style={{ flexDirection: 'row', gap: S.xl, marginTop: S.xl }}>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={F.small}>Heures de conduite</Text>
            <Text style={[F.h2]}>{heures.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} h <Text style={F.small}>/ {conduite.objectifHeures} h</Text></Text>
            <ProgressBar value={heures / conduite.objectifHeures} />
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={F.small}>Compétences acquises</Text>
            <Text style={F.h2}>{acquis} <Text style={F.small}>/ {ALL_COMPETENCES.length}</Text></Text>
            <ProgressBar value={acquis / ALL_COMPETENCES.length} color={C.ok} />
          </View>
        </View>
      </Hero>

      <Card onPress={() => nav.push({ name: 'Vehicule' })} label="Commander un véhicule" style={{ marginTop: S.lg, flexDirection: 'row', alignItems: 'center', gap: S.md, backgroundColor: C.primary, borderColor: C.primary }}>
        <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}><Icon name="ilCarFront" size={36} /></View>
        <View style={{ flex: 1 }}>
          <Text style={[F.h3, { color: '#FFFFFF' }]}>Commander un véhicule</Text>
          <Text style={[F.small, { color: '#DCE6FF' }]}>Une voiture école avec moniteur, à l'heure et au lieu de votre choix.</Text>
        </View>
        <Icon name="chevronRight" size={20} color="#FFFFFF" />
      </Card>

      <Section title="Offres du moment" />
      <Row illus="ilMegaphone" title="Offres des auto-écoles" subtitle="Les promotions permis de conduire près de chez vous." onPress={() => nav.push({ name: 'Offres' })} />
      {conduite.demandes.length ? <Row icon="calendar" title="Mes demandes" subtitle={`${ouvertes} demande${ouvertes > 1 ? 's' : ''} en cours`} onPress={() => nav.push({ name: 'Demandes' })} /> : null}

      <Section title="Mon apprentissage" />
      <Row illus="ilMemo" title="Livret d'apprentissage" subtitle="Les compétences à acquérir, étape par étape" onPress={() => nav.push({ name: 'Livret' })} />
      <Row illus="ilCalendar" title="Mes heures de conduite" subtitle="Notez chaque leçon et suivez votre total" onPress={() => nav.push({ name: 'Heures' })} />

      <Section title="Besoin d'aide ?" />
      <Card style={{ gap: S.lg }}>
        <View style={{ flexDirection: 'row', gap: S.md, alignItems: 'center' }}>
          <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: '#EEF1FF', alignItems: 'center', justifyContent: 'center' }}><Icon name="ilHeadset" size={34} /></View>
          <View style={{ flex: 1 }}>
            <Text style={F.h3}>Une question ?</Text>
            <Text style={F.small}>Un conseiller {APP.nom} vous répond par téléphone ou sur WhatsApp.</Text>
          </View>
        </View>
        <Contact tel={telephoneAide} message={`Bonjour, j'ai une question sur l'appli ${APP.nom}.`} />
      </Card>
    </Screen>
  );
}

export function Offres() {
  const nav = useNav();
  const { autoEcoles, enLigne } = useApp();
  const [commune, setCommune] = useState<string | null>(null);
  const communes = [...new Set(autoEcoles.map((a) => a.commune))];
  const list = autoEcoles.filter((a) => !commune || a.commune === commune);
  return (
    <Screen title="Offres des auto-écoles" back>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm, paddingBottom: S.lg }}>
        <Chip label="Toutes" active={!commune} onPress={() => setCommune(null)} />
        {communes.map((c) => <Chip key={c} label={c} active={commune === c} onPress={() => setCommune(c)} />)}
      </ScrollView>
      {list.length === 0 ? <Empty illus="ilCar" title="Aucune offre pour le moment" text="Les auto-écoles partenaires et leurs promotions apparaîtront ici." /> : null}
      {list.map((a) => <EcoleCard key={a.id} a={a} onPress={() => nav.push({ name: 'AutoEcole', id: a.id })} />)}
      {!enLigne || DEMO ? <Text style={[F.small, { textAlign: 'center', marginTop: S.md }]}>Auto-écoles et prix donnés en exemple.</Text> : null}
    </Screen>
  );
}

function EcoleCard({ a, onPress }: { a: AutoEcole; onPress: () => void }) {
  const permis = a.offres.filter((o) => o.heures >= 8);
  const best = [...(permis.length ? permis : a.offres)].sort((x, y) => x.prix - y.prix)[0];
  const promo = a.offres.some((o) => o.prixAvant);
  return (
    <Card onPress={onPress} label={a.nom} style={{ marginBottom: S.md, gap: S.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.md }}>
        <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: C.card2, alignItems: 'center', justifyContent: 'center' }}><Icon name="ilCar" size={32} /></View>
        <View style={{ flex: 1 }}>
          <Text style={F.h3}>{a.nom}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4, marginTop: 2 }}>
            <Icon name="pin" size={14} color={C.muted} /><Text style={F.small}>{a.commune}</Text>
            <Text style={F.small}> · </Text>
            <Icon name="star" size={14} color={C.accent} /><Text style={F.small}>{a.note.toLocaleString('fr-FR')} ({a.avis} avis)</Text>
          </View>
        </View>
        {promo ? <Badge label="Promo" /> : null}
      </View>
      <Text style={F.body}>{permis.length ? 'Permis à partir de ' : 'À partir de '}<Text style={{ color: C.accent, fontWeight: '900' }}>{fcfa(best.prix)}</Text></Text>
      <View style={{ flexDirection: 'row', gap: 6 }}>{a.categories.map((c) => <Badge key={c} label={`Permis ${c}`} tone="muted" />)}</View>
    </Card>
  );
}

export function AutoEcoleScreen({ id }: { id: string }) {
  const nav = useNav();
  const { autoEcoles } = useApp();
  const a = ecoleDe(autoEcoles, id);
  if (!a) return <Screen title="Auto-école" back><Text style={F.body}>Auto-école introuvable.</Text></Screen>;
  return (
    <Screen title={a.nom} back>
      <Card style={{ gap: S.sm }}>
        <View style={{ flexDirection: 'row', gap: S.sm, alignItems: 'center' }}><Icon name="pin" size={18} color={C.primary} /><Text style={[F.body, { flex: 1 }]}>{a.adresse}, {a.commune}</Text></View>
        <View style={{ flexDirection: 'row', gap: S.sm, alignItems: 'center' }}><Icon name="star" size={18} color={C.accent} /><Text style={F.body}>{a.note.toLocaleString('fr-FR')} sur 5, {a.avis} avis</Text></View>
      </Card>
      <Section title="Offres" />
      {a.offres.map((o) => (
        <Card key={o.id} style={{ marginBottom: S.md, gap: S.sm }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: S.sm }}>
            <Text style={[F.h3, { flex: 1 }]}>{o.titre}</Text>
            {o.prixAvant ? <Badge label={`-${Math.round((1 - o.prix / o.prixAvant) * 100)} %`} /> : null}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: S.sm }}>
            <Text style={{ color: C.accent, fontSize: 24, fontWeight: '900' }}>{fcfa(o.prix)}</Text>
            {o.prixAvant ? <Text style={{ color: C.faint, textDecorationLine: 'line-through' }}>{fcfa(o.prixAvant)}</Text> : null}
          </View>
          {o.details.map((d) => <View key={d} style={{ flexDirection: 'row', gap: S.sm }}><Icon name="check" size={16} color={C.ok} /><Text style={[F.small, { color: C.text, flex: 1 }]}>{d}</Text></View>)}
          {o.finLe ? <Text style={F.small}>Offre valable jusqu'au {dateFr(o.finLe)}</Text> : null}
          <Button label={o.heures >= 8 ? "Je m'inscris" : 'Choisir ce pack'} variant="accent" onPress={() => nav.push({ name: 'Reserver', autoEcoleId: a.id, offreId: o.id, type: 'inscription' })} style={{ marginTop: S.sm }} />
        </Card>
      ))}
      <Button label="Réserver une leçon de conduite" icon="calendar" variant="ghost" onPress={() => nav.push({ name: 'Reserver', autoEcoleId: a.id, type: 'lecon' })} />
      <Button label="Commander un véhicule" icon="ilCarFront" variant="ghost" onPress={() => nav.push({ name: 'Vehicule', autoEcoleId: a.id })} style={{ marginTop: S.sm }} />
      <Section title="Contacter l'auto-école" />
      <Contact tel={a.telephone} message={`Bonjour, je vous contacte depuis l'appli ${APP.nom}.`} />
    </Screen>
  );
}

export function Reserver({ autoEcoleId, offreId, type }: { autoEcoleId: string; offreId?: string; type: 'inscription' | 'lecon' }) {
  const nav = useNav();
  const { profil, addDemande, autoEcoles, enLigne, connecte } = useApp();
  const a = ecoleDe(autoEcoles, autoEcoleId);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState('');
  const offre = a?.offres.find((o) => o.id === offreId);
  const jours = Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i + 1); return d; }).filter((d) => d.getDay() !== 0);
  const [jour, setJour] = useState(iso(jours[0]));
  const [creneau, setCreneau] = useState(a?.creneaux[0] ?? '');
  const [note, setNote] = useState('');
  const [envoye, setEnvoye] = useState<string | null>(null);
  if (!a) return <Screen title="Réserver" back noTabBar><Text style={F.body}>Auto-école introuvable.</Text></Screen>;

  const message = [
    `Bonjour ${a.nom},`,
    type === 'inscription' ? `je souhaite m'inscrire${offre ? ` à l'offre « ${offre.titre} » (${fcfa(offre.prix)})` : ''}.` : 'je souhaite réserver une leçon de conduite.',
    `Date souhaitée : ${dateFr(jour)} à ${creneau}.`,
    profil ? `Nom : ${profil.prenom} ${profil.nom}. Téléphone : ${profil.telephone}.` : '',
    note ? `Message : ${note}` : '',
    `(Envoyé depuis l'appli ${APP.nom})`,
  ].filter(Boolean).join('\n');

  if (envoye) {
    return (
      <Screen title={enLigne ? 'Demande envoyée' : 'Demande enregistrée'} back noTabBar>
        <Empty illus="ilParty" title={enLigne ? 'Demande envoyée' : 'Votre demande est prête'} text={enLigne ? `${a.nom} a reçu votre demande. Sa réponse s'affichera dans « Mes demandes ». Vous pouvez aussi la contacter directement.` : `Elle est enregistrée dans « Mes demandes ». Envoyez-la à ${a.nom} par WhatsApp pour qu'elle vous confirme le rendez-vous.`}>
          <View style={{ alignSelf: 'stretch', marginTop: S.lg }}><Contact tel={a.telephone} message={message} /></View>
        </Empty>
        <View style={{ gap: S.sm, marginTop: S.xl }}>
          <Button label="Voir mes demandes" onPress={() => nav.replace({ name: 'Demandes' })} />
          <Button label="Retour" variant="ghost" onPress={nav.back} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen title={type === 'inscription' ? 'Inscription' : 'Réserver une leçon'} back noTabBar>
      <Card style={{ gap: 4, marginBottom: S.lg }}>
        <Text style={F.h3}>{a.nom}</Text>
        <Text style={F.small}>{offre ? `${offre.titre} · ${fcfa(offre.prix)}` : 'Leçon de conduite d\'une heure'}</Text>
      </Card>
      <Text style={[F.h3, { marginBottom: S.md }]}>{type === 'inscription' ? 'Premier rendez-vous souhaité' : 'Jour'}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm, paddingBottom: S.lg }}>
        {jours.map((d) => {
          const k = iso(d);
          const on = k === jour;
          return (
            <Pressable key={k} onPress={() => setJour(k)} accessibilityRole="button" accessibilityState={{ selected: on }}
              style={{ width: 62, paddingVertical: S.md, borderRadius: R.md, alignItems: 'center', backgroundColor: on ? C.primary : C.card, borderWidth: 1, borderColor: on ? C.primary : C.line }}>
              <Text style={{ color: on ? C.primaryInk : C.muted, fontSize: 12, fontWeight: '700' }}>{JOURS[d.getDay()]}</Text>
              <Text style={{ color: on ? C.primaryInk : C.text, fontSize: 20, fontWeight: '900' }}>{d.getDate()}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <Text style={[F.h3, { marginBottom: S.md }]}>Heure</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.sm, marginBottom: S.xl }}>
        {a.creneaux.map((c) => <Chip key={c} label={c} active={c === creneau} onPress={() => setCreneau(c)} />)}
      </View>
      <Field label="Message (facultatif)" value={note} onChangeText={setNote} placeholder="Ex. je suis disponible le matin" multiline />
      {!enLigne && !profil ? <Text style={[F.small, { marginBottom: S.lg, color: C.warn }]}>Astuce : créez votre profil dans l'onglet Profil pour que votre nom et votre numéro soient ajoutés à la demande.</Text> : null}
      {enLigne && !connecte ? (
        <Card style={{ gap: S.md }}>
          <Text style={F.body}>Créez votre compte {APP.nom} pour envoyer votre demande et suivre la réponse de l'auto-école.</Text>
          <Button label="Créer mon compte" variant="accent" onPress={() => nav.goTab('profil', { name: 'Compte', mode: 'inscription' })} />
          <Button label="J'ai déjà un compte" variant="ghost" onPress={() => nav.goTab('profil', { name: 'Compte', mode: 'connexion' })} />
        </Card>
      ) : (
        <Button label={enLigne ? (envoi ? 'Envoi…' : 'Envoyer ma demande') : 'Enregistrer ma demande'} variant="accent" icon="check" disabled={envoi} onPress={async () => {
          setEnvoi(true); setErreur('');
          try {
            await addDemande({ type, autoEcoleId: a.id, offreId, date: jour, creneau, message: note });
            setEnvoye(message);
          } catch (e) { setErreur((e as Error).message); } finally { setEnvoi(false); }
        }} />
      )}
      {erreur ? <Text style={{ color: C.ko, marginTop: S.md, textAlign: 'center' }}>{erreur}</Text> : null}
      <Text style={[F.small, { textAlign: 'center', marginTop: S.md }]}>L'auto-école confirme le rendez-vous et le paiement directement avec vous. Rien n'est payé dans l'appli.</Text>
    </Screen>
  );
}

/** Commander un véhicule : une voiture école avec moniteur, pour une durée et un lieu de prise en charge choisis. */
export function Vehicule({ autoEcoleId }: { autoEcoleId?: string }) {
  const nav = useNav();
  const { profil, addDemande, autoEcoles, enLigne, connecte } = useApp();
  const ecoles = autoEcoles.filter((a) => a.categories.includes('B'));
  const defaut = autoEcoleId ?? profil?.autoEcoleId ?? ecoles[0]?.id ?? '';
  const [ecoleId, setEcoleId] = useState(defaut);
  const a = ecoleDe(autoEcoles, ecoleId);
  const jours = Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i + 1); return d; }).filter((d) => d.getDay() !== 0);
  const [jour, setJour] = useState(iso(jours[0]));
  const [creneau, setCreneau] = useState('');
  const [boite, setBoite] = useState<'manuelle' | 'automatique'>('manuelle');
  const [duree, setDuree] = useState(1);
  const [chezMoi, setChezMoi] = useState(false);
  const [lieu, setLieu] = useState('');
  const [note, setNote] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState('');
  const [envoye, setEnvoye] = useState<string | null>(null);
  const heure = creneau || a?.creneaux[0] || '';
  if (!a) return <Screen title="Commander un véhicule" back noTabBar><Empty illus="ilCar" title="Aucune auto-école disponible" text="Les auto-écoles partenaires apparaîtront ici." /></Screen>;

  const ou = chezMoi ? lieu.trim() : '';
  const message = [
    `Bonjour ${a.nom},`,
    `je souhaite commander un véhicule avec moniteur pour ma conduite (${boite === 'automatique' ? 'boîte automatique' : 'boîte manuelle'}, ${duree} h).`,
    `Date souhaitée : ${dateFr(jour)} à ${heure}.`,
    ou ? `Prise en charge : ${ou}.` : "Départ de l'auto-école.",
    profil ? `Nom : ${profil.prenom} ${profil.nom}. Téléphone : ${profil.telephone}.` : '',
    note ? `Message : ${note}` : '',
    `(Envoyé depuis l'appli ${APP.nom})`,
  ].filter(Boolean).join('\n');

  if (envoye) {
    return (
      <Screen title={enLigne ? 'Commande envoyée' : 'Commande enregistrée'} back noTabBar>
        <Empty illus="ilCarFront" title={enLigne ? 'Commande envoyée' : 'Votre commande est prête'} text={enLigne ? `${a.nom} a reçu votre commande. Sa réponse s'affichera dans « Mes demandes ».` : `Elle est enregistrée dans « Mes demandes ». Envoyez-la à ${a.nom} par WhatsApp pour qu'elle confirme le véhicule.`}>
          <View style={{ alignSelf: 'stretch', marginTop: S.lg }}><Contact tel={a.telephone} message={envoye} /></View>
        </Empty>
        <View style={{ gap: S.sm, marginTop: S.xl }}>
          <Button label="Voir mes demandes" onPress={() => nav.replace({ name: 'Demandes' })} />
          <Button label="Retour" variant="ghost" onPress={nav.back} />
        </View>
      </Screen>
    );
  }

  const choix = (on: boolean) => ({ flex: 1, padding: S.md, borderRadius: R.md, borderWidth: 1.5, borderColor: on ? C.primary : C.line, backgroundColor: on ? C.primarySoft : C.card, gap: 2 } as const);
  return (
    <Screen title="Commander un véhicule" back noTabBar>
      <Text style={[F.small, { marginBottom: S.lg }]}>Une voiture école à double commande, avec un moniteur de l'auto-école, pour vous entraîner à conduire.</Text>

      <Text style={[F.h3, { marginBottom: S.md }]}>Auto-école</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm, paddingBottom: S.lg }}>
        {ecoles.map((x) => <Chip key={x.id} label={`${x.nom} · ${x.commune}`} active={x.id === ecoleId} onPress={() => { setEcoleId(x.id); setCreneau(''); }} />)}
      </ScrollView>

      <Text style={[F.h3, { marginBottom: S.md }]}>Type de boîte</Text>
      <View style={{ flexDirection: 'row', gap: S.sm, marginBottom: S.xl }}>
        {(['manuelle', 'automatique'] as const).map((b) => (
          <Pressable key={b} onPress={() => setBoite(b)} accessibilityRole="radio" accessibilityState={{ checked: boite === b }} style={choix(boite === b)}>
            <Text style={[F.h3, boite === b && { color: C.primary }]}>{b === 'manuelle' ? 'Manuelle' : 'Automatique'}</Text>
            <Text style={F.small}>{b === 'manuelle' ? 'Le permis le plus courant' : 'Plus simple, permis limité à cette boîte'}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={[F.h3, { marginBottom: S.md }]}>Jour</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm, paddingBottom: S.lg }}>
        {jours.map((d) => {
          const k = iso(d);
          const on = k === jour;
          return (
            <Pressable key={k} onPress={() => setJour(k)} accessibilityRole="button" accessibilityState={{ selected: on }}
              style={{ width: 62, paddingVertical: S.md, borderRadius: R.md, alignItems: 'center', backgroundColor: on ? C.primary : C.card, borderWidth: 1, borderColor: on ? C.primary : C.line }}>
              <Text style={{ color: on ? C.primaryInk : C.muted, fontSize: 12, fontWeight: '700' }}>{JOURS[d.getDay()]}</Text>
              <Text style={{ color: on ? C.primaryInk : C.text, fontSize: 20, fontWeight: '900' }}>{d.getDate()}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Text style={[F.h3, { marginBottom: S.md }]}>Heure de départ</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.sm, marginBottom: S.xl }}>
        {a.creneaux.map((c) => <Chip key={c} label={c} active={c === heure} onPress={() => setCreneau(c)} />)}
      </View>

      <Text style={[F.h3, { marginBottom: S.md }]}>Durée</Text>
      <View style={{ flexDirection: 'row', gap: S.sm, marginBottom: S.xl }}>
        {[1, 2, 3].map((h) => <Chip key={h} label={`${h} h`} active={duree === h} onPress={() => setDuree(h)} />)}
      </View>

      <Text style={[F.h3, { marginBottom: S.md }]}>Lieu de départ</Text>
      <View style={{ flexDirection: 'row', gap: S.sm, marginBottom: S.lg }}>
        <Pressable onPress={() => setChezMoi(false)} accessibilityRole="radio" accessibilityState={{ checked: !chezMoi }} style={choix(!chezMoi)}>
          <Text style={[F.h3, !chezMoi && { color: C.primary }]}>À l'auto-école</Text>
          <Text style={F.small} numberOfLines={2}>{a.adresse}, {a.commune}</Text>
        </Pressable>
        <Pressable onPress={() => setChezMoi(true)} accessibilityRole="radio" accessibilityState={{ checked: chezMoi }} style={choix(chezMoi)}>
          <Text style={[F.h3, chezMoi && { color: C.primary }]}>Venir me chercher</Text>
          <Text style={F.small}>Selon la zone desservie par l'auto-école</Text>
        </Pressable>
      </View>
      {chezMoi ? <Field label="Adresse de prise en charge" value={lieu} onChangeText={setLieu} placeholder="Ex. Cocody Angré, devant la pharmacie" maxLength={200} /> : null}
      <Field label="Message (facultatif)" value={note} onChangeText={setNote} placeholder="Ex. je veux m'entraîner aux créneaux" multiline maxLength={500} />

      {enLigne && !connecte ? (
        <Card style={{ gap: S.md }}>
          <Text style={F.body}>Créez votre compte {APP.nom} pour commander un véhicule et suivre la réponse de l'auto-école.</Text>
          <Button label="Créer mon compte" variant="accent" onPress={() => nav.goTab('profil', { name: 'Compte', mode: 'inscription' })} />
          <Button label="J'ai déjà un compte" variant="ghost" onPress={() => nav.goTab('profil', { name: 'Compte', mode: 'connexion' })} />
        </Card>
      ) : (
        <Button label={enLigne ? (envoi ? 'Envoi…' : 'Commander le véhicule') : 'Enregistrer ma commande'} variant="accent" icon="check" disabled={envoi || !heure || (chezMoi && lieu.trim().length < 4)} onPress={async () => {
          setEnvoi(true); setErreur('');
          try {
            await addDemande({ type: 'vehicule', autoEcoleId: a.id, date: jour, creneau: heure, message: note, boite, duree, lieu: ou });
            setEnvoye(message);
          } catch (e) { setErreur((e as Error).message); } finally { setEnvoi(false); }
        }} />
      )}
      {chezMoi && lieu.trim().length < 4 ? <Text style={[F.small, { textAlign: 'center', marginTop: S.sm }]}>Indiquez l'adresse où le moniteur doit venir vous chercher.</Text> : null}
      {erreur ? <Text style={{ color: C.ko, marginTop: S.md, textAlign: 'center' }}>{erreur}</Text> : null}
      <Text style={[F.small, { textAlign: 'center', marginTop: S.md }]}>L'auto-école confirme le véhicule, le prix et le paiement directement avec vous. Rien n'est payé dans l'appli.</Text>
    </Screen>
  );
}

export function Demandes() {
  const { conduite, removeDemande, rafraichirDemandes, autoEcoles, enLigne } = useApp();
  const [del, setDel] = useState<string | null>(null);
  const [erreur, setErreur] = useState('');
  useEffect(() => { rafraichirDemandes().catch((e) => setErreur((e as Error).message)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const STATUTS: Record<StatutDemande, { l: string; t: 'muted' | 'ok' | 'ko' | 'accent' }> = {
    nouvelle: { l: 'En attente', t: 'accent' }, confirmee: { l: 'Confirmée', t: 'ok' }, refusee: { l: 'Refusée', t: 'ko' }, annulee: { l: 'Annulée', t: 'muted' },
  };
  return (
    <Screen title="Mes demandes" back right={enLigne ? <Pressable onPress={() => { setErreur(''); rafraichirDemandes().catch((e) => setErreur((e as Error).message)); }} accessibilityLabel="Actualiser" hitSlop={10}><Icon name="refresh" size={20} color={C.primary} /></Pressable> : undefined}>
      {erreur ? <Text style={{ color: C.ko, marginBottom: S.md }}>{erreur}</Text> : null}
      {conduite.demandes.length === 0 ? <Empty illus="ilCalendar" title="Aucune demande" text="Vos demandes d'inscription, de leçon et de véhicule apparaîtront ici." /> : null}
      {conduite.demandes.map((d) => {
        const a = ecoleDe(autoEcoles, d.autoEcoleId);
        const st = STATUTS[d.statut ?? 'nouvelle'];
        const o = a?.offres.find((x) => x.id === d.offreId);
        return (
          <Card key={d.id} style={{ marginBottom: S.md, gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: S.sm }}>
              <Text style={[F.h3, { flex: 1 }]}>{d.type === 'inscription' ? 'Inscription' : d.type === 'vehicule' ? 'Commande de véhicule' : 'Leçon de conduite'}</Text>
              <Badge label={enLigne ? st.l : 'À confirmer'} tone={enLigne ? st.t : 'muted'} />
            </View>
            <Text style={F.body}>{a?.nom}{o ? ` · ${o.titre}` : ''}</Text>
            <Text style={F.small}>{dateFr(d.date)} à {d.creneau}</Text>
            {d.type === 'vehicule' ? <Text style={F.small}>{d.boite === 'automatique' ? 'Boîte automatique' : 'Boîte manuelle'} · {d.duree} h · {d.lieu ? `Prise en charge : ${d.lieu}` : "À l'auto-école"}</Text> : null}
            {d.message ? <Text style={F.small}>« {d.message} »</Text> : null}
            {d.reponse ? <Text style={[F.small, { color: C.text }]}>Réponse : {d.reponse}</Text> : null}
            {d.statut === 'annulee' || d.statut === 'refusee' ? null : <Pressable onPress={() => setDel(d.id)} style={{ alignSelf: 'flex-start', marginTop: 4 }} hitSlop={8}><Text style={{ color: C.ko, fontWeight: '700' }}>Annuler la demande</Text></Pressable>}
          </Card>
        );
      })}
      <Dialog visible={!!del} title="Annuler la demande ?"  text={enLigne ? "L'auto-école sera prévenue de l'annulation." : "Elle sera retirée de cette liste. Prévenez aussi l'auto-école si vous lui avez déjà écrit."} confirm="Annuler la demande" danger
        onClose={() => setDel(null)} onConfirm={() => { if (del) removeDemande(del).catch((e) => setErreur((e as Error).message)); setDel(null); }} />
    </Screen>
  );
}

export function Livret() {
  const { conduite, setCompetence } = useApp();
  const couleurs = [C.faint, C.warn, C.ok];
  return (
    <Screen title="Livret d'apprentissage" back>
      <Text style={[F.small, { marginBottom: S.lg }]}>Touchez une compétence pour changer son état après chaque leçon, avec votre moniteur.</Text>
      {ETAPES.map((e, ei) => {
        const acq = e.items.filter((c) => conduite.competences[c.id] === 2).length;
        return (
          <Card key={e.id} style={{ marginBottom: S.md }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: S.md }}>
              <Text style={F.h3}>Étape {ei + 1} · {e.titre}</Text>
              <Text style={F.small}>{acq}/{e.items.length}</Text>
            </View>
            <ProgressBar value={acq / e.items.length} color={C.ok} />
            <View style={{ marginTop: S.md, gap: S.sm }}>
              {e.items.map((c) => {
                const n = (conduite.competences[c.id] ?? 0) as NiveauCompetence;
                return (
                  <Pressable key={c.id} onPress={() => setCompetence(c.id, ((n + 1) % 3) as NiveauCompetence)} accessibilityRole="button" accessibilityLabel={`${c.titre} : ${NIVEAUX[n]}`}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: 6 }}>
                    <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: couleurs[n] }} />
                    <Text style={[F.body, { flex: 1 }]}>{c.titre}</Text>
                    <Text style={{ color: couleurs[n], fontWeight: '800', fontSize: 13 }}>{NIVEAUX[n]}</Text>
                  </Pressable>
                );
              })}
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}

export function Heures() {
  const { conduite, addSeance, removeSeance, setObjectif } = useApp();
  const [ajout, setAjout] = useState(false);
  const [date, setDate] = useState(iso(new Date()));
  const [minutes, setMinutes] = useState('60');
  const [moniteur, setMoniteur] = useState('');
  const [notes, setNotes] = useState('');
  const total = conduite.seances.reduce((s, x) => s + x.minutes, 0) / 60;
  const valide = /^\d{4}-\d{2}-\d{2}$/.test(date) && Number(minutes) > 0;
  return (
    <Screen title="Mes heures de conduite" back>
      <Card style={{ gap: S.sm }}>
        <Text style={F.small}>Total</Text>
        <Text style={[F.h1, { fontSize: 34 }]}>{total.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} h <Text style={F.small}>sur un objectif de {conduite.objectifHeures} h</Text></Text>
        <ProgressBar value={total / conduite.objectifHeures} />
        <View style={{ flexDirection: 'row', gap: S.sm, marginTop: S.sm, flexWrap: 'wrap' }}>
          {[15, 20, 25, 30].map((h) => <Chip key={h} label={`${h} h`} active={conduite.objectifHeures === h} onPress={() => setObjectif(h)} />)}
        </View>
      </Card>
      <View style={{ height: S.lg }} />
      {ajout ? (
        <Card>
          <Field label="Date (AAAA-MM-JJ)" value={date} onChangeText={setDate} />
          <Field label="Durée en minutes" value={minutes} onChangeText={(t) => setMinutes(t.replace(/\D/g, ''))} keyboardType="number-pad" />
          <Field label="Moniteur" value={moniteur} onChangeText={setMoniteur} placeholder="Nom du moniteur" />
          <Field label="Ce que j'ai travaillé" value={notes} onChangeText={setNotes} placeholder="Ex. créneau, ronds-points" multiline />
          <View style={{ flexDirection: 'row', gap: S.sm }}>
            <Button label="Annuler" variant="ghost" onPress={() => setAjout(false)} style={{ flex: 1 }} />
            <Button label="Ajouter" disabled={!valide} onPress={() => { addSeance({ date, minutes: Number(minutes), moniteur, notes }); setAjout(false); setNotes(''); }} style={{ flex: 1 }} />
          </View>
        </Card>
      ) : <Button label="Ajouter une leçon" icon="add" onPress={() => setAjout(true)} />}
      <Section title="Historique" />
      {conduite.seances.length === 0 ? <Empty illus="ilCarFront" title="Aucune leçon notée" text="Ajoutez vos leçons pour suivre vos heures." /> : null}
      {conduite.seances.map((s) => (
        <Card key={s.id} style={{ marginBottom: S.sm, flexDirection: 'row', gap: S.md, alignItems: 'center' }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={F.h3}>{dateFr(s.date)}</Text>
            <Text style={F.small}>{s.minutes} min{s.moniteur ? ` avec ${s.moniteur}` : ''}</Text>
            {s.notes ? <Text style={F.small}>{s.notes}</Text> : null}
          </View>
          <Pressable onPress={() => removeSeance(s.id)} accessibilityLabel="Supprimer cette leçon" hitSlop={10}><Icon name="trash" size={20} color={C.faint} /></Pressable>
        </Card>
      ))}
    </Screen>
  );
}
