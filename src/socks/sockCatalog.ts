export interface SockVariant {
  sku: string;
  color: string;
  image: string;
  swatch: string[];
}

export interface SockProduct {
  id: string;
  name: string;
  cut: 'High' | 'Mid' | 'Low';
  priceKRW: number;
  /** Concentric overview/screensaver ring index (0 = innermost, 4 = outermost) */
  ringIndex: number;
  variants: SockVariant[];
}

export interface SockCategory {
  id: string;
  name: string;
  products: SockProduct[];
}

const BASE = import.meta.env.BASE_URL;
const sockImg = (sku: string) => `${BASE}assets/socks/${sku}.png`;

export const SOCK_TAB_ICON_SRC = `${BASE}assets/socks/sock-tab-icon.png`;

const SWATCHES: Record<string, string[]> = {
  'White': ['#F6F6F4'],
  'Black': ['#161618'],
  'Navy': ['#1C2B3F'],
  'Glacier': ['#B8B9B4'],
  'Heather Gray': ['#C5C6C3'],
  'White | Ivory': ['#F5F6F4', '#008B4B'],
  'Camellia | Azalea': ['#DC6672', '#EA3F86'],
  'Black | Eclipse': ['#17181A', '#4A4D52'],
  'Navy | Navy': ['#202837', '#3D485A'],
  'White | Glacier': ['#F3F4F6', '#A6AAAE'],
  'Flurry | Storm': ['#CADAC9', '#4E827F'],
  'Foxglove | Mallow': ['#DFD3DC', '#998FB0'],
  'Camellia | Storm': ['#EE6F7E', '#1F5E64'],
  'Aconite | Endive': ['#E1CE63', '#9278B0'],
  'Latte | Zinea': ['#E8DDC8', '#7D202B', '#392226'],
  'Hare | Brume': ['#EDE5C8', '#BBB7A1', '#76675B'],
  'Brook | Storm': ['#D1DFDD', '#456775', '#47776F'],
  'White | Neem': ['#F5F6F4', '#008D72'],
  'Cassis | White': ['#6D385E', '#F4F4F4'],
};

const variant = (sku: string, color: string): SockVariant => ({
  sku,
  color,
  image: sockImg(sku),
  swatch: SWATCHES[color] || ['#E5E5E3'],
});

/**
 * Sock catalogue synced from Figma section `양말` (node-id=211:2).
 * - Outdoor removed (no products).
 * - Running products ordered strictly by Priority 1 (Elite) -> Priority 2 (Performance) -> Priority 3 (Core).
 * - In overview/screensaver mode, Running priorities 1/2/3 each orbit on their own concentric ring:
 *   ring 4 (outermost): Running Priority 1
 *   ring 3:             Running Priority 2
 *   ring 2:             Running Priority 3
 *   ring 1:             All Day
 *   ring 0 (innermost): Tennis
 */
export const SOCK_RING_COUNT = 5;

export const SOCK_CATEGORIES: SockCategory[] = [
  {
    id: 'running',
    name: 'RUNNING',
    products: [
      // Priority 1 — Elite Run (ring 4)
      {
        id: '2UF1001',
        name: 'Elite Run Sock High',
        cut: 'High',
        priceKRW: 49000,
        ringIndex: 4,
        variants: [
          variant('2UF10010553', 'Black'),
          variant('2UF10010924', 'White | Ivory'),
          variant('2UF10015973', 'Camellia | Azalea'),
        ],
      },
      {
        id: '2UF1043',
        name: 'Elite Run Sock Mid',
        cut: 'Mid',
        priceKRW: 45000,
        ringIndex: 4,
        variants: [
          variant('2UF10430553', 'Black'),
          variant('2UF10430924', 'White | Ivory'),
        ],
      },
      // Priority 2 — Performance Run (ring 3)
      {
        id: '2UF1004',
        name: 'Performance Run Sock High',
        cut: 'High',
        priceKRW: 39000,
        ringIndex: 3,
        variants: [
          variant('2UF10040106', 'Black | Eclipse'),
          variant('2UF10043836', 'Navy | Navy'),
          variant('2UF10040813', 'White | Glacier'),
          variant('2UF10045543', 'Flurry | Storm'),
        ],
      },
      {
        id: '2UF1005',
        name: 'Performance Run Sock Mid',
        cut: 'Mid',
        priceKRW: 35000,
        ringIndex: 3,
        variants: [
          variant('2UF10050106', 'Black | Eclipse'),
          variant('2UF10053836', 'Navy | Navy'),
          variant('2UF10050813', 'White | Glacier'),
          variant('2UF10055543', 'Flurry | Storm'),
        ],
      },
      {
        id: '2UF1006',
        name: 'Performance Run Sock Low',
        cut: 'Low',
        priceKRW: 29000,
        ringIndex: 3,
        variants: [
          variant('2UF10060106', 'Black | Eclipse'),
          variant('2UF10060813', 'White | Glacier'),
          variant('2UF10065543', 'Flurry | Storm'),
        ],
      },
      // Priority 3 — Core Run 2P (ring 2)
      {
        id: '2UG1005',
        name: 'Core Run Sock High 2P',
        cut: 'High',
        priceKRW: 55000,
        ringIndex: 2,
        variants: [
          variant('2UG10050553', 'Black'),
          variant('2UG10050069', 'White'),
          variant('2UG10050561', 'Glacier'),
          variant('2UG10054947', 'Foxglove | Mallow'),
        ],
      },
      {
        id: '2UF1007',
        name: 'Core Run Sock Mid 2P',
        cut: 'Mid',
        priceKRW: 49000,
        ringIndex: 2,
        variants: [
          variant('2UF10070553', 'Black'),
          variant('2UF10070069', 'White'),
        ],
      },
      {
        id: '2UF1008',
        name: 'Core Run Sock Low 2P',
        cut: 'Low',
        priceKRW: 49000,
        ringIndex: 2,
        variants: [
          variant('2UF10080553', 'Black'),
          variant('2UF10080069', 'White'),
        ],
      },
    ],
  },
  {
    id: 'all-day',
    name: 'ALL DAY',
    products: [
      {
        id: '2UF1013',
        name: 'Liquid Logo Sock High 2P',
        cut: 'High',
        priceKRW: 39000,
        ringIndex: 1,
        variants: [
          variant('2UF10134956', 'Camellia | Storm'),
          variant('2UF10134955', 'Aconite | Endive'),
        ],
      },
      {
        id: '2UG3008',
        name: 'LNY 리미티드 에디션',
        cut: 'High',
        priceKRW: 49000,
        ringIndex: 1,
        variants: [variant('2UG30085358', 'Latte | Zinea')],
      },
      {
        id: '2UF1052',
        name: 'Logo Sock Mid 3P',
        cut: 'Mid',
        priceKRW: 39000,
        ringIndex: 1,
        variants: [
          variant('2UF10520553', 'Black'),
          variant('2UF10521732', 'Heather Gray'),
          variant('2UF10520069', 'White'),
          variant('2UF10524953', 'Hare | Brume'),
          variant('2UF10525057', 'Brook | Storm'),
        ],
      },
      {
        id: '2UF1031',
        name: 'Logo Sock High 3P',
        cut: 'High',
        priceKRW: 39000,
        ringIndex: 1,
        variants: [
          variant('2UF10310553', 'Black'),
          variant('2UF10310255', 'Navy'),
          variant('2UF10310069', 'White'),
          variant('2UF10314953', 'Hare | Brume'),
        ],
      },
    ],
  },
  {
    id: 'tennis',
    name: 'TENNIS',
    products: [
      {
        id: '2UF1009',
        name: 'Court Sock High',
        cut: 'High',
        priceKRW: 45000,
        ringIndex: 0,
        variants: [
          variant('2UF10095294', 'White | Neem'),
          variant('2UF10095295', 'Cassis | White'),
        ],
      },
    ],
  },
];

export function swatchBackground(colors: string[]): string {
  if (!colors || colors.length === 0) return '#e5e5e5';
  if (colors.length === 1) return colors[0];
  if (colors.length === 2) {
    return `linear-gradient(135deg, ${colors[0]} 0% 50%, ${colors[1]} 50% 100%)`;
  }
  return `linear-gradient(135deg, ${colors[0]} 0% 34%, ${colors[1]} 34% 67%, ${colors[2]} 67% 100%)`;
}
