// Génère src/icons.ts à partir des collections d'icônes d'icones.js.org (Iconify).
// Solar (MIT) pour l'interface, Fluent Emoji Flat (MIT) pour les illustrations, MDI (Apache 2.0) pour WhatsApp.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const sets = {
  solar: require('@iconify-json/solar/icons.json'),
  'fluent-emoji-flat': require('@iconify-json/fluent-emoji-flat/icons.json'),
  mdi: require('@iconify-json/mdi/icons.json'),
};
const wanted = {
  // Onglets et interface
  cours: 'solar:book-bookmark-bold', conduite: 'solar:wheel-bold', profil: 'solar:user-rounded-bold',
  bell: 'solar:bell-bold', chevronRight: 'solar:alt-arrow-right-linear', back: 'solar:alt-arrow-left-linear',
  timer: 'solar:stopwatch-bold-duotone', danger: 'solar:danger-triangle-bold-duotone', traffic: 'solar:traffic-bold-duotone',
  driver: 'solar:user-bold-duotone', road: 'solar:map-bold-duotone', users: 'solar:users-group-rounded-bold-duotone',
  doc: 'solar:document-text-bold-duotone', firstAid: 'solar:medical-kit-bold-duotone', key: 'solar:key-bold-duotone',
  priority: 'solar:sort-vertical-bold-duotone', speed: 'solar:speedometer-middle-bold-duotone', phone: 'solar:phone-bold',
  close: 'solar:close-circle-bold', check: 'solar:check-circle-bold', refresh: 'solar:refresh-bold',
  calendar: 'solar:calendar-bold-duotone', star: 'solar:star-bold', flame: 'solar:fire-bold', settings: 'solar:settings-bold',
  shield: 'solar:shield-check-bold-duotone', clock: 'solar:clock-circle-bold', pin: 'solar:map-point-bold', pen: 'solar:pen-bold',
  trash: 'solar:trash-bin-trash-bold', add: 'solar:add-circle-bold', lock: 'solar:lock-keyhole-bold-duotone',
  flag: 'solar:flag-bold-duotone', bulb: 'solar:lightbulb-bold-duotone', rain: 'solar:cloud-rain-bold-duotone',
  bus: 'solar:bus-bold-duotone', whatsapp: 'mdi:whatsapp',
  // Illustrations
  ilBooks: 'fluent-emoji-flat:books', ilMegaphone: 'fluent-emoji-flat:megaphone', ilCar: 'fluent-emoji-flat:automobile',
  ilCarFront: 'fluent-emoji-flat:oncoming-automobile', ilHeadset: 'fluent-emoji-flat:headphone', ilTrophy: 'fluent-emoji-flat:trophy',
  ilStopwatch: 'fluent-emoji-flat:stopwatch', ilWarning: 'fluent-emoji-flat:warning', ilLight: 'fluent-emoji-flat:vertical-traffic-light',
  ilQuestion: 'fluent-emoji-flat:red-question-mark', ilTarget: 'fluent-emoji-flat:bullseye', ilCalendar: 'fluent-emoji-flat:calendar',
  ilClipboard: 'fluent-emoji-flat:clipboard', ilOpenBook: 'fluent-emoji-flat:open-book', ilCap: 'fluent-emoji-flat:graduation-cap',
  ilFire: 'fluent-emoji-flat:fire', ilParty: 'fluent-emoji-flat:party-popper', ilBulb: 'fluent-emoji-flat:light-bulb',
  ilTeacher: 'fluent-emoji-flat:man-teacher', ilChart: 'fluent-emoji-flat:bar-chart', ilAmbulance: 'fluent-emoji-flat:ambulance',
  ilKey: 'fluent-emoji-flat:key', ilStar: 'fluent-emoji-flat:glowing-star', ilMemo: 'fluent-emoji-flat:memo',
  ilMotorway: 'fluent-emoji-flat:motorway', ilPeople: 'fluent-emoji-flat:busts-in-silhouette', ilConstruction: 'fluent-emoji-flat:construction',
};
const out = {};
for (const [name, ref] of Object.entries(wanted)) {
  const [set, id] = ref.split(':');
  const s = sets[set];
  const real = s.icons[id] ? id : s.aliases?.[id]?.parent;
  const icon = s.icons[real];
  if (!icon) throw new Error('Icône introuvable : ' + ref);
  out[name] = { body: icon.body, w: icon.width ?? s.width ?? 24, h: icon.height ?? s.height ?? 24 };
}
const src = `// Fichier généré par scripts/build-icons.mjs : ne pas modifier à la main.
// Icônes Iconify (icones.js.org) : Solar (MIT), Fluent Emoji Flat (MIT), Material Design Icons (Apache 2.0).
export const ICONS = ${JSON.stringify(out, null, 0)} as const;
export type IconName = keyof typeof ICONS;
`;
writeFileSync(new URL('../src/icons.ts', import.meta.url), src);
console.log(Object.keys(out).length + ' icônes');
