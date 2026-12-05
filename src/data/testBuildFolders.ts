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
    tabHeight: 70,
    labelPath:
      'M17.015 9.87H23L35.375 42H29.345L26.33 33.495H13.505L10.49 42H4.685L17.015 9.87ZM20.03 15.405H19.895L15.035 29.22H24.845L20.03 15.405ZM38.4347 9.87H44.0597V37.14H60.3946V42H38.4347V9.87ZM64.2745 9.87H69.8995V37.14H86.2345V42H64.2745V9.87ZM102.639 9.87H116.184C124.689 9.87 130.134 15.9 130.134 25.935C130.134 36.15 124.689 42 116.094 42H102.639V9.87ZM108.264 37.41H114.024C121.269 37.41 124.509 33.855 124.509 25.935C124.509 19.41 122.394 14.46 114.069 14.46H108.264V37.41ZM143.709 9.87H149.694L162.069 42H156.039L153.024 33.495H140.199L137.184 42H131.379L143.709 9.87ZM146.724 15.405H146.589L141.729 29.22H151.539L146.724 15.405ZM158.099 9.87H164.624L173.129 24.27L181.499 9.87H187.799L175.784 29.4V42H170.159V29.4L158.099 9.87Z',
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
    tabHeight: 70,
    labelPath:
      'M155.36 9.87H181.37V14.73H171.155V42H165.53V14.73H155.36V9.87ZM185.095 9.87H200.665C207.1 9.87 211.06 12.885 211.06 18.555C211.06 22.605 209.215 25.44 205.75 26.655V26.745C208.855 27.15 210.52 29.715 210.52 33.63C210.52 37.905 211.15 40.695 212.275 42H206.245C205.66 41.19 205.39 39.75 205.39 37.23C205.39 33.72 204.85 31.47 203.815 30.39C202.78 29.31 201.25 28.77 199.18 28.77H190.72V42H185.095V9.87ZM190.72 24.495H200.08C203.455 24.495 205.435 22.83 205.435 19.365C205.435 16.035 203.815 14.46 200.035 14.46H190.72V24.495ZM225.374 9.87H231.359L243.734 42H237.704L234.689 33.495H221.864L218.849 42H213.044L225.374 9.87ZM228.389 15.405H228.254L223.394 29.22H233.204L228.389 15.405ZM246.794 9.87H252.419V42H246.794V9.87ZM259.093 9.87H265.033L279.703 33.54H279.793V9.87H285.148V42H279.208L264.583 18.375H264.448V42H259.093V9.87ZM291.794 9.87H297.419V42H291.794V9.87ZM304.093 9.87H310.033L324.703 33.54H324.793V9.87H330.148V42H324.208L309.583 18.375H309.448V42H304.093V9.87ZM350.699 9.105C357.584 9.105 363.569 12.75 364.469 20.085H358.979C358.349 15.81 354.524 13.695 350.699 13.695C343.859 13.695 340.934 19.905 340.934 25.935C340.934 32.235 343.814 38.175 350.879 38.175C356.459 38.175 359.564 34.845 359.699 29.355H351.149V25.08H364.829V42H361.229L360.374 38.22C357.629 41.37 354.884 42.765 350.699 42.765C341.114 42.765 335.309 35.07 335.309 25.935C335.309 16.8 341.114 9.105 350.699 9.105Z',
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
    tabHeight: 70,
    labelPath:
      'M308.42 9.87H323.99C330.425 9.87 334.385 12.885 334.385 18.555C334.385 22.605 332.54 25.44 329.075 26.655V26.745C332.18 27.15 333.845 29.715 333.845 33.63C333.845 37.905 334.475 40.695 335.6 42H329.57C328.985 41.19 328.715 39.75 328.715 37.23C328.715 33.72 328.175 31.47 327.14 30.39C326.105 29.31 324.575 28.77 322.505 28.77H314.045V42H308.42V9.87ZM314.045 24.495H323.405C326.78 24.495 328.76 22.83 328.76 19.365C328.76 16.035 327.14 14.46 323.36 14.46H314.045V24.495ZM339.745 9.87H345.37V28.86C345.37 34.44 346.72 37.905 352.93 37.905C359.05 37.905 360.49 34.575 360.49 28.995V9.87H366.115V30.66C366.115 38.715 360.625 42.765 352.93 42.765C345.28 42.765 339.745 38.67 339.745 30.66V9.87ZM372.355 9.87H378.295L392.965 33.54H393.055V9.87H398.41V42H392.47L377.845 18.375H377.71V42H372.355V9.87ZM404.831 9.87H410.771L425.441 33.54H425.531V9.87H430.886V42H424.946L410.321 18.375H410.186V42H404.831V9.87ZM437.531 9.87H443.156V42H437.531V9.87ZM449.831 9.87H455.771L470.441 33.54H470.531V9.87H475.886V42H469.946L455.321 18.375H455.186V42H449.831V9.87ZM496.436 9.105C503.321 9.105 509.306 12.75 510.206 20.085H504.716C504.086 15.81 500.261 13.695 496.436 13.695C489.596 13.695 486.671 19.905 486.671 25.935C486.671 32.235 489.551 38.175 496.616 38.175C502.196 38.175 505.301 34.845 505.436 29.355H496.886V25.08H510.566V42H506.966L506.111 38.22C503.366 41.37 500.621 42.765 496.436 42.765C486.851 42.765 481.046 35.07 481.046 25.935C481.046 16.8 486.851 9.105 496.436 9.105Z',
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
    tabHeight: 70,
    labelPath:
      'M455.36 9.87H481.37V14.73H471.155V42H465.53V14.73H455.36V9.87ZM485.095 9.87H508.225V14.73H490.72V23.145H506.92V27.735H490.72V37.14H508.54V42H485.095V9.87ZM513.215 9.87H519.155L533.825 33.54H533.915V9.87H539.27V42H533.33L518.705 18.375H518.57V42H513.215V9.87ZM545.69 9.87H551.63L566.3 33.54H566.39V9.87H571.745V42H565.805L551.18 18.375H551.045V42H545.69V9.87ZM578.391 9.87H584.016V42H578.391V9.87ZM601.94 9.105C608.915 9.105 614.225 12.885 614.27 19.365H608.645V19.32C608.285 15.54 606.035 13.695 601.715 13.695C598.34 13.695 595.82 15.18 595.82 17.88C595.82 19.995 597.17 21.39 599.915 22.11L608.51 24.36C611.255 25.08 615.17 27.69 615.17 32.685C615.17 39.03 609.95 42.765 602.39 42.765C594.335 42.765 589.115 38.67 588.98 31.29H594.605C594.65 35.88 597.845 38.175 602.75 38.175C607.07 38.175 609.545 36.15 609.545 33.315C609.545 31.29 608.555 29.895 606.89 29.355C605.09 28.77 603.695 28.365 597.71 26.835C592.625 25.575 590.195 22.74 590.195 18.555C590.195 12.03 596.09 9.105 601.94 9.105Z',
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
    tabHeight: 70,
    labelPath:
      'M622.1 9.105C631.685 9.105 637.49 16.8 637.49 25.935C637.49 35.16 631.64 42.765 622.1 42.765C612.47 42.765 606.71 35.115 606.71 25.935C606.71 16.8 612.515 9.105 622.1 9.105ZM612.335 25.935C612.335 32.01 615.215 38.175 622.1 38.175C629.03 38.175 631.865 32.055 631.865 25.935C631.865 19.815 628.985 13.695 622.055 13.695C615.125 13.695 612.335 19.86 612.335 25.935ZM642.249 9.87H647.874V28.86C647.874 34.44 649.224 37.905 655.434 37.905C661.554 37.905 662.994 34.575 662.994 28.995V9.87H668.619V30.66C668.619 38.715 663.129 42.765 655.434 42.765C647.784 42.765 642.249 38.67 642.249 30.66V9.87ZM672.025 9.87H698.035V14.73H687.82V42H682.195V14.73H672.025V9.87ZM701.76 9.87H715.305C723.81 9.87 729.255 15.9 729.255 25.935C729.255 36.15 723.81 42 715.215 42H701.76V9.87ZM707.385 37.41H713.145C720.39 37.41 723.63 33.855 723.63 25.935C723.63 19.41 721.515 14.46 713.19 14.46H707.385V37.41ZM747.915 9.105C757.5 9.105 763.305 16.8 763.305 25.935C763.305 35.16 757.455 42.765 747.915 42.765C738.285 42.765 732.525 35.115 732.525 25.935C732.525 16.8 738.33 9.105 747.915 9.105ZM738.15 25.935C738.15 32.01 741.03 38.175 747.915 38.175C754.845 38.175 757.68 32.055 757.68 25.935C757.68 19.815 754.8 13.695 747.87 13.695C740.94 13.695 738.15 19.86 738.15 25.935ZM782.105 9.105C791.69 9.105 797.495 16.8 797.495 25.935C797.495 35.16 791.645 42.765 782.105 42.765C772.475 42.765 766.715 35.115 766.715 25.935C766.715 16.8 772.52 9.105 782.105 9.105ZM772.34 25.935C772.34 32.01 775.22 38.175 782.105 38.175C789.035 38.175 791.87 32.055 791.87 25.935C791.87 19.815 788.99 13.695 782.06 13.695C775.13 13.695 772.34 19.86 772.34 25.935ZM802.614 9.87H818.184C824.619 9.87 828.579 12.885 828.579 18.555C828.579 22.605 826.734 25.44 823.269 26.655V26.745C826.374 27.15 828.039 29.715 828.039 33.63C828.039 37.905 828.669 40.695 829.794 42H823.764C823.179 41.19 822.909 39.75 822.909 37.23C822.909 33.72 822.369 31.47 821.334 30.39C820.299 29.31 818.769 28.77 816.699 28.77H808.239V42H802.614V9.87ZM808.239 24.495H817.599C820.974 24.495 822.954 22.83 822.954 19.365C822.954 16.035 821.334 14.46 817.554 14.46H808.239V24.495Z',
    photos: createWipPhotos('out'),
  },
];
