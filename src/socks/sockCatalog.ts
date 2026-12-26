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
  variants: SockVariant[];
}

export interface SockCategory {
  id: string;
  ringIndex: number;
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
  'Heather Gray': ['#C5C6C3'],
  'White | Ivory': ['#F5F6F4', '#008B4B'],
  'White | Lime': ['#F2F6C5', '#D7EB73'],
  'White | Glacier': ['#F3F4F6', '#A6AAAE'],
  'Black | Eclipse': ['#17181A', '#4A4D52'],
  'Foxglove | Mallow': ['#DFD3DC', '#998FB0'],
  'Ivory | Flame': ['#F0EFE9', '#1246A6', '#FF4D00'],
  'Zinc | Linen': ['#E7ECAA', '#A39393'],
  'Hare | Brume': ['#EDE5C8', '#BBB7A1', '#76675B'],
  'Latte | Zinea': ['#E8DDC8', '#7D202B', '#392226'],
  'Brook | Storm': ['#D1DFDD', '#456775', '#47776F'],
  'White | Neem': ['#F5F6F4', '#008D72'],
  'Cassis | White': ['#6D385E', '#F4F4F4'],
  'Black | Sphinx': ['#171718', '#8B6232'],
};

const variant = (sku: string, color: string): SockVariant => ({
  sku,
  color,
  image: sockImg(sku),
  swatch: SWATCHES[color] || ['#E5E5E3'],
});

export const SOCK_CATEGORIES: SockCategory[] = [
  {
    id: 'running',
    ringIndex: 3,
    name: 'RUNNING',
    products: [
      {
        id: '2UF1001',
        name: 'Elite Run Sock High',
        cut: 'High',
        priceKRW: 49000,
        variants: [variant('2UF10010924', 'White | Ivory'), variant('2UF10010553', 'Black')],
      },
      {
        id: '2UF1043',
        name: 'Elite Run Sock Mid',
        cut: 'Mid',
        priceKRW: 45000,
        variants: [variant('2UF10430924', 'White | Ivory'), variant('2UF10430553', 'Black')],
      },
      {
        id: '2UG3024',
        name: 'Elite Run Sock High Hyper',
        cut: 'High',
        priceKRW: 59000,
        variants: [variant('2UG30242929', 'White | Lime')],
      },
      {
        id: '2UF1004',
        name: 'Performance Run Sock High',
        cut: 'High',
        priceKRW: 39000,
        variants: [variant('2UF10040813', 'White | Glacier'), variant('2UF10040106', 'Black | Eclipse')],
      },
      {
        id: '2UF1005',
        name: 'Performance Run Sock Mid',
        cut: 'Mid',
        priceKRW: 35000,
        variants: [variant('2UF10050813', 'White | Glacier'), variant('2UF10050106', 'Black | Eclipse')],
      },
      {
        id: '2UF1006',
        name: 'Performance Run Sock Low',
        cut: 'Low',
        priceKRW: 29000,
        variants: [variant('2UF10064947', 'Foxglove | Mallow'), variant('2UF10060106', 'Black | Eclipse')],
      },
      {
        id: '2UG1005',
        name: 'Core Run Sock High 2P',
        cut: 'High',
        priceKRW: 55000,
        variants: [variant('2UG10050069', 'White'), variant('2UG10050553', 'Black')],
      },
      {
        id: '2UF1007',
        name: 'Core Run Sock Mid 2P',
        cut: 'Mid',
        priceKRW: 49000,
        variants: [
          variant('2UF10070069', 'White'),
          variant('2UF10074947', 'Foxglove | Mallow'),
          variant('2UF10070553', 'Black'),
        ],
      },
    ],
  },
  {
    id: 'all-day',
    ringIndex: 2,
    name: 'ALL DAY',
    products: [
      {
        id: '2UF1031',
        name: 'Logo Sock High 3P',
        cut: 'High',
        priceKRW: 39000,
        variants: [
          variant('2UF10310069', 'White'),
          variant('2UF10311732', 'Heather Gray'),
          variant('2UF10314953', 'Hare | Brume'),
          variant('2UF10310255', 'Navy'),
          variant('2UF10310553', 'Black'),
        ],
      },
      {
        id: '2UF1052',
        name: 'Logo Sock Mid 3P',
        cut: 'Mid',
        priceKRW: 39000,
        variants: [
          variant('2UF10520069', 'White'),
          variant('2UF10525057', 'Brook | Storm'),
          variant('2UF10520553', 'Black'),
        ],
      },
      {
        id: '2UF1013',
        name: 'Liquid Logo Sock High 2P',
        cut: 'High',
        priceKRW: 39000,
        variants: [variant('2UF10130849', 'Ivory | Flame'), variant('2UF10134554', 'Zinc | Linen')],
      },
      {
        id: '2UG3041',
        name: 'Logo Sock High 3P',
        cut: 'High',
        priceKRW: 49000,
        variants: [variant('2UG30416206', 'Latte | Zinea')],
      },
    ],
  },
  {
    id: 'trail-outdoor',
    ringIndex: 1,
    name: 'OUTDOOR',
    products: [
      {
        id: '2UF3021',
        name: 'Trail Sock High 2P',
        cut: 'High',
        priceKRW: 55000,
        variants: [variant('2UF30214225', 'Black | Sphinx')],
      },
      {
        id: '2UE3066',
        name: 'Merino Ultra Sock',
        cut: 'Mid',
        priceKRW: 49000,
        variants: [variant('2UE30660553', 'Black')],
      },
      {
        id: '2UG3069',
        name: 'Merino Sock SHG',
        cut: 'High',
        priceKRW: 49000,
        variants: [variant('2UG30690553', 'Black')],
      },
    ],
  },
  {
    id: 'tennis',
    ringIndex: 0,
    name: 'TENNIS',
    products: [
      {
        id: '2UF1035',
        name: 'Court Sock Mid',
        cut: 'Mid',
        priceKRW: 45000,
        variants: [variant('2UF10355294', 'White | Neem'), variant('2UF10355295', 'Cassis | White')],
      },
      {
        id: '2UF1009',
        name: 'Court Sock High',
        cut: 'High',
        priceKRW: 49000,
        variants: [variant('2UF10095295', 'Cassis | White')],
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
