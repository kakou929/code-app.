// Dessin vectoriel des panneaux (viewBox 100 × 100).
import { memo, type ReactNode } from 'react';
import Svg, { Circle, G, Line, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import type { Pictogram, Sign as SignT } from '../data/signs';

const RED = '#D7261E';
const BLUE = '#1F5BC6';
const INK = '#151515';

function picto(p: Pictogram, color = INK): ReactNode {
  switch (p) {
    case 'exclamation':
      return <G><Rect x={46} y={36} width={8} height={30} rx={3} fill={color} /><Circle cx={50} cy={74} r={4.5} fill={color} /></G>;
    case 'virage-droite':
      return <Path d="M42 80 V58 Q42 44 56 42 L58 42 L58 34 L70 46 L58 58 L58 50 L56 50 Q50 51 50 58 V80 Z" fill={color} />;
    case 'virage-gauche':
      return <Path d="M58 80 V58 Q58 44 44 42 L42 42 L42 34 L30 46 L42 58 L42 50 L44 50 Q50 51 50 58 V80 Z" fill={color} />;
    case 'dos-ane':
      return <Path d="M24 76 Q50 44 76 76 Z" fill={color} />;
    case 'glissant':
      return <G>
        <Rect x={36} y={42} width={28} height={14} rx={4} fill={color} />
        <Circle cx={41} cy={58} r={4} fill={color} /><Circle cx={59} cy={58} r={4} fill={color} />
        <Path d="M34 76 Q40 66 46 76 M54 76 Q60 66 66 76" stroke={color} strokeWidth={3.5} fill="none" />
      </G>;
    case 'pietons':
      return <G>
        <Circle cx={52} cy={38} r={5} fill={color} />
        <Path d="M50 45 L44 62 L38 76 M47 55 L56 62 L60 76 M49 47 L58 54 L64 52 M49 47 L42 54" stroke={color} strokeWidth={5} strokeLinecap="round" fill="none" />
      </G>;
    case 'enfants':
      return <G>
        <Circle cx={42} cy={42} r={4.5} fill={color} /><Circle cx={60} cy={46} r={4} fill={color} />
        <Path d="M41 48 L38 62 L34 76 M40 56 L46 76 M60 52 L58 64 L55 76 M59 58 L64 76 M44 52 L58 56" stroke={color} strokeWidth={4.5} strokeLinecap="round" fill="none" />
      </G>;
    case 'travaux':
      return <G>
        <Circle cx={46} cy={38} r={5} fill={color} />
        <Path d="M45 45 L42 62 L36 76 M43 60 L52 76 M44 49 L58 58" stroke={color} strokeWidth={5} strokeLinecap="round" fill="none" />
        <Path d="M54 76 L66 76 L60 66 Z" fill={color} />
      </G>;
    case 'feux':
      return <G>
        <Rect x={41} y={32} width={18} height={46} rx={6} fill={INK} />
        <Circle cx={50} cy={42} r={5} fill="#E53935" /><Circle cx={50} cy={55} r={5} fill="#FBC02D" /><Circle cx={50} cy={68} r={5} fill="#43A047" />
      </G>;
    case 'intersection':
      return <G><Path d="M34 46 L66 78 M66 46 L34 78" stroke={color} strokeWidth={8} strokeLinecap="round" /></G>;
    case 'animaux':
      return <Path d="M30 58 Q32 48 44 48 L62 48 Q68 44 72 46 L74 52 L68 54 L68 62 L66 76 L62 76 L61 64 L44 64 L42 76 L38 76 L37 64 Q31 64 30 58 Z" fill={color} />;
    case 'retrecissement':
      return <Path d="M38 80 L42 60 L42 40 M62 80 L58 60 L58 40" stroke={color} strokeWidth={6} fill="none" strokeLinecap="round" />;
    case 'rond-point':
      return <G>
        <Path d="M50 40 A 16 16 0 1 1 34 56" stroke={color} strokeWidth={5} fill="none" />
        <Path d="M30 52 L34 60 L40 53 Z" fill={color} />
      </G>;
    case 'barre':
      return <Rect x={18} y={42} width={64} height={16} fill="#FFFFFF" />;
    case 'voitures':
      return <G>
        <Rect x={24} y={44} width={22} height={16} rx={4} fill={INK} /><Rect x={54} y={44} width={22} height={16} rx={4} fill={RED} />
        <Circle cx={29} cy={61} r={3} fill={INK} /><Circle cx={41} cy={61} r={3} fill={INK} />
        <Circle cx={59} cy={61} r={3} fill={RED} /><Circle cx={71} cy={61} r={3} fill={RED} />
      </G>;
    case 'vitesse-50':
    case 'vitesse-30':
      return <SvgText x={50} y={63} fontSize={36} fontWeight="bold" fill={INK} textAnchor="middle">{p === 'vitesse-50' ? '50' : '30'}</SvgText>;
    case 'stationnement':
      return <Line x1={22} y1={22} x2={78} y2={78} stroke={RED} strokeWidth={9} />;
    case 'arret':
      return <G><Line x1={22} y1={22} x2={78} y2={78} stroke={RED} strokeWidth={9} /><Line x1={78} y1={22} x2={22} y2={78} stroke={RED} strokeWidth={9} /></G>;
    case 'tourner-gauche':
      return <G>
        <Path d="M58 74 V52 Q58 44 50 44 H38" stroke={INK} strokeWidth={8} fill="none" />
        <Path d="M40 34 L28 44 L40 54 Z" fill={INK} />
        <Line x1={24} y1={24} x2={76} y2={76} stroke={RED} strokeWidth={8} />
      </G>;
    case 'demi-tour':
      return <G>
        <Path d="M62 74 V46 Q62 34 50 34 Q38 34 38 46 V58" stroke={INK} strokeWidth={8} fill="none" />
        <Path d="M28 56 L38 70 L48 56 Z" fill={INK} />
        <Line x1={24} y1={24} x2={76} y2={76} stroke={RED} strokeWidth={8} />
      </G>;
    case 'klaxon':
      return <G>
        <Path d="M30 44 L42 44 L58 34 L58 66 L42 56 L30 56 Z" fill={INK} />
        <Path d="M64 42 Q70 50 64 58" stroke={INK} strokeWidth={4} fill="none" />
        <Line x1={24} y1={24} x2={76} y2={76} stroke={RED} strokeWidth={8} />
      </G>;
    case 'fleche-droite':
      return <Path d="M30 44 H56 V32 L76 50 L56 68 V56 H30 Z" fill="#FFFFFF" />;
    case 'fleche-haut':
      return <Path d="M44 76 V50 H32 L50 26 L68 50 H56 V76 Z" fill="#FFFFFF" />;
    case 'contournement-droite':
      return <Path d="M36 30 L60 54 V42 L70 42 V70 H42 V60 H54 L30 36 Z" fill="#FFFFFF" />;
    case 'giratoire':
      return <G>
        <Path d="M50 28 L58 38 L53 38 Q64 42 66 52" stroke="#FFFFFF" strokeWidth={5} fill="none" />
        <Path d="M72 50 L62 58 L62 46 Z" fill="#FFFFFF" />
        <Path d="M68 60 Q62 70 50 72" stroke="#FFFFFF" strokeWidth={5} fill="none" />
        <Path d="M50 78 L40 70 L52 66 Z" fill="#FFFFFF" />
        <Path d="M38 68 Q30 58 34 46" stroke="#FFFFFF" strokeWidth={5} fill="none" />
        <Path d="M28 46 L36 36 L40 48 Z" fill="#FFFFFF" />
      </G>;
    case 'fin-50':
      return <G>
        <SvgText x={50} y={63} fontSize={34} fontWeight="bold" fill="#777777" textAnchor="middle">50</SvgText>
        <Line x1={24} y1={76} x2={76} y2={24} stroke={INK} strokeWidth={5} />
      </G>;
    case 'fin-tout':
      return <G>
        {[0, 1, 2, 3].map((i) => <Line key={i} x1={20 + i * 6} y1={68 + i * 6 - 6} x2={68 + i * 6 - 6} y2={20 + i * 6} stroke={INK} strokeWidth={2.5} />)}
      </G>;
    case 'P':
      return <SvgText x={50} y={70} fontSize={54} fontWeight="bold" fill="#FFFFFF" textAnchor="middle">P</SvgText>;
    case 'H':
      return <SvgText x={50} y={70} fontSize={54} fontWeight="bold" fill="#FFFFFF" textAnchor="middle">H</SvgText>;
    case 'sens-unique':
      return <Path d="M50 24 L68 44 H56 V78 H44 V44 H32 Z" fill="#FFFFFF" />;
    case 'impasse':
      return <G><Rect x={44} y={40} width={12} height={40} fill="#FFFFFF" /><Rect x={30} y={26} width={40} height={14} fill={RED} /></G>;
    case 'passage-pieton-ind':
      return <G>
        <Polygon points="50,20 80,74 20,74" fill="#FFFFFF" />
        <Circle cx={52} cy={42} r={4} fill={INK} />
        <Path d="M50 48 L45 60 L41 70 M48 56 L55 62 L58 70 M49 50 L56 55" stroke={INK} strokeWidth={4} strokeLinecap="round" fill="none" />
        <Path d="M30 76 H70" stroke={INK} strokeWidth={3} strokeDasharray="5 4" />
      </G>;
    case 'STOP':
      return <SvgText x={50} y={60} fontSize={25} fontWeight="bold" fill="#FFFFFF" textAnchor="middle">STOP</SvgText>;
    default:
      return null;
  }
}

export const SignView = memo(function SignView({ sign, size = 72 }: { sign: SignT; size?: number }) {
  const { forme, picto: p } = sign;
  let body: ReactNode;
  switch (forme) {
    case 'danger':
      body = <G><Polygon points="50,8 95,88 5,88" fill="#FFFFFF" stroke={RED} strokeWidth={9} strokeLinejoin="round" />{picto(p)}</G>;
      break;
    case 'cedez':
      body = <Polygon points="5,12 95,12 50,92" fill="#FFFFFF" stroke={RED} strokeWidth={9} strokeLinejoin="round" />;
      break;
    case 'stop':
      body = <G><Polygon points="30,4 70,4 96,30 96,70 70,96 30,96 4,70 4,30" fill={RED} stroke="#FFFFFF" strokeWidth={4} />{picto(p)}</G>;
      break;
    case 'prioritaire':
      body = <G><Rect x={18} y={18} width={64} height={64} fill="#FFFFFF" stroke="#BDBDBD" strokeWidth={2} transform="rotate(45 50 50)" /><Rect x={30} y={30} width={40} height={40} fill="#F9C80E" transform="rotate(45 50 50)" /></G>;
      break;
    case 'fin-prioritaire':
      body = <G>
        <Rect x={18} y={18} width={64} height={64} fill="#FFFFFF" stroke="#BDBDBD" strokeWidth={2} transform="rotate(45 50 50)" />
        <Rect x={30} y={30} width={40} height={40} fill="#F9C80E" transform="rotate(45 50 50)" />
        <Line x1={22} y1={78} x2={78} y2={22} stroke={INK} strokeWidth={5} />
      </G>;
      break;
    case 'interdiction':
      body = p === 'barre'
        ? <G><Circle cx={50} cy={50} r={46} fill={RED} />{picto(p)}</G>
        : <G><Circle cx={50} cy={50} r={42} fill="#FFFFFF" stroke={RED} strokeWidth={9} />{picto(p)}</G>;
      break;
    case 'interdiction-bleu':
      body = <G><Circle cx={50} cy={50} r={42} fill={BLUE} stroke={RED} strokeWidth={9} />{picto(p)}</G>;
      break;
    case 'obligation':
      body = <G><Circle cx={50} cy={50} r={46} fill={BLUE} />{picto(p)}</G>;
      break;
    case 'fin':
      body = <G><Circle cx={50} cy={50} r={45} fill="#FFFFFF" stroke={INK} strokeWidth={2} />{picto(p)}</G>;
      break;
    case 'indication':
      body = <G><Rect x={6} y={6} width={88} height={88} rx={10} fill={BLUE} stroke="#FFFFFF" strokeWidth={3} />{picto(p)}</G>;
      break;
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel={sign.nom}>
      {body}
    </Svg>
  );
});
