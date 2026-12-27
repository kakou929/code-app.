// Composants d'interface partagés.
import { useId, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { C, F, R, S } from '../theme';
import { useNav } from '../nav';
import { Icon } from './Icon';
import type { IconName } from '../icons';

export const TAB_BAR_SPACE = 104;

/** Écran défilant avec en-tête. `title` seul = grand titre ; `back` = barre avec flèche retour. */
export function Screen({ title, subtitle, back, right, children, noTabBar, scroll = true }: {
  title?: string; subtitle?: string; back?: boolean; right?: ReactNode; children: ReactNode; noTabBar?: boolean; scroll?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const nav = useNav();
  const header = back ? (
    <View style={[st.bar, { paddingTop: insets.top + S.sm }]}>
      <Pressable onPress={nav.back} hitSlop={12} accessibilityRole="button" accessibilityLabel="Retour" style={st.backBtn}>
        <Icon name="back" size={22} color={C.text} />
      </Pressable>
      <Text style={st.barTitle} numberOfLines={1} accessibilityRole="header">{title}</Text>
      <View style={{ minWidth: 40, alignItems: 'flex-end' }}>{right}</View>
    </View>
  ) : null;
  const pad = { paddingHorizontal: S.lg, paddingBottom: (noTabBar ? S.xl : TAB_BAR_SPACE) + insets.bottom, paddingTop: back ? S.sm : insets.top + S.lg };
  const big = !back && title ? (
    <View style={{ marginBottom: S.lg, flexDirection: 'row', alignItems: 'flex-start' }}>
      <View style={{ flex: 1 }}>
        <Text style={F.h1} accessibilityRole="header">{title}</Text>
        {subtitle ? <Text style={[F.small, { marginTop: 6 }]}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  ) : null;
  return (
    <View style={st.screen}>
      {header}
      {scroll ? (
        <ScrollView contentContainerStyle={pad} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {big}
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, pad]}>{big}{children}</View>
      )}
    </View>
  );
}

export function Card({ children, style, onPress, label }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; label?: string }) {
  if (!onPress) return <View style={[st.card, style]}>{children}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [st.card, style, pressed && st.pressed]}>
      {children}
    </Pressable>
  );
}

/** Grande carte d'accueil avec dégradé et illustration. */
export function Hero({ title, text, illus, children, top, colors = ['#E6EDFF', '#F5F8FF'], style }: {
  title: string; text?: string; illus?: IconName; children?: ReactNode; top?: ReactNode; colors?: [string, string]; style?: StyleProp<ViewStyle>;
}) {
  const gid = 'g' + useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View style={[st.hero, style]}>
      <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 100 100">
        <Defs>
          <LinearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors[0]} />
            <Stop offset="1" stopColor={colors[1]} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill={`url(#${gid})`} />
        <Circle cx="92" cy="6" r="34" fill="#1D4ED8" opacity={0.05} />
      </Svg>
      {top}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.md }}>
        <View style={{ flex: 1 }}>
          <Text style={[F.h2, { fontSize: 22, lineHeight: 26 }]}>{title}</Text>
          {text ? <Text style={[F.small, { color: C.muted, marginTop: 6 }]}>{text}</Text> : null}
        </View>
        {illus ? <View style={st.illus}><Icon name={illus} size={52} /></View> : null}
      </View>
      {children}
    </View>
  );
}

export function IconBox({ name, color = C.primary, bg = C.card2, size = 40 }: { name: IconName; color?: string; bg?: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={name} size={size * 0.55} color={color} />
    </View>
  );
}

export function Row({ icon, illus, title, subtitle, right, onPress, tone }: {
  icon?: IconName; illus?: IconName; title: string; subtitle?: string; right?: ReactNode; onPress?: () => void; tone?: 'ok' | 'ko';
}) {
  return (
    <Card onPress={onPress} label={title} style={st.row}>
      {illus ? <View style={st.rowIllus}><Icon name={illus} size={30} /></View> : icon ? <IconBox name={icon} color={tone === 'ok' ? C.ok : tone === 'ko' ? C.ko : C.primary} /> : null}
      <View style={{ flex: 1 }}>
        <Text style={F.h3} numberOfLines={2}>{title}</Text>
        {subtitle ? <Text style={[F.small, { marginTop: 2 }]} numberOfLines={3}>{subtitle}</Text> : null}
      </View>
      {right}
      {onPress ? <Icon name="chevronRight" size={18} color={C.faint} /> : null}
    </Card>
  );
}

export function Button({ label, onPress, variant = 'primary', icon, disabled, style }: {
  label: string; onPress: () => void; variant?: 'primary' | 'accent' | 'ghost' | 'danger' | 'light'; icon?: IconName; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const v = {
    primary: { bg: C.primary, fg: C.primaryInk, border: C.primary },
    accent: { bg: C.accent, fg: C.accentInk, border: C.accent },
    ghost: { bg: C.card2, fg: C.text, border: C.line },
    danger: { bg: 'transparent', fg: C.ko, border: C.ko },
    light: { bg: '#FFFFFF', fg: '#1D4ED8', border: '#FFFFFF' },
  }[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [st.btn, { backgroundColor: v.bg, borderColor: v.border }, disabled && { opacity: 0.4 }, pressed && st.pressed, style]}>
      {icon ? <Icon name={icon} size={18} color={v.fg} /> : null}
      <Text style={[st.btnText, { color: v.fg }]}>{label}</Text>
    </Pressable>
  );
}

export function Section({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={st.section}>
      <Text style={[F.h3, { color: C.title, fontSize: 17 }]} accessibilityRole="header">{title}</Text>
      {action ? <Pressable onPress={onAction} hitSlop={10}><Text style={{ color: C.primary, fontWeight: '700', fontSize: 14 }}>{action}</Text></Pressable> : null}
    </View>
  );
}

export function ProgressBar({ value, color = C.accent, height = 8 }: { value: number; color?: string; height?: number }) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <View style={{ height, borderRadius: height, backgroundColor: C.card2, overflow: 'hidden' }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(v * 100) }}>
      <View style={{ width: `${v * 100}%`, height, borderRadius: height, backgroundColor: color }} />
    </View>
  );
}

export function Ring({ value, size = 96, stroke = 10, color = C.accent, children }: { value: number; size?: number; stroke?: number; color?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={C.card2} strokeWidth={stroke} fill="none" />
        {v > 0 ? <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeDasharray={`${c * v} ${c}`} strokeLinecap="round" transform={`rotate(-90 ${size / 2} ${size / 2})`} /> : null}
      </Svg>
      {children}
    </View>
  );
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!active }} style={[st.chip, active && st.chipOn]}>
      <Text style={[st.chipText, active && { color: C.primaryInk }]}>{label}</Text>
    </Pressable>
  );
}

export function Badge({ label, tone = 'accent' }: { label: string; tone?: 'accent' | 'ok' | 'ko' | 'muted' }) {
  const m = { accent: [C.accent, C.accentInk], ok: [C.okSoft, C.ok], ko: [C.koSoft, C.ko], muted: [C.card2, C.muted] }[tone];
  return <View style={[st.badge, { backgroundColor: m[0] }]}><Text style={[st.badgeText, { color: m[1] }]}>{label}</Text></View>;
}

export function Field({ label, hint, ...props }: TextInputProps & { label: string; hint?: string }) {
  return (
    <View style={{ marginBottom: S.lg }}>
      <Text style={st.label}>{label}</Text>
      <TextInput placeholderTextColor={C.faint} style={st.input} accessibilityLabel={label} {...props} />
      {hint ? <Text style={[F.small, { marginTop: 4 }]}>{hint}</Text> : null}
    </View>
  );
}

/** Boîte de dialogue intégrée (les alertes du navigateur sont bloquées dans l'aperçu). */
export function Dialog({ visible, title, text, confirm, danger, onConfirm, onClose }: {
  visible: boolean; title: string; text: string; confirm: string; danger?: boolean; onConfirm: () => void; onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={st.backdrop}>
        <View style={st.dialog}>
          <Text style={F.h2}>{title}</Text>
          <Text style={[F.body, { color: C.muted, marginTop: S.sm }]}>{text}</Text>
          <View style={{ flexDirection: 'row', gap: S.sm, marginTop: S.xl }}>
            <Button label="Annuler" variant="ghost" onPress={onClose} style={{ flex: 1 }} />
            <Button label={confirm} variant={danger ? 'danger' : 'primary'} onPress={onConfirm} style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function Empty({ illus, title, text, children }: { illus: IconName; title: string; text: string; children?: ReactNode }) {
  return (
    <Card style={{ alignItems: 'center', paddingVertical: S.xxl, gap: S.sm }}>
      <Icon name={illus} size={56} />
      <Text style={[F.h3, { textAlign: 'center' }]}>{title}</Text>
      <Text style={[F.small, { textAlign: 'center' }]}>{text}</Text>
      {children}
    </Card>
  );
}

export const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: S.lg, paddingBottom: S.sm, gap: S.md, backgroundColor: C.bg },
  backBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card },
  barTitle: { flex: 1, fontSize: 17, fontWeight: '800', color: C.title },
  card: { backgroundColor: C.card, borderRadius: R.md, padding: S.lg, borderWidth: 1, borderColor: C.line },
  pressed: { opacity: 0.8, transform: [{ scale: 0.99 }] },
  hero: { borderRadius: R.lg, padding: S.xl, overflow: 'hidden', borderWidth: 1, borderColor: C.line },
  illus: { width: 76, height: 76, borderRadius: 38, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: S.md, marginBottom: S.sm },
  rowIllus: { width: 46, height: 46, borderRadius: 14, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  btn: { minHeight: 50, borderRadius: R.pill, paddingHorizontal: S.xl, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: S.sm, borderWidth: 1.5 },
  btnText: { fontSize: 16, fontWeight: '800' },
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: S.xl, marginBottom: S.md },
  chip: { paddingHorizontal: S.lg, height: 38, borderRadius: R.pill, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.line },
  chipOn: { backgroundColor: C.primary, borderColor: C.primary },
  chipText: { color: C.text, fontWeight: '700', fontSize: 14 },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: R.pill },
  badgeText: { fontSize: 12, fontWeight: '800' },
  label: { color: C.muted, fontSize: 13, fontWeight: '700', marginBottom: 6 },
  input: { backgroundColor: C.card, borderRadius: R.sm, borderWidth: 1, borderColor: C.line, color: C.text, fontSize: 16, paddingHorizontal: S.lg, minHeight: 50 },
  backdrop: { flex: 1, backgroundColor: 'rgba(16,23,53,0.45)', alignItems: 'center', justifyContent: 'center', padding: S.xl },
  dialog: { width: '100%', maxWidth: 400, backgroundColor: C.bg2, borderRadius: R.lg, padding: S.xl, borderWidth: 1, borderColor: C.line },
});
