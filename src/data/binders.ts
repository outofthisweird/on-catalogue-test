export interface ColorwayVariant {
  id: string;
  topColorName: string;
  bottomColorName: string;
  bagColorName: string;
  shoeColorName: string;
  topHex: string;
  bottomHex: string;
  accentHex: string;
  shoeHex: string;
}

export interface DetailCrop {
  id: string;
  captionPrefix: string; // e.g. "Club Collective FZ Hoodie"
  colorKey: 'topColorName' | 'bottomColorName' | 'bagColorName' | 'shoeColorName';
  moodBg: string;
  kind: 'bag' | 'hoodie' | 'hoodie-alt' | 'shoe-hang' | 'shoe-hem' | 'fabric' | 'portrait' | 'elevator';
}

export type SheetLayoutType =
  | 'cover'
  | 'ad17-collage'
  | 'ad18-collage'
  | 'ad19-collage'
  | 'ad20-collage';

export interface ZineSheet {
  id: string;
  layout: SheetLayoutType;
  gender?: 'M' | 'W';
  sizeSpec?: [string, string, string]; // TOP - XS, HOODIES - S, PANTS - S
  heightSpec?: string; // 180 / ??
  coverCopy?: {
    leftWord: string;
    rightWord: string;
  };
  heroPalette: {
    bgFrom: string;
    bgTo: string;
    subjectHex: string;
    highlightHex: string;
  };
  heroCaptionPrefix?: string; // e.g. "Track Pack 35L"
  heroCaptionColorKey?: 'topColorName' | 'bottomColorName' | 'bagColorName' | 'shoeColorName';
  cutoutCaptionPrefix?: string; // e.g. "Club Collective-T"
  details?: DetailCrop[];
  colorways?: ColorwayVariant[];
  poses?: Array<'seated' | 'walk' | 'front' | 'hold' | 'side' | 'back' | 'dynamic'>;
}

export interface FolderBinder {
  id: string;
  name: string;
  color: string; // Solid binder tab & cover color
  tabLeftPercent: number;
  tabWidthPercent: number;
  sheets: ZineSheet[];
}

const makeLookSheets = (
  prefix: string,
  coverLeft: string,
  coverRight: string,
  coverBg: [string, string],
  palettes: [ColorwayVariant[], ColorwayVariant[], ColorwayVariant[], ColorwayVariant[]]
): ZineSheet[] => [
  {
    id: `${prefix}-cover`,
    layout: 'cover',
    coverCopy: { leftWord: coverLeft, rightWord: coverRight },
    heroPalette: {
      bgFrom: coverBg[0],
      bgTo: coverBg[1],
      subjectHex: '#D9DDD5',
      highlightHex: '#EFECE3',
    },
  },
  {
    id: `${prefix}-1`,
    layout: 'ad17-collage',
    gender: 'M',
    sizeSpec: ['TOP - XS', 'HOODIES - S', 'PANTS - S'],
    heightSpec: '180 / ??',
    heroPalette: {
      bgFrom: '#D6DFDB',
      bgTo: '#B8C6C0',
      subjectHex: palettes[0][0].topHex,
      highlightHex: palettes[0][0].accentHex,
    },
    heroCaptionPrefix: 'Track Pack 35L',
    heroCaptionColorKey: 'bagColorName',
    cutoutCaptionPrefix: 'Club Collective-T (White)',
    details: [
      { id: `${prefix}-1-d1`, captionPrefix: 'Club Collective FZ Hoodie', colorKey: 'topColorName', moodBg: '#C8C5BE', kind: 'hoodie' },
      { id: `${prefix}-1-d2`, captionPrefix: 'Club Collective FZ Hoodie', colorKey: 'topColorName', moodBg: '#CFCBC3', kind: 'hoodie-alt' },
      { id: `${prefix}-1-d3`, captionPrefix: 'Focus Tech Sweatpants', colorKey: 'bottomColorName', moodBg: '#E4E2DC', kind: 'shoe-hang' },
      { id: `${prefix}-1-d4`, captionPrefix: 'Cloudmuse', colorKey: 'shoeColorName', moodBg: '#5C5248', kind: 'shoe-hem' },
    ],
    poses: ['seated', 'walk', 'front', 'hold'],
    colorways: palettes[0],
  },
  {
    id: `${prefix}-2`,
    layout: 'ad18-collage',
    gender: 'W',
    sizeSpec: ['TOP - S', 'KNIT - XS', 'BOTTOM - S'],
    heightSpec: '168 / ??',
    heroPalette: {
      bgFrom: '#DDD4CD',
      bgTo: '#C3B6AA',
      subjectHex: palettes[1][0].topHex,
      highlightHex: palettes[1][0].accentHex,
    },
    heroCaptionPrefix: 'Studio Knit Zip',
    heroCaptionColorKey: 'bagColorName',
    cutoutCaptionPrefix: 'Focus Long-T',
    details: [
      { id: `${prefix}-2-d1`, captionPrefix: 'Studio Knit Zip', colorKey: 'topColorName', moodBg: '#D4C7BA', kind: 'portrait' },
      { id: `${prefix}-2-d2`, captionPrefix: 'Cloud 6', colorKey: 'shoeColorName', moodBg: '#E6E0D6', kind: 'shoe-hem' },
    ],
    poses: ['side', 'walk', 'back'],
    colorways: palettes[1],
  },
  {
    id: `${prefix}-3`,
    layout: 'ad19-collage',
    gender: 'M',
    sizeSpec: ['SHELL - M', 'TEE - M', 'PANTS - M'],
    heightSpec: '183 / ??',
    heroPalette: {
      bgFrom: '#C2B6A6',
      bgTo: '#978B7D',
      subjectHex: palettes[2][0].topHex,
      highlightHex: palettes[2][0].accentHex,
    },
    heroCaptionPrefix: 'Weather Jacket',
    heroCaptionColorKey: 'topColorName',
    cutoutCaptionPrefix: 'Essential Woven Pant',
    details: [
      { id: `${prefix}-3-d1`, captionPrefix: 'Cloudmonster Void', colorKey: 'shoeColorName', moodBg: '#AEB5BA', kind: 'elevator' },
      { id: `${prefix}-3-d2`, captionPrefix: 'Essential Tee', colorKey: 'bagColorName', moodBg: '#C5C9CC', kind: 'fabric' },
    ],
    poses: ['front', 'side', 'back', 'walk'],
    colorways: palettes[2],
  },
  {
    id: `${prefix}-4`,
    layout: 'ad20-collage',
    gender: 'W',
    sizeSpec: ['ANORAK - S', 'TIGHTS - XS', 'CAP - OS'],
    heightSpec: '172 / ??',
    heroPalette: {
      bgFrom: '#B7A99A',
      bgTo: '#8A7D70',
      subjectHex: palettes[3][0].topHex,
      highlightHex: palettes[3][0].accentHex,
    },
    heroCaptionPrefix: 'Ultra Light Anorak',
    heroCaptionColorKey: 'topColorName',
    cutoutCaptionPrefix: 'Active Legging',
    details: [
      { id: `${prefix}-4-d1`, captionPrefix: 'Cloudsurfer Next', colorKey: 'shoeColorName', moodBg: '#9CA1A6', kind: 'shoe-hang' },
      { id: `${prefix}-4-d2`, captionPrefix: 'Ripstop Shell', colorKey: 'topColorName', moodBg: '#B7BDC3', kind: 'elevator' },
    ],
    poses: ['dynamic', 'walk', 'front', 'side'],
    colorways: palettes[3],
  },
];

export const FOLDERS: FolderBinder[] = [
  {
    id: 'all-day',
    name: 'ALL DAY',
    color: '#FF0000',
    tabLeftPercent: 0,
    tabWidthPercent: 21,
    sheets: makeLookSheets('ad', 'DREAM ON', 'ALL DAY', ['#535B4C', '#242A21'], [
      [
        {
          id: 'brook',
          topColorName: 'Brook',
          bottomColorName: 'Cassis',
          bagColorName: 'Cream',
          shoeColorName: 'Midnight | Indigo',
          topHex: '#A7C3B9',
          bottomHex: '#7A6C4E',
          accentHex: '#ECE8DC',
          shoeHex: '#203E8C',
        },
        {
          id: 'obsidian',
          topColorName: 'Black',
          bottomColorName: 'Chalk',
          bagColorName: 'Stone',
          shoeColorName: 'All Black',
          topHex: '#242628',
          bottomHex: '#D4D0C7',
          accentHex: '#C9C6BE',
          shoeHex: '#18191B',
        },
        {
          id: 'sand',
          topColorName: 'Sand',
          bottomColorName: 'Slate',
          bagColorName: 'Glacier',
          shoeColorName: 'Ivory | Clay',
          topHex: '#D0C2AD',
          bottomHex: '#3B424B',
          accentHex: '#E5ECF0',
          shoeHex: '#C28A6C',
        },
      ],
      [
        {
          id: 'lilac',
          topColorName: 'Lilac',
          bottomColorName: 'Pearl',
          bagColorName: 'Lilac',
          shoeColorName: 'Ivory | Chalk',
          topHex: '#1A1A1C',
          bottomHex: '#E9E5DE',
          accentHex: '#B699BF',
          shoeHex: '#EFECE6',
        },
        {
          id: 'oat',
          topColorName: 'Espresso',
          bottomColorName: 'Oat',
          bagColorName: 'Warm Sand',
          shoeColorName: 'Cocoa | Gum',
          topHex: '#43352D',
          bottomHex: '#DDD3C4',
          accentHex: '#C5B09B',
          shoeHex: '#4A3930',
        },
      ],
      [
        {
          id: 'khaki-mint',
          topColorName: 'Ink | Khaki',
          bottomColorName: 'Eclipse',
          bagColorName: 'Frost Mint',
          shoeColorName: 'Glacier | Mist',
          topHex: '#1E2127',
          bottomHex: '#191B1F',
          accentHex: '#B7D4C8',
          shoeHex: '#CCD4D0',
        },
        {
          id: 'slate-lime',
          topColorName: 'Slate',
          bottomColorName: 'Charcoal',
          bagColorName: 'Limelight',
          shoeColorName: 'White | Lime',
          topHex: '#3F4852',
          bottomHex: '#24282D',
          accentHex: '#D3E859',
          shoeHex: '#E3E7DF',
        },
      ],
      [
        {
          id: 'taupe-blush',
          topColorName: 'Taupe',
          bottomColorName: 'Black',
          bagColorName: 'Rose Blush',
          shoeColorName: 'Rose | Mineral',
          topHex: '#AE9D8D',
          bottomHex: '#18181A',
          accentHex: '#EAABB8',
          shoeHex: '#E8A4B3',
        },
        {
          id: 'frost-cobalt',
          topColorName: 'Frost',
          bottomColorName: 'Graphite',
          bagColorName: 'Cobalt',
          shoeColorName: 'Cobalt | White',
          topHex: '#DFE4E8',
          bottomHex: '#272C33',
          accentHex: '#2E55B8',
          shoeHex: '#2E55B8',
        },
      ],
    ]),
  },
  {
    id: 'train',
    name: 'TRAINING',
    color: '#1BFF00',
    tabLeftPercent: 10.5,
    tabWidthPercent: 21,
    sheets: makeLookSheets('tr', 'MOVE FREE', 'TRAIN', ['#3E4640', '#1C201D'], [
      [
        {
          id: 'magnet',
          topColorName: 'Magnet',
          bottomColorName: 'Black',
          bagColorName: 'Chalk',
          shoeColorName: 'Chalk | Magnet',
          topHex: '#474B50',
          bottomHex: '#1F2124',
          accentHex: '#E5E4DE',
          shoeHex: '#D7D6D0',
        },
        {
          id: 'clay',
          topColorName: 'Warm Clay',
          bottomColorName: 'Carbon',
          bagColorName: 'Ivory',
          shoeColorName: 'Black | Ivory',
          topHex: '#AE8B7F',
          bottomHex: '#1C1D1F',
          accentHex: '#EFEAE5',
          shoeHex: '#252628',
        },
      ],
      [
        {
          id: 'fig',
          topColorName: 'Fig Mist',
          bottomColorName: 'Deep Fig',
          bagColorName: 'Pearl',
          shoeColorName: 'Rose | Pearl',
          topHex: '#A2818F',
          bottomHex: '#7E5E6C',
          accentHex: '#F0EAEB',
          shoeHex: '#E5D5DB',
        },
        {
          id: 'pine',
          topColorName: 'Pine',
          bottomColorName: 'Sand',
          bagColorName: 'Oat',
          shoeColorName: 'Ivory | Pine',
          topHex: '#354D40',
          bottomHex: '#D8CEBF',
          accentHex: '#ECE6DC',
          shoeHex: '#435C4F',
        },
      ],
      [
        {
          id: 'volt-ink',
          topColorName: 'Carbon',
          bottomColorName: 'Black',
          bagColorName: 'Limelight',
          shoeColorName: 'Volt | Black',
          topHex: '#202224',
          bottomHex: '#151618',
          accentHex: '#D4EE4A',
          shoeHex: '#D4EE4A',
        },
        {
          id: 'glacier',
          topColorName: 'Glacier',
          bottomColorName: 'Slate',
          bagColorName: 'White',
          shoeColorName: 'White | Silver',
          topHex: '#DFE5E8',
          bottomHex: '#394149',
          accentHex: '#FFFFFF',
          shoeHex: '#CFD6DA',
        },
      ],
      [
        {
          id: 'oat-stone',
          topColorName: 'Undyed Oat',
          bottomColorName: 'Stone',
          bagColorName: 'Cream',
          shoeColorName: 'Ivory | Sand',
          topHex: '#DFD7CC',
          bottomHex: '#8E857D',
          accentHex: '#F5F2EC',
          shoeHex: '#E7E2DA',
        },
        {
          id: 'plum',
          topColorName: 'Plum',
          bottomColorName: 'Chalk',
          bagColorName: 'Blush',
          shoeColorName: 'White | Rose',
          topHex: '#6E5560',
          bottomHex: '#E6E2DC',
          accentHex: '#D8C7CE',
          shoeHex: '#EAE7E2',
        },
      ],
    ]),
  },
  {
    id: 'running',
    name: 'RUNNING',
    color: '#00D8FF',
    tabLeftPercent: 21,
    tabWidthPercent: 21,
    sheets: makeLookSheets('rn', 'DREAM ON', 'RUNNING', ['#495146', '#212722'], [
      [
        {
          id: 'brook-run',
          topColorName: 'Brook',
          bottomColorName: 'Cassis',
          bagColorName: 'Cream',
          shoeColorName: 'Midnight | Indigo',
          topHex: '#A7C3B9',
          bottomHex: '#7A6C4E',
          accentHex: '#ECE8DC',
          shoeHex: '#203E8C',
        },
        {
          id: 'cobalt-volt',
          topColorName: 'Cobalt',
          bottomColorName: 'Black',
          bagColorName: 'Limelight',
          shoeColorName: 'Volt | White',
          topHex: '#2D598E',
          bottomHex: '#191E24',
          accentHex: '#D8F14C',
          shoeHex: '#D8F14C',
        },
        {
          id: 'flame',
          topColorName: 'Chalk',
          bottomColorName: 'Slate',
          bagColorName: 'Flame',
          shoeColorName: 'Flame | Ivory',
          topHex: '#ECEAE3',
          bottomHex: '#2A3038',
          accentHex: '#E6683C',
          shoeHex: '#E86E43',
        },
      ],
      [
        {
          id: 'apricot',
          topColorName: 'Apricot',
          bottomColorName: 'Deep Slate',
          bagColorName: 'Pearl',
          shoeColorName: 'Coral | Chalk',
          topHex: '#EBA589',
          bottomHex: '#2F3944',
          accentHex: '#F4F1EC',
          shoeHex: '#E89B7E',
        },
        {
          id: 'ice',
          topColorName: 'Ice Mist',
          bottomColorName: 'Ink',
          bagColorName: 'White',
          shoeColorName: 'Ice | White',
          topHex: '#9ABBD3',
          bottomHex: '#181C21',
          accentHex: '#EBF0F4',
          shoeHex: '#C6D7E5',
        },
      ],
      [
        {
          id: 'lumous',
          topColorName: 'Eclipse',
          bottomColorName: 'Black',
          bagColorName: 'Limelight',
          shoeColorName: 'Eclipse | Volt',
          topHex: '#22262B',
          bottomHex: '#17191C',
          accentHex: '#D8EC62',
          shoeHex: '#2D3238',
        },
        {
          id: 'alloy',
          topColorName: 'Alloy',
          bottomColorName: 'Graphite',
          bagColorName: 'Silver',
          shoeColorName: 'Alloy | White',
          topHex: '#A7B0B9',
          bottomHex: '#2B3036',
          accentHex: '#FFFFFF',
          shoeHex: '#CDD3D9',
        },
      ],
      [
        {
          id: 'sky',
          topColorName: 'Sky Blue',
          bottomColorName: 'Midnight',
          bagColorName: 'Glacier',
          shoeColorName: 'Sky | White',
          topHex: '#8EC0E6',
          bottomHex: '#1F2836',
          accentHex: '#F3F6F9',
          shoeHex: '#85B8E0',
        },
        {
          id: 'ivory-volt',
          topColorName: 'Ivory',
          bottomColorName: 'Carbon',
          bagColorName: 'Volt',
          shoeColorName: 'Undyed | Volt',
          topHex: '#EFECE5',
          bottomHex: '#191A1C',
          accentHex: '#D5EB5B',
          shoeHex: '#EAE8E2',
        },
      ],
    ]),
  },
  {
    id: 'tennis',
    name: 'TENNIS',
    color: '#FF0099',
    tabLeftPercent: 31.5,
    tabWidthPercent: 21,
    sheets: makeLookSheets('tn', 'COURT CLUB', 'TENNIS', ['#294037', '#14211C'], [
      [
        {
          id: 'court-white',
          topColorName: 'Optic White',
          bottomColorName: 'Evergreen',
          bagColorName: 'Chalk',
          shoeColorName: 'White | Gum',
          topHex: '#F3F2EE',
          bottomHex: '#25473A',
          accentHex: '#E5E1D8',
          shoeHex: '#F4F3EF',
        },
        {
          id: 'court-navy',
          topColorName: 'Midnight',
          bottomColorName: 'White',
          bagColorName: 'Cobalt',
          shoeColorName: 'White | Navy',
          topHex: '#1E2C45',
          bottomHex: '#F1F0EC',
          accentHex: '#335BB8',
          shoeHex: '#253859',
        },
      ],
      [
        {
          id: 'court-pink',
          topColorName: 'Rose Chalk',
          bottomColorName: 'White',
          bagColorName: 'Blush',
          shoeColorName: 'White | Rose',
          topHex: '#EBB6C3',
          bottomHex: '#F4F3EF',
          accentHex: '#F7E7EB',
          shoeHex: '#E8A5B6',
        },
        {
          id: 'court-mint',
          topColorName: 'Mint',
          bottomColorName: 'Ink',
          bagColorName: 'White',
          shoeColorName: 'White | Mint',
          topHex: '#AED4C5',
          bottomHex: '#1C2229',
          accentHex: '#FFFFFF',
          shoeHex: '#BCE0D2',
        },
      ],
      [
        {
          id: 'roger-pro',
          topColorName: 'Gradient Blue',
          bottomColorName: 'White',
          bagColorName: 'Sand',
          shoeColorName: 'White | Indigo',
          topHex: '#436FB0',
          bottomHex: '#F2F1ED',
          accentHex: '#D8CFC1',
          shoeHex: '#315896',
        },
        {
          id: 'roger-black',
          topColorName: 'Carbon',
          bottomColorName: 'Black',
          bagColorName: 'Lime',
          shoeColorName: 'Black | Lime',
          topHex: '#222427',
          bottomHex: '#17181A',
          accentHex: '#D6F04E',
          shoeHex: '#2A2D30',
        },
      ],
      [
        {
          id: 'clay-court',
          topColorName: 'Terracotta',
          bottomColorName: 'Ivory',
          bagColorName: 'Cream',
          shoeColorName: 'White | Clay',
          topHex: '#C76D4D',
          bottomHex: '#F1EDE6',
          accentHex: '#E8DFD3',
          shoeHex: '#C97557',
        },
        {
          id: 'chalk-forest',
          topColorName: 'Chalk',
          bottomColorName: 'Forest',
          bagColorName: 'Ivory',
          shoeColorName: 'White | Green',
          topHex: '#EFECE5',
          bottomHex: '#274437',
          accentHex: '#D9E0D9',
          shoeHex: '#2F5243',
        },
      ],
    ]),
  },
  {
    id: 'outdoor',
    name: 'OUTDOOR',
    color: '#F5FF00',
    tabLeftPercent: 42,
    tabWidthPercent: 21,
    sheets: makeLookSheets('od', 'SWISS ALPS', 'OUTDOOR', ['#4E533E', '#23261B'], [
      [
        {
          id: 'moss-rust',
          topColorName: 'Alpine Moss',
          bottomColorName: 'Bark',
          bagColorName: 'Sandstone',
          shoeColorName: 'Rust | Olive',
          topHex: '#636B51',
          bottomHex: '#332F2A',
          accentHex: '#E0D6C6',
          shoeHex: '#C97A3E',
        },
        {
          id: 'limestone',
          topColorName: 'Limestone',
          bottomColorName: 'Obsidian',
          bagColorName: 'Fog',
          shoeColorName: 'Stone | Black',
          topHex: '#CBC4B6',
          bottomHex: '#222426',
          accentHex: '#DCD9D2',
          shoeHex: '#948D81',
        },
      ],
      [
        {
          id: 'terracotta',
          topColorName: 'Terracotta',
          bottomColorName: 'Espresso',
          bagColorName: 'Sand',
          shoeColorName: 'Clay | Chalk',
          topHex: '#C17351',
          bottomHex: '#3A342E',
          accentHex: '#E5DACB',
          shoeHex: '#C67B59',
        },
        {
          id: 'pine-oat',
          topColorName: 'Deep Pine',
          bottomColorName: 'Oat',
          bagColorName: 'Cream',
          shoeColorName: 'Pine | Stone',
          topHex: '#3C5648',
          bottomHex: '#D5CBB9',
          accentHex: '#ECE6DA',
          shoeHex: '#4A6355',
        },
      ],
      [
        {
          id: 'bark-olive',
          topColorName: 'Bark',
          bottomColorName: 'Warm Olive',
          bagColorName: 'Sand',
          shoeColorName: 'Moss | Black',
          topHex: '#48453E',
          bottomHex: '#797262',
          accentHex: '#C9BFA9',
          shoeHex: '#4C5044',
        },
        {
          id: 'carbon-chalk',
          topColorName: 'Carbon',
          bottomColorName: 'Limestone',
          bagColorName: 'Ash',
          shoeColorName: 'All Black',
          topHex: '#242527',
          bottomHex: '#D8D4CC',
          accentHex: '#A7A39B',
          shoeHex: '#232425',
        },
      ],
      [
        {
          id: 'lichen',
          topColorName: 'Lichen',
          bottomColorName: 'Ivory',
          bagColorName: 'Sand',
          shoeColorName: 'Sand | Lichen',
          topHex: '#828A7A',
          bottomHex: '#EAE6DD',
          accentHex: '#C5B9A6',
          shoeHex: '#B6AA96',
        },
        {
          id: 'clay-charcoal',
          topColorName: 'Soft Clay',
          bottomColorName: 'Charcoal',
          bagColorName: 'Oat',
          shoeColorName: 'Bark | Clay',
          topHex: '#AB7D6C',
          bottomHex: '#2E2F31',
          accentHex: '#E0D6CE',
          shoeHex: '#3E3C3B',
        },
      ],
    ]),
  },
];
