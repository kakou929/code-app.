// Encart des offres promotionnelles, qui défile horizontalement.
// Chaque offre a une grande photo qui occupe 95 % de la largeur de l'encart.
import { useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { C, F, R, S, fcfa } from '../theme';
import { useNav } from '../nav';
import { useApp } from '../state';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Badge, Button } from '../components/ui';

type Slide = { key: string; titre: string; accroche: string; texte: string; remise?: number; go: () => void };

/** Offre : photo fournie sur 95 % de la largeur, textes posés sur la photo avec un fondu sombre pour rester lisibles. */
const PHOTO = require('../../assets/promo.jpg');
function PromoImage({ largeur, s }: { largeur: number; s: Slide }) {
  const h = largeur * 1.02;
  return (
    <View style={{ width: largeur, height: h, borderRadius: R.md, overflow: 'hidden', alignSelf: 'center', backgroundColor: '#DDEFFA' }}>
      <Image source={PHOTO} style={{ width: largeur, height: h }} resizeMode="cover" accessibilityLabel="Jeune homme souriant qui consulte l'appli Code sur son téléphone" />
      <Svg width={largeur} height={h} style={StyleSheet.absoluteFill} viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="fondu" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0.35" stopColor="#070C24" stopOpacity={0} />
            <Stop offset="0.62" stopColor="#070C24" stopOpacity={0.7} />
            <Stop offset="1" stopColor="#070C24" stopOpacity={0.96} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill="url(#fondu)" />
      </Svg>
      <View style={{ position: 'absolute', right: 12, top: 12, gap: 6, alignItems: 'flex-end' }}>
        <Badge label="OFFRE PROMOTIONNELLE" />
        {s.remise ? <View style={styles.remise}><Text style={styles.remiseTxt}>-{s.remise} %</Text></View> : null}
      </View>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: S.lg }}>
        <Text style={[F.h2, styles.ombre, { fontSize: 22, lineHeight: 26, color: '#FFFFFF' }]}>{s.titre}</Text>
        <Text style={[styles.ombre, { color: C.accent, fontWeight: '800', fontSize: 15, marginTop: 4 }]}>{s.accroche}</Text>
        <Text style={[F.small, styles.ombre, { color: '#E4E8FA', marginTop: 4 }]} numberOfLines={2}>{s.texte}</Text>
        <Button label="Voir les offres" variant="light" icon="chevronRight" onPress={s.go} style={{ alignSelf: 'flex-start', marginTop: S.md, minHeight: 42 }} />
      </View>
    </View>
  );
}

export function PromoCarousel() {
  const nav = useNav();
  const { autoEcoles } = useApp();
  const promos = autoEcoles.flatMap((a) => a.offres.filter((o) => o.prixAvant).map((o) => ({ a, o })));
  const [w, setW] = useState(0);
  const [page, setPage] = useState(0);
  const slides: Slide[] = [
    { key: 'all', titre: 'Passez à la vitesse supérieure !', accroche: 'Découvrez nos offres permis de conduire.', texte: 'Profitez des promotions proposées par nos auto-écoles partenaires près de chez vous.', go: () => nav.goTab('conduite', { name: 'Offres' }) },
    ...promos.map(({ a, o }) => ({
      key: o.id,
      titre: o.titre,
      accroche: `${fcfa(o.prix)} au lieu de ${fcfa(o.prixAvant!)}`,
      texte: `${a.nom}, ${a.commune}. ${o.heures} heures de conduite.`,
      remise: Math.round((1 - o.prix / o.prixAvant!) * 100),
      go: () => nav.goTab('conduite', { name: 'AutoEcole', id: a.id }),
    })),
  ];
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (w) setPage(Math.round(e.nativeEvent.contentOffset.x / w));
  };
  return (
    <View style={{ marginTop: S.lg }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 ? (
        <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={16}
          style={{ borderRadius: R.lg }} accessibilityLabel="Offres promotionnelles">
          {slides.map((s) => (
            <View key={s.key} style={{ width: w }}>
              <View style={[styles.carte, { paddingVertical: w * 0.025 }]}>
                <PromoImage largeur={w * 0.95} s={s} />
              </View>
            </View>
          ))}
        </ScrollView>
      ) : <View style={{ height: 400 }} />}
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: S.md }}>
        {slides.map((s, i) => (
          <View key={s.key} style={{ width: i === page ? 20 : 8, height: 6, borderRadius: 3, backgroundColor: i === page ? C.accent : C.line }} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  carte: { backgroundColor: C.card2, borderRadius: R.lg, overflow: 'hidden', borderWidth: 1, borderColor: C.line },
  remise: { backgroundColor: C.ko, paddingHorizontal: 10, paddingVertical: 4, borderRadius: R.pill },
  remiseTxt: { color: '#FFFFFF', fontWeight: '900', fontSize: 15 },
  ombre: { textShadowColor: 'rgba(0,0,0,0.6)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 },
});
