export interface LookbookPhoto {
  id: string;
  src: string;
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

// Exact folder vector definitions from attached Group 118.svg (ALL DAY) & Group 119.svg (TRAIN)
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
      { id: 'ad-cover', src: assetUrl('assets/all-day/AD.png') },
      { id: 'ad-17', src: assetUrl('assets/all-day/AD17.M.png') },
      { id: 'ad-18', src: assetUrl('assets/all-day/AD18.W.png') },
      { id: 'ad-19', src: assetUrl('assets/all-day/AD19.M.png') },
      { id: 'ad-20', src: assetUrl('assets/all-day/AD20.W.png') },
    ],
  },
  {
    id: 'train',
    name: 'TRAIN',
    color: '#11FF00',
    svgFile: assetUrl('assets/folders/Group 119.svg'),
    viewBoxWidth: 1400,
    tabX: 150,
    tabWidth: 300,
    tabHeight: 70,
    labelPath:
      'M150.36 4.87H176.37V9.73H166.155V37H160.53V9.73H150.36V4.87ZM180.095 4.87H195.665C202.1 4.87 206.06 7.885 206.06 13.555C206.06 17.605 204.215 20.44 200.75 21.655V21.745C203.855 22.15 205.52 24.715 205.52 28.63C205.52 32.905 206.15 35.695 207.275 37H201.245C200.66 36.19 200.39 34.75 200.39 32.23C200.39 28.72 199.85 26.47 198.815 25.39C197.78 24.31 196.25 23.77 194.18 23.77H185.72V37H180.095V4.87ZM185.72 19.495H195.08C198.455 19.495 200.435 17.83 200.435 14.365C200.435 11.035 198.815 9.46 195.035 9.46H185.72V19.495ZM220.374 4.87H226.359L238.734 37H232.704L229.689 28.495H216.864L213.849 37H208.044L220.374 4.87ZM223.389 10.405H223.254L218.394 24.22H228.204L223.389 10.405ZM241.794 4.87H247.419V37H241.794V4.87ZM254.093 4.87H260.033L274.703 28.54H274.793V4.87H280.148V37H274.208L259.583 13.375H259.448V37H254.093V4.87Z',
    photos: [
      { id: 'tr-cover', src: assetUrl('assets/train/TR.png') },
      { id: 'tr-11', src: assetUrl('assets/train/TR11.M.png') },
      { id: 'tr-12', src: assetUrl('assets/train/TR12.W.png') },
      { id: 'tr-13', src: assetUrl('assets/train/TR13.W.png') },
      { id: 'tr-14', src: assetUrl('assets/train/TR14.W.png') },
    ],
  },
];
