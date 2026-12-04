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

// Exact folder vector definitions from attached Group 118.svg (ALL DAY) & Group 119.svg (TRAINING)
export const TEST_BUILD_FOLDERS: TestBuildFolder[] = [
  {
    id: 'all-day',
    name: 'ALL DAY',
    color: '#FF0000',
    svgFile: assetUrl('assets/folders/Group 118.svg'),
    viewBoxWidth: 1400,
    tabX: 0,
    tabWidth: 300,
    tabHeight: 70,
    labelPath:
      'M12.3304 4.87H18.3154L30.6904 37H24.6604L21.6454 28.495H8.82043L5.80543 37H0.00042969L12.3304 4.87ZM15.3454 10.405H15.2104L10.3504 24.22H20.1604L15.3454 10.405ZM33.7501 4.87H39.3751V32.14H55.7101V37H33.7501V4.87ZM59.5899 4.87H65.2149V32.14H81.5499V37H59.5899V4.87ZM97.9542 4.87H111.499C120.004 4.87 125.449 10.9 125.449 20.935C125.449 31.15 120.004 37 111.409 37H97.9542V4.87ZM103.579 32.41H109.339C116.584 32.41 119.824 28.855 119.824 20.935C119.824 14.41 117.709 9.46 109.384 9.46H103.579V32.41ZM139.025 4.87H145.01L157.385 37H151.355L148.34 28.495H135.515L132.5 37H126.695L139.025 4.87ZM142.04 10.405H141.905L137.045 24.22H146.855L142.04 10.405ZM153.415 4.87H159.94L168.445 19.27L176.815 4.87H183.115L171.1 24.4V37H165.475V24.4L153.415 4.87Z',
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
    color: '#11FF00',
    svgFile: assetUrl('assets/folders/Group 119.svg'),
    viewBoxWidth: 1400,
    tabX: 150,
    tabWidth: 300,
    tabHeight: 70,
    labelPath:
      'M150.36 4.87H176.37V9.73H166.155V37H160.53V9.73H150.36V4.87ZM180.095 4.87H195.665C202.1 4.87 206.06 7.885 206.06 13.555C206.06 17.605 204.215 20.44 200.75 21.655V21.745C203.855 22.15 205.52 24.715 205.52 28.63C205.52 32.905 206.15 35.695 207.275 37H201.245C200.66 36.19 200.39 34.75 200.39 32.23C200.39 28.72 199.85 26.47 198.815 25.39C197.78 24.31 196.25 23.77 194.18 23.77H185.72V37H180.095V4.87ZM185.72 19.495H195.08C198.455 19.495 200.435 17.83 200.435 14.365C200.435 11.035 198.815 9.46 195.035 9.46H185.72V19.495ZM220.374 4.87H226.359L238.734 37H232.704L229.689 28.495H216.864L213.849 37H208.044L220.374 4.87ZM223.389 10.405H223.254L218.394 24.22H228.204L223.389 10.405ZM241.794 4.87H247.419V37H241.794V4.87ZM254.093 4.87H260.033L274.703 28.54H274.793V4.87H280.148V37H274.208L259.583 13.375H259.448V37H254.093V4.87ZM286.793 4.87H292.418V37H286.793V4.87ZM299.093 4.87H305.033L319.703 28.54H319.793V4.87H325.148V37H319.208L304.583 13.375H304.448V37H299.093V4.87ZM345.698 4.105C352.583 4.105 358.568 7.75 359.468 15.085H353.978C353.348 10.81 349.523 8.695 345.698 8.695C338.858 8.695 335.933 14.905 335.933 20.935C335.933 27.235 338.813 33.175 345.878 33.175C351.458 33.175 354.563 29.845 354.698 24.355H346.148V20.08H359.828V37H356.228L355.373 33.22C352.628 36.37 349.883 37.765 345.698 37.765C336.113 37.765 330.308 30.07 330.308 20.935C330.308 11.8 336.113 4.105 345.698 4.105Z',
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
];
