import type { ImageSource } from 'expo-image';

export type PartnerId = '1win' | 'mostbet' | 'pin-up' | 'aviator';
type Gradient = readonly [string, string, ...string[]];

export type PartnerGlowBeam = {
  color: string;
  highlight: string;
  phase: number;
  length: number;
  intensity: number;
};

export type Partner = {
  name: string;
  logo: ImageSource | number;
  logoWidth: number;
  logoHeight: number;
  logoCenter: number;
  fill: Gradient;
  headerFill: Gradient;
  border: Gradient;
  edge: string;
  glow: string;
  glowAnimation: {
    motion: 'orbit' | 'comet' | 'pulse' | 'sweep';
    beams: readonly PartnerGlowBeam[];
  };
  icon: 'ball' | 'chevron' | 'heart';
};

export const partnerIds: PartnerId[] = ['1win', 'mostbet', 'pin-up', 'aviator'];

export const partners: Record<PartnerId, Partner> = {
  '1win': {
    name: '1win',
    logo: require('../assets/1win.png'),
    logoWidth: 95,
    logoHeight: 32,
    logoCenter: 122,
    fill: ['#11142f', '#09224f', '#111930'],
    headerFill: ['#0c1937', '#164877', '#102647'],
    border: ['#52d4ed', '#6b9ba7', '#efcc77'],
    edge: '#647698',
    glow: '#4eb7d296',
    glowAnimation: {
      motion: 'orbit',
      beams: [
        { color: '#58dfff', highlight: '#e1fbff', phase: 0, length: 1.65, intensity: 1 },
        { color: '#ffc756', highlight: '#fff2bf', phase: 0.5, length: 1.4, intensity: 0.94 },
      ],
    },
    icon: 'ball',
  },
  mostbet: {
    name: 'Mostbet',
    logo: require('../assets/mostbet.png'),
    logoWidth: 157,
    logoHeight: 31,
    logoCenter: 118,
    fill: ['#104e7e', '#10548a', '#104678'],
    headerFill: ['#512710', '#a44816', '#6c2d12'],
    border: ['#ff9a27', '#fc6617', '#f8892a'],
    edge: '#b758145e',
    glow: '#ff7b2c50',
    glowAnimation: {
      motion: 'comet',
      beams: [
        { color: '#ff791a', highlight: '#ffbd45', phase: 0.16, length: 2.45, intensity: 0.64 },
        { color: '#ffae29', highlight: '#fff2ce', phase: 0.22, length: 1.4, intensity: 1 },
      ],
    },
    icon: 'chevron',
  },
  'pin-up': {
    name: 'Pin-Up',
    logo: require('../assets/pin-up.png'),
    logoWidth: 110,
    logoHeight: 33,
    logoCenter: 126,
    fill: ['#17161a', '#1a1819', '#211819'],
    headerFill: ['#3b1219', '#8a2330', '#45151b'],
    border: ['#e57270', '#a44a50', '#ff8d83'],
    edge: '#964748',
    glow: '#e8506858',
    glowAnimation: {
      motion: 'pulse',
      beams: [
        { color: '#fa4b91', highlight: '#ffc7dc', phase: 0.43, length: 2.1, intensity: 0.85 },
        { color: '#ff7b7f', highlight: '#ffe1e8', phase: 0.93, length: 2.15, intensity: 1 },
      ],
    },
    icon: 'heart',
  },
  aviator: {
    name: 'Aviator',
    logo: require('../assets/aviator.png'),
    logoWidth: 175,
    logoHeight: 34,
    logoCenter: 105,
    fill: ['#4d1e30', '#79172d', '#84122a'],
    headerFill: ['#361126', '#772045', '#49132e'],
    border: ['#9b747b', '#cd697a', '#d8929b'],
    edge: '#b36a73',
    glow: '#ff577b62',
    glowAnimation: {
      motion: 'sweep',
      beams: [
        { color: '#ed2b55', highlight: '#ff697f', phase: 0.52, length: 1.5, intensity: 0.86 },
        { color: '#ff647d', highlight: '#fff2ee', phase: 0.56, length: 0.95, intensity: 1 },
      ],
    },
    icon: 'chevron',
  },
};
