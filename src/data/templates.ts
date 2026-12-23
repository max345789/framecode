import kinetic from '../scenes/kinetic.js?raw';
import orbital from '../scenes/orbital.js?raw';
import bloom from '../scenes/bloom.js?raw';
import tidal from '../scenes/tidal.js?raw';

export interface SceneTemplate {
  id: string;
  name: string;
  tagline: string;
  description: string;
  duration: number;
  fps: number;
  tags: string[];
  accent: string;
  code: string;
}

export const TEMPLATES: SceneTemplate[] = [
  {
    id: 'kinetic-type',
    name: 'Kinetic Type',
    tagline: 'Editorial type in motion',
    description: 'Masked headline reveals, a flame-orange disc and a scrolling ticker. A bold opener for launches and reels.',
    duration: 8,
    fps: 30,
    tags: ['Typography', 'Title card'],
    accent: '#FF5B2C',
    code: kinetic,
  },
  {
    id: 'orbital',
    name: 'Orbital',
    tagline: 'A slow celestial loop',
    description: 'A shaded planet, layered rings and drifting particles. Built entirely from gradients and ellipses.',
    duration: 8,
    fps: 30,
    tags: ['Space', 'Generative'],
    accent: '#8FA8FF',
    code: orbital,
  },
  {
    id: 'bloom',
    name: 'Bloom',
    tagline: 'A botanical poster unfolds',
    description: 'Layered petals grow with staggered easing around a seed head. Serif meets heavy grotesk.',
    duration: 6,
    fps: 30,
    tags: ['Botanical', 'Poster'],
    accent: '#EF3F78',
    code: bloom,
  },
  {
    id: 'tidal',
    name: 'Tidal',
    tagline: 'Layered swells at dusk',
    description: 'Six sine-driven wave layers rise under a glowing sun. Calm, looping and easy to re-color.',
    duration: 10,
    fps: 30,
    tags: ['Waves', 'Ambient'],
    accent: '#8AE6D4',
    code: tidal,
  },
];

export const DEFAULT_TEMPLATE = TEMPLATES[0];
