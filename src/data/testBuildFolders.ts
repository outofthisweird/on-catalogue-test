export interface CutoutPhoto {
  id: string;
  src: string;
  /** Visible bounding box inside the 1440x1024 Figma spread frame */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Optional accessible label */
  label?: string;
}

export interface QrCodeItem {
  id: string;
  src: string;
  label: string;
  /** Subtle sticker tilt in degrees (matches Figma layout) */
  rotation?: number;
  /** Subtle horizontal stagger offset in 1400px design units */
  offsetX?: number;
}

export interface LookbookPhoto {
  id: string;
  src: string;
  cutouts?: CutoutPhoto[];
  qrCodes?: QrCodeItem[];
}

export interface TestBuildFolder {
  id: string;
  name: string;
  color: string;
  svgFile: string;
  viewBoxWidth: number;
  tabX: number;
  tabWidth: number;
  tabHeight: number;
  /** Height of the top rounded Union SVG cap covering tab + concave fillets + r=32 body shoulders */
  capHeight: number;
  /** Exact rounded Union top-cap SVG path from Figma (viewBox 0 0 1400 86) */
  capPath: string;
  labelPath: string;
  photos: LookbookPhoto[];
}

const assetUrl = (path: string) => `${import.meta.env.BASE_URL}${path.replace(/^\/+/, '')}`;

const createWipPhotos = (prefix: string, count = 5): LookbookPhoto[] =>
  Array.from({ length: count }, (_, idx) => ({
    id: `${prefix}-wip-${idx + 1}`,
    src: assetUrl('assets/wip-sheet.svg'),
  }));

// Exact folder vector definitions from Figma `folders` (Group 118..122.svg)
export const TEST_BUILD_FOLDERS: TestBuildFolder[] = [
  {
    id: 'all-day',
    name: 'ALL DAY',
    color: '#F9BCE3',
    svgFile: assetUrl('assets/folders/Group 118.svg'),
    viewBoxWidth: 1400,
    tabX: 0,
    tabWidth: 300,
    tabHeight: 50,
    capHeight: 86,
    capPath:
      'M280.8 0C287.52 0 290.881 -0.00030458 293.448 1.30762C295.706 2.45808 297.542 4.29394 298.692 6.55176C300 9.1187 300 12.4796 300 19.2002V24.4C300 33.3608 300 37.8413 301.744 41.2638C303.278 44.2744 305.726 46.7221 308.736 48.2561C312.159 50 316.639 50 325.6 50H1368C1379.2 50 1384.8 49.9998 1389.08 52.1797C1392.84 54.0971 1395.9 57.1568 1397.82 60.9199C1400 65.1982 1400 70.799 1400 82V86H0V19.2002C0 12.4796 -0.00030458 9.1187 1.30762 6.55176C2.45808 4.29394 4.29394 2.45808 6.55176 1.30762C9.1187 -0.00030458 12.4796 0 19.2002 0H280.8Z',
    labelPath:
      'M32.015 11.87H38L50.375 44H44.345L41.33 35.495H28.505L25.49 44H19.685L32.015 11.87ZM35.03 17.405H34.895L30.035 31.22H39.845L35.03 17.405ZM53.4347 11.87H59.0597V39.14H75.3946V44H53.4347V11.87ZM79.2745 11.87H84.8995V39.14H101.234V44H79.2745V11.87ZM117.639 11.87H131.184C139.689 11.87 145.134 17.9 145.134 27.935C145.134 38.15 139.689 44 131.094 44H117.639V11.87ZM123.264 39.41H129.024C136.269 39.41 139.509 35.855 139.509 27.935C139.509 21.41 137.394 16.46 129.069 16.46H123.264V39.41ZM158.709 11.87H164.694L177.069 44H171.039L168.024 35.495H155.199L152.184 44H146.379L158.709 11.87ZM161.724 17.405H161.589L156.729 31.22H166.539L161.724 17.405ZM173.099 11.87H179.624L188.129 26.27L196.499 11.87H202.799L190.784 31.4V44H185.159V31.4L173.099 11.87Z',
    photos: [
      { id: 'ad-cover', src: assetUrl('assets/all-day/AD-v4.jpg') },
      {
        id: 'ad-17',
        src: assetUrl('assets/all-day/AD17.M-v3.jpg'),
        cutouts: [
          {
            id: 'ad17-bag',
            src: assetUrl('assets/cutouts/ad17-bag.jpg'),
            x: 567,
            y: 59,
            width: 272,
            height: 364,
            label: 'Club Collective FZ Hoodie (Brook) — detail',
          },
          {
            id: 'ad17-hood',
            src: assetUrl('assets/cutouts/ad17-hood.jpg'),
            x: 295,
            y: 59,
            width: 272,
            height: 364,
            label: 'Club Collective FZ Hoodie (Brook) — hood',
          },
          {
            id: 'ad17-shoes-hang',
            src: assetUrl('assets/cutouts/ad17-shoes-hang.jpg'),
            x: 28,
            y: 337,
            width: 321,
            height: 171,
            label: 'Focus Tech Sweatpants & Cloudmuse',
          },
          {
            id: 'ad17-cloudmuse',
            src: assetUrl('assets/cutouts/ad17-cloudmuse.jpg'),
            x: 0,
            y: 527,
            width: 272,
            height: 361,
            label: 'Cloudmuse (Midnight | Indigo)',
          },
        ],
        qrCodes: [
          {
            id: 'ad17-qr-tshirt',
            src: assetUrl('assets/qr/ad17-tshirt-v2.png'),
            label: 'T-Shirt',
            rotation: -6.4,
            offsetX: -4,
          },
          {
            id: 'ad17-qr-hoodie',
            src: assetUrl('assets/qr/ad17-hoodie-v2.png'),
            label: 'Zip-Up Hoodie',
            rotation: 3.9,
            offsetX: 6,
          },
          {
            id: 'ad17-qr-pants',
            src: assetUrl('assets/qr/ad17-pants-v2.png'),
            label: 'Pants',
            rotation: -2.8,
            offsetX: -2,
          },
          {
            id: 'ad17-qr-shoes',
            src: assetUrl('assets/qr/ad17-shoes-v2.png'),
            label: 'Shoes',
            rotation: 4.9,
            offsetX: 3,
          },
          {
            id: 'ad17-qr-bag',
            src: assetUrl('assets/qr/ad17-bag-v2.png'),
            label: 'Bag',
            rotation: -5.2,
            offsetX: -3,
          },
        ],
      },
      {
        id: 'ad-18',
        src: assetUrl('assets/all-day/AD18.W-v3.jpg'),
        cutouts: [
          {
            id: 'ad18-editorial',
            src: assetUrl('assets/cutouts/ad18-editorial.jpg'),
            x: 364,
            y: 147,
            width: 672,
            height: 451,
            label: 'Club Collective 1/4 Zip (Mallow)',
          },
          {
            id: 'ad18-cloudmuse',
            src: assetUrl('assets/cutouts/ad18-cloudmuse.jpg'),
            x: 1057,
            y: 0,
            width: 330,
            height: 439,
            label: 'Cloudmuse (White | Dew)',
          },
          {
            id: 'ad18-portrait',
            src: assetUrl('assets/cutouts/ad18-portrait.jpg'),
            x: 0,
            y: 525,
            width: 290,
            height: 499,
            label: 'Studio Jacket (Black)',
          },
          {
            id: 'ad18-wide',
            src: assetUrl('assets/cutouts/ad18-wide.jpg'),
            x: 311,
            y: 616,
            width: 192,
            height: 129,
            label: 'ALL DAY 18.W full editorial',
          },
        ],
        qrCodes: [
          {
            id: 'ad18-qr-quarter-zip',
            src: assetUrl('assets/qr/ad18-quarter-zip-v2.png'),
            label: '1/4 Zip',
            rotation: -5.6,
            offsetX: -3,
          },
          {
            id: 'ad18-qr-jacket',
            src: assetUrl('assets/qr/ad18-jacket-v2.png'),
            label: 'Jacket',
            rotation: 4.1,
            offsetX: 5,
          },
          {
            id: 'ad18-qr-pants',
            src: assetUrl('assets/qr/ad18-pants-v2.png'),
            label: 'Pants',
            rotation: -3.2,
            offsetX: -2,
          },
          {
            id: 'ad18-qr-shoes',
            src: assetUrl('assets/qr/ad18-shoes-v2.png'),
            label: 'Shoes',
            rotation: 4.8,
            offsetX: 4,
          },
        ],
      },
      {
        id: 'ad-19',
        src: assetUrl('assets/all-day/AD19.M-v3.jpg'),
        cutouts: [
          {
            id: 'ad19-layering',
            src: assetUrl('assets/cutouts/ad19-layering.jpg'),
            x: 1061,
            y: 38,
            width: 379,
            height: 284,
            label: 'Club Collective-T (Brook) layering',
          },
          {
            id: 'ad19-sneaker',
            src: assetUrl('assets/cutouts/ad19-sneaker.jpg'),
            x: 658,
            y: 104,
            width: 390,
            height: 218,
            label: 'THE ROGER Clubhouse Pro 2 (Wash | Brook)',
          },
        ],
        qrCodes: [
          {
            id: 'ad19-qr-tshirt',
            src: assetUrl('assets/qr/ad19-tshirt-v2.png'),
            label: 'T-Shirt',
            rotation: -5.4,
            offsetX: -3,
          },
          {
            id: 'ad19-qr-shoes',
            src: assetUrl('assets/qr/ad19-shoes-v2.png'),
            label: 'Shoes',
            rotation: 4.2,
            offsetX: 5,
          },
        ],
      },
      {
        id: 'ad-20',
        src: assetUrl('assets/all-day/AD20.W-v3.jpg'),
        cutouts: [
          {
            id: 'ad20-portrait',
            src: assetUrl('assets/cutouts/ad20-portrait.jpg'),
            x: 0,
            y: 0,
            width: 380,
            height: 677,
            label: 'Core Headband & Ruched Lightweight Jacket',
          },
          {
            id: 'ad20-wall',
            src: assetUrl('assets/cutouts/ad20-wall.jpg'),
            x: 501,
            y: 624,
            width: 721,
            height: 336,
            label: 'Ruched Lightweight Jacket (Lynx)',
          },
          {
            id: 'ad20-sneakers',
            src: assetUrl('assets/cutouts/ad20-sneakers.jpg'),
            x: 209,
            y: 708,
            width: 265,
            height: 316,
            label: 'Cloudtilt Moon (Dustrose | Dustrose)',
          },
        ],
        qrCodes: [
          {
            id: 'ad20-qr-headband',
            src: assetUrl('assets/qr/ad20-headband-v2.png'),
            label: 'Headband',
            rotation: -6.0,
            offsetX: -4,
          },
          {
            id: 'ad20-qr-tights',
            src: assetUrl('assets/qr/ad20-tights-v3.png'),
            label: 'Tights',
            rotation: 3.7,
            offsetX: 5,
          },
          {
            id: 'ad20-qr-pants',
            src: assetUrl('assets/qr/ad20-pants-v2.png'),
            label: 'Pants',
            rotation: -3.4,
            offsetX: -2,
          },
          {
            id: 'ad20-qr-shoes',
            src: assetUrl('assets/qr/ad20-shoes-v2.png'),
            label: 'Shoes',
            rotation: 4.6,
            offsetX: 3,
          },
        ],
      },
    ],
  },
  {
    id: 'train',
    name: 'TRAINING',
    color: '#629CA4',
    svgFile: assetUrl('assets/folders/Group 119.svg'),
    viewBoxWidth: 1400,
    tabX: 150,
    tabWidth: 300,
    tabHeight: 50,
    capHeight: 86,
    capPath:
      'M430.8 0C437.52 0 440.881 -0.00030458 443.448 1.30762C445.706 2.45808 447.542 4.29394 448.692 6.55176C450 9.1187 450 12.4796 450 19.2002V24.4C450 33.3608 450 37.8413 451.744 41.2638C453.278 44.2744 455.726 46.7221 458.736 48.2561C462.159 50 466.639 50 475.6 50H1368C1379.2 50 1384.8 49.9998 1389.08 52.1797C1392.84 54.0971 1395.9 57.1568 1397.82 60.9199C1400 65.1982 1400 70.799 1400 82V86H0V82C0 70.799 -0.000181162 65.1982 2.17969 60.9199C4.09714 57.1568 7.15679 54.0971 10.9199 52.1797C15.1982 49.9998 20.799 50 32 50H124.4C133.361 50 137.841 50 141.264 48.2561C144.274 46.7221 146.722 44.2744 148.256 41.2638C150 37.8413 150 33.3608 150 24.4V19.2002C150 12.4796 150 9.1187 151.308 6.55176C152.458 4.29394 154.294 2.45808 156.552 1.30762C159.119 -0.00030458 162.48 0 169.2 0H430.8Z',
    labelPath:
      'M170.36 11.87H196.37V16.73H186.155V44H180.53V16.73H170.36V11.87ZM200.095 11.87H215.665C222.1 11.87 226.06 14.885 226.06 20.555C226.06 24.605 224.215 27.44 220.75 28.655V28.745C223.855 29.15 225.52 31.715 225.52 35.63C225.52 39.905 226.15 42.695 227.275 44H221.245C220.66 43.19 220.39 41.75 220.39 39.23C220.39 35.72 219.85 33.47 218.815 32.39C217.78 31.31 216.25 30.77 214.18 30.77H205.72V44H200.095V11.87ZM205.72 26.495H215.08C218.455 26.495 220.435 24.83 220.435 21.365C220.435 18.035 218.815 16.46 215.035 16.46H205.72V26.495ZM240.374 11.87H246.359L258.734 44H252.704L249.689 35.495H236.864L233.849 44H228.044L240.374 11.87ZM243.389 17.405H243.254L238.394 31.22H248.204L243.389 17.405ZM261.794 11.87H267.419V44H261.794V11.87ZM274.093 11.87H280.033L294.703 35.54H294.793V11.87H300.148V44H294.208L279.583 20.375H279.448V44H274.093V11.87ZM306.794 11.87H312.419V44H306.794V11.87ZM319.093 11.87H325.033L339.703 35.54H339.793V11.87H345.148V44H339.208L324.583 20.375H324.448V44H319.093V11.87ZM365.699 11.105C372.584 11.105 378.569 14.75 379.469 22.085H373.979C373.349 17.81 369.524 15.695 365.699 15.695C358.859 15.695 355.934 21.905 355.934 27.935C355.934 34.235 358.814 40.175 365.879 40.175C371.459 40.175 374.564 36.845 374.699 31.355H366.149V27.08H379.829V44H376.229L375.374 40.22C372.629 43.37 369.884 44.765 365.699 44.765C356.114 44.765 350.309 37.07 350.309 27.935C350.309 18.8 356.114 11.105 365.699 11.105Z',
    photos: [
      { id: 'tr-cover', src: assetUrl('assets/train/TR-v4.jpg') },
      {
        id: 'tr-11',
        src: assetUrl('assets/train/TR11.M-v3.jpg'),
        cutouts: [
          {
            id: 'tr11-bend',
            src: assetUrl('assets/cutouts/tr11-bend.jpg'),
            x: 824,
            y: 264,
            width: 322,
            height: 489,
            label: 'Focus Tech Hoodie & Cloudpulse Pro',
          },
          {
            id: 'tr11-wristband',
            src: assetUrl('assets/cutouts/tr11-wristband.jpg'),
            x: 718,
            y: 564,
            width: 155,
            height: 383,
            label: 'Core Headband & Courtside Wristband',
          },
        ],
        qrCodes: [
          {
            id: 'tr11-qr-headband',
            src: assetUrl('assets/qr/tr11-headband.png'),
            label: 'Headband',
            rotation: -6.2,
            offsetX: -4,
          },
          {
            id: 'tr11-qr-tank-top',
            src: assetUrl('assets/qr/tr11-tank-top.png'),
            label: 'Tank Top',
            rotation: 3.8,
            offsetX: 5,
          },
          {
            id: 'tr11-qr-hoodie',
            src: assetUrl('assets/qr/tr11-hoodie.png'),
            label: 'Hoodie',
            rotation: -2.9,
            offsetX: -2,
          },
          {
            id: 'tr11-qr-shorts',
            src: assetUrl('assets/qr/tr11-shorts.png'),
            label: 'Shorts',
            rotation: 4.7,
            offsetX: 3,
          },
          {
            id: 'tr11-qr-shoes',
            src: assetUrl('assets/qr/tr11-shoes.png'),
            label: 'Shoes',
            rotation: -5.1,
            offsetX: -3,
          },
        ],
      },
      {
        id: 'tr-12',
        src: assetUrl('assets/train/TR12.W-v3.jpg'),
        cutouts: [
          {
            id: 'tr12-hoodie',
            src: assetUrl('assets/cutouts/tr12-hoodie.jpg'),
            x: 785,
            y: 706,
            width: 410,
            height: 224,
            label: 'Club Collective FZ Hoodie (Ember)',
          },
          {
            id: 'tr12-sneaker',
            src: assetUrl('assets/cutouts/tr12-sneaker.jpg'),
            x: 1218,
            y: 706,
            width: 222,
            height: 281,
            label: 'Cloud X 5 & Studio Flared Pants 30"',
          },
        ],
        qrCodes: [
          {
            id: 'tr12-qr-bra',
            src: assetUrl('assets/qr/tr12-bra-v2.png'),
            label: 'Bra',
            rotation: -5.8,
            offsetX: -4,
          },
          {
            id: 'tr12-qr-long-sleeve-top',
            src: assetUrl('assets/qr/tr12-long-sleeve-top.png'),
            label: 'Long-Sleeve Top',
            rotation: 3.9,
            offsetX: 5,
          },
          {
            id: 'tr12-qr-zip-up-hoodie',
            src: assetUrl('assets/qr/tr12-zip-up-hoodie.png'),
            label: 'Zip-Up Hoodie',
            rotation: -3.1,
            offsetX: -2,
          },
          {
            id: 'tr12-qr-pants',
            src: assetUrl('assets/qr/tr12-pants.png'),
            label: 'Pants',
            rotation: 4.5,
            offsetX: 4,
          },
          {
            id: 'tr12-qr-shoes',
            src: assetUrl('assets/qr/tr12-shoes.png'),
            label: 'Shoes',
            rotation: -4.8,
            offsetX: -3,
          },
          {
            id: 'tr12-qr-bag',
            src: assetUrl('assets/qr/tr12-bag.png'),
            label: 'Bag',
            rotation: 3.6,
            offsetX: 3,
          },
        ],
      },
      {
        id: 'tr-13',
        src: assetUrl('assets/train/TR13.W-v3.jpg'),
        cutouts: [
          {
            id: 'tr13-sneaker',
            src: assetUrl('assets/cutouts/tr13-sneaker.jpg'),
            x: 418,
            y: 640,
            width: 557,
            height: 254,
            label: 'Core Run Sock High & Cloudpulse Pro',
          },
          {
            id: 'tr13-bra',
            src: assetUrl('assets/cutouts/tr13-bra.jpg'),
            x: 989,
            y: 709,
            width: 184,
            height: 254,
            label: 'Train Bra (Ember)',
          },
          {
            id: 'tr13-puffer',
            src: assetUrl('assets/cutouts/tr13-puffer.jpg'),
            x: 1187,
            y: 640,
            width: 253,
            height: 254,
            label: 'Ascent Puffer Jacket (Urchin) detail',
          },
        ],
        qrCodes: [
          {
            id: 'tr13-qr-bra',
            src: assetUrl('assets/qr/tr13-bra-v2.png'),
            label: 'Bra',
            rotation: -6.0,
            offsetX: -4,
          },
          {
            id: 'tr13-qr-jacket',
            src: assetUrl('assets/qr/tr13-jacket.png'),
            label: 'Jacket',
            rotation: 4.0,
            offsetX: 5,
          },
          {
            id: 'tr13-qr-tights',
            src: assetUrl('assets/qr/tr13-tights-v2.png'),
            label: 'Tights',
            rotation: -3.0,
            offsetX: -2,
          },
          {
            id: 'tr13-qr-socks',
            src: assetUrl('assets/qr/tr13-socks.png'),
            label: 'Socks',
            rotation: 4.8,
            offsetX: 3,
          },
          {
            id: 'tr13-qr-shoes',
            src: assetUrl('assets/qr/tr13-shoes.png'),
            label: 'Shoes',
            rotation: -5.2,
            offsetX: -3,
          },
        ],
      },
      {
        id: 'tr-14',
        src: assetUrl('assets/train/TR14.W-v3.jpg'),
        cutouts: [
          {
            id: 'tr14-backpack',
            src: assetUrl('assets/cutouts/tr14-backpack.jpg'),
            x: 1058,
            y: 669,
            width: 382,
            height: 234,
            label: 'Speed Pack 18L (Thistle)',
          },
          {
            id: 'tr14-blue-2',
            src: assetUrl('assets/cutouts/tr14-blue-2.jpg'),
            x: 207,
            y: 429,
            width: 191,
            height: 373,
            label: 'TRAINING 14.W side profile',
          },
          {
            id: 'tr14-blue-4',
            src: assetUrl('assets/cutouts/tr14-blue-4.jpg'),
            x: 621,
            y: 429,
            width: 191,
            height: 373,
            label: 'TRAINING 14.W right profile',
          },
          {
            id: 'tr14-blue-1',
            src: assetUrl('assets/cutouts/tr14-blue-1.jpg'),
            x: 0,
            y: 530,
            width: 191,
            height: 373,
            label: 'TRAINING 14.W front view',
          },
          {
            id: 'tr14-blue-3',
            src: assetUrl('assets/cutouts/tr14-blue-3.jpg'),
            x: 414,
            y: 530,
            width: 191,
            height: 373,
            label: 'TRAINING 14.W back view',
          },
        ],
        qrCodes: [
          {
            id: 'tr14-qr-bra',
            src: assetUrl('assets/qr/tr14-bra-v2.png'),
            label: 'Bra',
            rotation: -5.9,
            offsetX: -4,
          },
          {
            id: 'tr14-qr-jacket',
            src: assetUrl('assets/qr/tr14-jacket.png'),
            label: 'Jacket',
            rotation: 3.8,
            offsetX: 5,
          },
          {
            id: 'tr14-qr-pants',
            src: assetUrl('assets/qr/tr14-pants.png'),
            label: 'Pants',
            rotation: -2.8,
            offsetX: -2,
          },
          {
            id: 'tr14-qr-shoes',
            src: assetUrl('assets/qr/tr14-shoes.png'),
            label: 'Shoes',
            rotation: 4.9,
            offsetX: 3,
          },
          {
            id: 'tr14-qr-bag',
            src: assetUrl('assets/qr/tr14-bag.png'),
            label: 'Bag',
            rotation: -5.1,
            offsetX: -3,
          },
        ],
      },
    ],
  },
  {
    id: 'running',
    name: 'RUNNING',
    color: '#73F5AF',
    svgFile: assetUrl('assets/folders/Group 120.svg'),
    viewBoxWidth: 1400,
    tabX: 300,
    tabWidth: 300,
    tabHeight: 50,
    capHeight: 86,
    capPath:
      'M580.8 0C587.52 0 590.881 -0.00030458 593.448 1.30762C595.706 2.45808 597.542 4.29394 598.692 6.55176C600 9.1187 600 12.4796 600 19.2002V24.4C600 33.3608 600 37.8413 601.744 41.2638C603.278 44.2744 605.726 46.7221 608.736 48.2561C612.159 50 616.639 50 625.6 50H1368C1379.2 50 1384.8 49.9998 1389.08 52.1797C1392.84 54.0971 1395.9 57.1568 1397.82 60.9199C1400 65.1982 1400 70.799 1400 82V86H0V82C0 70.799 -0.000181162 65.1982 2.17969 60.9199C4.09714 57.1568 7.15679 54.0971 10.9199 52.1797C15.1982 49.9998 20.799 50 32 50H274.4C283.361 50 287.841 50 291.264 48.2561C294.274 46.7221 296.722 44.2744 298.256 41.2638C300 37.8413 300 33.3608 300 24.4V19.2002C300 12.4796 300 9.1187 301.308 6.55176C302.458 4.29394 304.294 2.45808 306.552 1.30762C309.119 -0.00030458 312.48 0 319.2 0H580.8Z',
    labelPath:
      'M321.42 11.87H336.99C343.425 11.87 347.385 14.885 347.385 20.555C347.385 24.605 345.54 27.44 342.075 28.655V28.745C345.18 29.15 346.845 31.715 346.845 35.63C346.845 39.905 347.475 42.695 348.6 44H342.57C341.985 43.19 341.715 41.75 341.715 39.23C341.715 35.72 341.175 33.47 340.14 32.39C339.105 31.31 337.575 30.77 335.505 30.77H327.045V44H321.42V11.87ZM327.045 26.495H336.405C339.78 26.495 341.76 24.83 341.76 21.365C341.76 18.035 340.14 16.46 336.36 16.46H327.045V26.495ZM352.745 11.87H358.37V30.86C358.37 36.44 359.72 39.905 365.93 39.905C372.05 39.905 373.49 36.575 373.49 30.995V11.87H379.115V32.66C379.115 40.715 373.625 44.765 365.93 44.765C358.28 44.765 352.745 40.67 352.745 32.66V11.87ZM385.355 11.87H391.295L405.965 35.54H406.055V11.87H411.41V44H405.47L390.845 20.375H390.71V44H385.355V11.87ZM417.831 11.87H423.771L438.441 35.54H438.531V11.87H443.886V44H437.946L423.321 20.375H423.186V44H417.831V11.87ZM450.531 11.87H456.156V44H450.531V11.87ZM462.831 11.87H468.771L483.441 35.54H483.531V11.87H488.886V44H482.946L468.321 20.375H468.186V44H462.831V11.87ZM509.436 11.105C516.321 11.105 522.306 14.75 523.206 22.085H517.716C517.086 17.81 513.261 15.695 509.436 15.695C502.596 15.695 499.671 21.905 499.671 27.935C499.671 34.235 502.551 40.175 509.616 40.175C515.196 40.175 518.301 36.845 518.436 31.355H509.886V27.08H523.566V44H519.966L519.111 40.22C516.366 43.37 513.621 44.765 509.436 44.765C499.851 44.765 494.046 37.07 494.046 27.935C494.046 18.8 499.851 11.105 509.436 11.105Z',
    photos: createWipPhotos('run'),
  },
  {
    id: 'tennis',
    name: 'TENNIS',
    color: '#FDFFA7',
    svgFile: assetUrl('assets/folders/Group 121.svg'),
    viewBoxWidth: 1400,
    tabX: 450,
    tabWidth: 300,
    tabHeight: 50,
    capHeight: 86,
    capPath:
      'M730.8 0C737.52 0 740.881 -0.00030458 743.448 1.30762C745.706 2.45808 747.542 4.29394 748.692 6.55176C750 9.1187 750 12.4796 750 19.2002V24.4C750 33.3608 750 37.8413 751.744 41.2638C753.278 44.2744 755.726 46.7221 758.736 48.2561C762.159 50 766.639 50 775.6 50H1368C1379.2 50 1384.8 49.9998 1389.08 52.1797C1392.84 54.0971 1395.9 57.1568 1397.82 60.9199C1400 65.1982 1400 70.799 1400 82V86H0V82C0 70.799 -0.000181162 65.1982 2.17969 60.9199C4.09714 57.1568 7.15679 54.0971 10.9199 52.1797C15.1982 49.9998 20.799 50 32 50H424.4C433.361 50 437.841 50 441.264 48.2561C444.274 46.7221 446.722 44.2744 448.256 41.2638C450 37.8413 450 33.3608 450 24.4V19.2002C450 12.4796 450 9.1187 451.308 6.55176C452.458 4.29394 454.294 2.45808 456.552 1.30762C459.119 -0.00030458 462.48 0 469.2 0H730.8Z',
    labelPath:
      'M470.36 11.87H496.37V16.73H486.155V44H480.53V16.73H470.36V11.87ZM500.095 11.87H523.225V16.73H505.72V25.145H521.92V29.735H505.72V39.14H523.54V44H500.095V11.87ZM528.215 11.87H534.155L548.825 35.54H548.915V11.87H554.27V44H548.33L533.705 20.375H533.57V44H528.215V11.87ZM560.69 11.87H566.63L581.3 35.54H581.39V11.87H586.745V44H580.805L566.18 20.375H566.045V44H560.69V11.87ZM593.391 11.87H599.016V44H593.391V11.87ZM616.94 11.105C623.915 11.105 629.225 14.885 629.27 21.365H623.645V21.32C623.285 17.54 621.035 15.695 616.715 15.695C613.34 15.695 610.82 17.18 610.82 19.88C610.82 21.995 612.17 23.39 614.915 24.11L623.51 26.36C626.255 27.08 630.17 29.69 630.17 34.685C630.17 41.03 624.95 44.765 617.39 44.765C609.335 44.765 604.115 40.67 603.98 33.29H609.605C609.65 37.88 612.845 40.175 617.75 40.175C622.07 40.175 624.545 38.15 624.545 35.315C624.545 33.29 623.555 31.895 621.89 31.355C620.09 30.77 618.695 30.365 612.71 28.835C607.625 27.575 605.195 24.74 605.195 20.555C605.195 14.03 611.09 11.105 616.94 11.105Z',
    photos: createWipPhotos('ten'),
  },
  {
    id: 'outdoor',
    name: 'OUTDOOR',
    color: '#8570F1',
    svgFile: assetUrl('assets/folders/Group 122.svg'),
    viewBoxWidth: 1400,
    tabX: 600,
    tabWidth: 300,
    tabHeight: 50,
    capHeight: 86,
    capPath:
      'M880.8 0C887.52 0 890.881 -0.00030458 893.448 1.30762C895.706 2.45808 897.542 4.29394 898.692 6.55176C900 9.1187 900 12.4796 900 19.2002V24.4C900 33.3608 900 37.8413 901.744 41.2638C903.278 44.2744 905.726 46.7221 908.736 48.2561C912.159 50 916.639 50 925.6 50H1368C1379.2 50 1384.8 49.9998 1389.08 52.1797C1392.84 54.0971 1395.9 57.1568 1397.82 60.9199C1400 65.1982 1400 70.799 1400 82V86H0V82C0 70.799 -0.000181162 65.1982 2.17969 60.9199C4.09714 57.1568 7.15679 54.0971 10.9199 52.1797C15.1982 49.9998 20.799 50 32 50H574.4C583.361 50 587.841 50 591.264 48.2561C594.274 46.7221 596.722 44.2744 598.256 41.2638C600 37.8413 600 33.3608 600 24.4V19.2002C600 12.4796 600 9.1187 601.308 6.55176C602.458 4.29394 604.294 2.45808 606.552 1.30762C609.119 -0.00030458 612.48 0 619.2 0H880.8Z',
    labelPath:
      'M635.1 11.105C644.685 11.105 650.49 18.8 650.49 27.935C650.49 37.16 644.64 44.765 635.1 44.765C625.47 44.765 619.71 37.115 619.71 27.935C619.71 18.8 625.515 11.105 635.1 11.105ZM625.335 27.935C625.335 34.01 628.215 40.175 635.1 40.175C642.03 40.175 644.865 34.055 644.865 27.935C644.865 21.815 641.985 15.695 635.055 15.695C628.125 15.695 625.335 21.86 625.335 27.935ZM655.249 11.87H660.874V30.86C660.874 36.44 662.224 39.905 668.434 39.905C674.554 39.905 675.994 36.575 675.994 30.995V11.87H681.619V32.66C681.619 40.715 676.129 44.765 668.434 44.765C660.784 44.765 655.249 40.67 655.249 32.66V11.87ZM685.025 11.87H711.035V16.73H700.82V44H695.195V16.73H685.025V11.87ZM714.76 11.87H728.305C736.81 11.87 742.255 17.9 742.255 27.935C742.255 38.15 736.81 44 728.215 44H714.76V11.87ZM720.385 39.41H726.145C733.39 39.41 736.63 35.855 736.63 27.935C736.63 21.41 734.515 16.46 726.19 16.46H720.385V39.41ZM760.915 11.105C770.5 11.105 776.305 18.8 776.305 27.935C776.305 37.16 770.455 44.765 760.915 44.765C751.285 44.765 745.525 37.115 745.525 27.935C745.525 18.8 751.33 11.105 760.915 11.105ZM751.15 27.935C751.15 34.01 754.03 40.175 760.915 40.175C767.845 40.175 770.68 34.055 770.68 27.935C770.68 21.815 767.8 15.695 760.87 15.695C753.94 15.695 751.15 21.86 751.15 27.935ZM795.105 11.105C804.69 11.105 810.495 18.8 810.495 27.935C810.495 37.16 804.645 44.765 795.105 44.765C785.475 44.765 779.715 37.115 779.715 27.935C779.715 18.8 785.52 11.105 795.105 11.105ZM785.34 27.935C785.34 34.01 788.22 40.175 795.105 40.175C802.035 40.175 804.87 34.055 804.87 27.935C804.87 21.815 801.99 15.695 795.06 15.695C788.13 15.695 785.34 21.86 785.34 27.935ZM815.614 11.87H831.184C837.619 11.87 841.579 14.885 841.579 20.555C841.579 24.605 839.734 27.44 836.269 28.655V28.745C839.374 29.15 841.039 31.715 841.039 35.63C841.039 39.905 841.669 42.695 842.794 44H836.764C836.179 43.19 835.909 41.75 835.909 39.23C835.909 35.72 835.369 33.47 834.334 32.39C833.299 31.31 831.769 30.77 829.699 30.77H821.239V44H815.614V11.87ZM821.239 26.495H830.599C833.974 26.495 835.954 24.83 835.954 21.365C835.954 18.035 834.334 16.46 830.554 16.46H821.239V26.495Z',
    photos: createWipPhotos('out'),
  },
];
