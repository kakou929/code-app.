import { memo } from 'react';
import { SvgXml } from 'react-native-svg';
import { ICONS, type IconName } from '../icons';

/** Icône Iconify (icones.js.org). `color` remplace currentColor pour les icônes d'interface. */
export const Icon = memo(function Icon({ name, size = 22, color = '#FFFFFF' }: { name: IconName; size?: number; color?: string }) {
  const i = ICONS[name];
  const xml = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${i.w} ${i.h}">${i.body.replace(/currentColor/g, color)}</svg>`;
  return <SvgXml xml={xml} width={size} height={size} />;
});
