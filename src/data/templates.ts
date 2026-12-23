import kinetic from '../scenes/kinetic.js?raw';
import orbital from '../scenes/orbital.js?raw';
import bloom from '../scenes/bloom.js?raw';
import tidal from '../scenes/tidal.js?raw';
import pulse from '../scenes/pulse.js?raw';
import counter from '../scenes/counter.js?raw';
import terminal from '../scenes/terminal.js?raw';
import isometric from '../scenes/isometric.js?raw';
import ribbon from '../scenes/ribbon.js?raw';
import countdown from '../scenes/countdown.js?raw';

export type TemplateCategory = 'Typography' | 'Data & UI' | 'Motion' | 'Abstract';

export interface SceneTemplate {
  id: string;
  name: string;
  tagline: string;
  description: string;
  category: TemplateCategory;
  duration: number;
  fps: number;
  tags: string[];
  accent: string;
  code: string;
}

export const TEMPLATE_CATEGORIES: TemplateCategory[] = ['Typography', 'Data & UI', 'Motion', 'Abstract'];

export const TEMPLATES: SceneTemplate[] = [
  {
    id: 'kinetic-type',
    name: 'Kinetic Type',
    tagline: 'Editorial type in motion',
    description: 'Masked headline reveals, a flame-orange disc and a scrolling ticker. A bold opener for launches and reels.',
    category: 'Typography',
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
    category: 'Motion',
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
    category: 'Typography',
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
    category: 'Abstract',
    duration: 10,
    fps: 30,
    tags: ['Waves', 'Ambient'],
    accent: '#8AE6D4',
    code: tidal,
  },
  {
    id: 'pulse-spectrum',
    name: 'Pulse Spectrum',
    tagline: 'Frequency bars & peak markers',
    description: 'Deterministic waveform bars with ember peak highlights and mirrored floor reflections.',
    category: 'Data & UI',
    duration: 6,
    fps: 60,
    tags: ['Audio', 'Spectrum'],
    accent: '#FF6736',
    code: pulse,
  },
  {
    id: 'metric-reveal',
    name: 'Metric Reveal',
    tagline: 'Editorial KPI & trend curve',
    description: 'Animated retention figure paired with a clipped area chart and live endpoint tracking.',
    category: 'Data & UI',
    duration: 4,
    fps: 60,
    tags: ['Chart', 'SaaS'],
    accent: '#FF6736',
    code: counter,
  },
  {
    id: 'code-type-on',
    name: 'Code Type-On',
    tagline: 'Terminal command & build log',
    description: 'Windowed CLI card with typewriter command entry, blinking cursor and staggered log lines.',
    category: 'Typography',
    duration: 5,
    fps: 30,
    tags: ['Terminal', 'Dev'],
    accent: '#6EE7A8',
    code: terminal,
  },
  {
    id: 'iso-grid',
    name: 'Iso Grid',
    tagline: 'Wave-driven isometric tiles',
    description: 'Radial height waves ripple across a diamond matrix with warm ember illumination.',
    category: 'Abstract',
    duration: 6,
    fps: 60,
    tags: ['Isometric', 'Loop'],
    accent: '#FF6736',
    code: isometric,
  },
  {
    id: 'silk-ribbon',
    name: 'Silk Ribbon',
    tagline: 'Flowing parametric strands',
    description: 'Eighteen phase-shifted sine ribbons weave across the frame in a seamless loop.',
    category: 'Abstract',
    duration: 8,
    fps: 60,
    tags: ['Waves', 'Loop'],
    accent: '#FF6736',
    code: ribbon,
  },
  {
    id: 'film-leader',
    name: 'Film Leader',
    tagline: 'Tactile 3-2-1 cinema countdown',
    description: 'Classic sweeping radar arc, crosshairs and film grain synced to whole seconds.',
    category: 'Motion',
    duration: 3,
    fps: 30,
    tags: ['Cinema', 'Intro'],
    accent: '#FF6736',
    code: countdown,
  },
];

export const DEFAULT_TEMPLATE = TEMPLATES[0];
