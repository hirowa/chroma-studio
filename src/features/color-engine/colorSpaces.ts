import type { ColorSpaceId } from '@/types/grade';

export interface ColorSpaceMeta {
  id: ColorSpaceId;
  label: string;
  group: 'Display' | 'Grading' | 'Sony' | 'ARRI' | 'RED' | 'Canon' | 'Fujifilm' | 'Panasonic' | 'Blackmagic' | 'Other';
  isLog: boolean;
  toLinearSrgb: readonly [
    number, number, number,
    number, number, number,
    number, number, number,
  ];
  fromLinearSrgb: readonly [
    number, number, number,
    number, number, number,
    number, number, number,
  ];
}

const IDENTITY_3X3: readonly [
  number, number, number,
  number, number, number,
  number, number, number,
] = [1, 0, 0, 0, 1, 0, 0, 0, 1];

const P3_TO_SRGB: readonly [
  number, number, number,
  number, number, number,
  number, number, number,
] = [
  1.2249, -0.2247, 0.0,
  -0.0420, 1.0419, 0.0,
  -0.0197, -0.0786, 1.0979,
];

const SRGB_TO_P3: readonly [
  number, number, number,
  number, number, number,
  number, number, number,
] = [
  0.8225, 0.1774, 0.0,
  0.0332, 0.9669, 0.0,
  0.0171, 0.0724, 0.9108,
];

const REC2020_TO_SRGB: readonly [
  number, number, number,
  number, number, number,
  number, number, number,
] = [
  1.6605, -0.5876, -0.0728,
  -0.1246, 1.1329, -0.0083,
  -0.0182, -0.1006, 1.1187,
];

const SRGB_TO_REC2020: readonly [
  number, number, number,
  number, number, number,
  number, number, number,
] = [
  0.6274, 0.3293, 0.0433,
  0.0691, 0.9195, 0.0114,
  0.0164, 0.0880, 0.8956,
];

const AP1_TO_SRGB: readonly [
  number, number, number,
  number, number, number,
  number, number, number,
] = [
  1.70505, -0.62179, -0.08326,
  -0.13026, 1.14080, -0.01055,
  -0.02400, -0.12897, 1.15297,
];

const SRGB_TO_AP1: readonly [
  number, number, number,
  number, number, number,
  number, number, number,
] = [
  0.6131, 0.3395, 0.0474,
  0.0702, 0.9164, 0.0134,
  0.0206, 0.1096, 0.8698,
];

const DWG_TO_SRGB: readonly [
  number, number, number,
  number, number, number,
  number, number, number,
] = [
  1.8422, -0.7031, -0.1391,
  -0.1872, 1.2442, -0.0570,
  -0.0365, -0.1683, 1.2048,
];

const SRGB_TO_DWG: readonly [
  number, number, number,
  number, number, number,
  number, number, number,
] = [
  0.5698, 0.3484, 0.0818,
  0.0883, 0.8588, 0.0529,
  0.0296, 0.1305, 0.8399,
];

const LOGC_TO_SRGB: readonly [
  number, number, number,
  number, number, number,
  number, number, number,
] = [
  1.6175, -0.5373, -0.0802,
  -0.0706, 1.3346, -0.2640,
  -0.0211, -0.2269, 1.2480,
];

const SRGB_TO_LOGC: readonly [
  number, number, number,
  number, number, number,
  number, number, number,
] = [
  0.6383, 0.2966, 0.0651,
  0.0361, 0.7851, 0.1788,
  0.0173, 0.1477, 0.8350,
];

const SGAMUT3CINE_TO_SRGB: readonly [
  number, number, number,
  number, number, number,
  number, number, number,
] = [
  1.8468, -0.5259, -0.3209,
  -0.1444, 1.2912, -0.1468,
  0.0068, -0.1578, 1.1510,
];

const SRGB_TO_SGAMUT3CINE: readonly [
  number, number, number,
  number, number, number,
  number, number, number,
] = [
  0.5666, 0.2588, 0.1746,
  0.0637, 0.8185, 0.1178,
  0.0054, 0.1107, 0.8839,
];

export const COLOR_SPACES: Record<ColorSpaceId, ColorSpaceMeta> = {
  sRGB: {
    id: 'sRGB',
    label: 'sRGB / Standard',
    group: 'Display',
    isLog: false,
    toLinearSrgb: IDENTITY_3X3,
    fromLinearSrgb: IDENTITY_3X3,
  },
  Rec709: {
    id: 'Rec709',
    label: 'Rec.709 (Gamma 2.4)',
    group: 'Display',
    isLog: false,
    toLinearSrgb: IDENTITY_3X3,
    fromLinearSrgb: IDENTITY_3X3,
  },
  DisplayP3: {
    id: 'DisplayP3',
    label: 'Display P3',
    group: 'Display',
    isLog: false,
    toLinearSrgb: P3_TO_SRGB,
    fromLinearSrgb: SRGB_TO_P3,
  },
  Rec2020: {
    id: 'Rec2020',
    label: 'Rec.2020',
    group: 'Display',
    isLog: false,
    toLinearSrgb: REC2020_TO_SRGB,
    fromLinearSrgb: SRGB_TO_REC2020,
  },
  LinearSRGB: {
    id: 'LinearSRGB',
    label: 'Linear sRGB',
    group: 'Display',
    isLog: false,
    toLinearSrgb: IDENTITY_3X3,
    fromLinearSrgb: IDENTITY_3X3,
  },
  ACEScct: {
    id: 'ACEScct',
    label: 'ACEScct (AP1)',
    group: 'Grading',
    isLog: true,
    toLinearSrgb: AP1_TO_SRGB,
    fromLinearSrgb: SRGB_TO_AP1,
  },
  ACEScg: {
    id: 'ACEScg',
    label: 'ACEScg (Linear AP1)',
    group: 'Grading',
    isLog: false,
    toLinearSrgb: AP1_TO_SRGB,
    fromLinearSrgb: SRGB_TO_AP1,
  },
  DaVinciWideGamut: {
    id: 'DaVinciWideGamut',
    label: 'DaVinci Wide Gamut',
    group: 'Grading',
    isLog: true,
    toLinearSrgb: DWG_TO_SRGB,
    fromLinearSrgb: SRGB_TO_DWG,
  },
  SLog3SGamut3Cine: {
    id: 'SLog3SGamut3Cine',
    label: 'Sony S-Log3 / S-Gamut3.Cine',
    group: 'Sony',
    isLog: true,
    toLinearSrgb: SGAMUT3CINE_TO_SRGB,
    fromLinearSrgb: SRGB_TO_SGAMUT3CINE,
  },
  SLog3SGamut3: {
    id: 'SLog3SGamut3',
    label: 'Sony S-Log3 / S-Gamut3',
    group: 'Sony',
    isLog: true,
    toLinearSrgb: REC2020_TO_SRGB,
    fromLinearSrgb: SRGB_TO_REC2020,
  },
  SLog2: {
    id: 'SLog2',
    label: 'Sony S-Log2 / S-Gamut',
    group: 'Sony',
    isLog: true,
    toLinearSrgb: SGAMUT3CINE_TO_SRGB,
    fromLinearSrgb: SRGB_TO_SGAMUT3CINE,
  },
  LogC3: {
    id: 'LogC3',
    label: 'ARRI LogC3 (Alexa Wide)',
    group: 'ARRI',
    isLog: true,
    toLinearSrgb: LOGC_TO_SRGB,
    fromLinearSrgb: SRGB_TO_LOGC,
  },
  LogC4: {
    id: 'LogC4',
    label: 'ARRI LogC4 (REVEAL)',
    group: 'ARRI',
    isLog: true,
    toLinearSrgb: LOGC_TO_SRGB,
    fromLinearSrgb: SRGB_TO_LOGC,
  },
  REDLog3G10: {
    id: 'REDLog3G10',
    label: 'RED Log3G10 / RWG (IPP2)',
    group: 'RED',
    isLog: true,
    toLinearSrgb: REC2020_TO_SRGB,
    fromLinearSrgb: SRGB_TO_REC2020,
  },
  CanonLog2: {
    id: 'CanonLog2',
    label: 'Canon Log 2 / Cinema Gamut',
    group: 'Canon',
    isLog: true,
    toLinearSrgb: REC2020_TO_SRGB,
    fromLinearSrgb: SRGB_TO_REC2020,
  },
  CanonLog3: {
    id: 'CanonLog3',
    label: 'Canon Log 3 / Cinema Gamut',
    group: 'Canon',
    isLog: true,
    toLinearSrgb: REC2020_TO_SRGB,
    fromLinearSrgb: SRGB_TO_REC2020,
  },
  FLog: {
    id: 'FLog',
    label: 'Fujifilm F-Log / Rec.2020',
    group: 'Fujifilm',
    isLog: true,
    toLinearSrgb: REC2020_TO_SRGB,
    fromLinearSrgb: SRGB_TO_REC2020,
  },
  FLog2: {
    id: 'FLog2',
    label: 'Fujifilm F-Log2 / F-Gamut',
    group: 'Fujifilm',
    isLog: true,
    toLinearSrgb: REC2020_TO_SRGB,
    fromLinearSrgb: SRGB_TO_REC2020,
  },
  VLog: {
    id: 'VLog',
    label: 'Panasonic V-Log / V-Gamut',
    group: 'Panasonic',
    isLog: true,
    toLinearSrgb: REC2020_TO_SRGB,
    fromLinearSrgb: SRGB_TO_REC2020,
  },
  BMDFilm: {
    id: 'BMDFilm',
    label: 'Blackmagic Film Gen5',
    group: 'Blackmagic',
    isLog: true,
    toLinearSrgb: [
      1.4820, -0.4120, -0.0700,
      -0.1120, 1.1980, -0.0860,
      -0.0290, -0.1510, 1.1800,
    ],
    fromLinearSrgb: [
      0.6960, 0.2510, 0.0530,
      0.0660, 0.8610, 0.0730,
      0.0260, 0.1160, 0.8580,
    ],
  },
  NLog: {
    id: 'NLog',
    label: 'Nikon N-Log / Rec.2020',
    group: 'Other',
    isLog: true,
    toLinearSrgb: REC2020_TO_SRGB,
    fromLinearSrgb: SRGB_TO_REC2020,
  },
  DLog: {
    id: 'DLog',
    label: 'DJI D-Log / D-Gamut',
    group: 'Other',
    isLog: true,
    toLinearSrgb: REC2020_TO_SRGB,
    fromLinearSrgb: SRGB_TO_REC2020,
  },
  AppleLog: {
    id: 'AppleLog',
    label: 'Apple Log / Rec.2020',
    group: 'Other',
    isLog: true,
    toLinearSrgb: REC2020_TO_SRGB,
    fromLinearSrgb: SRGB_TO_REC2020,
  },
  OMLog400: {
    id: 'OMLog400',
    label: 'OM-LOG400 / BT.2020',
    group: 'Other',
    isLog: true,
    toLinearSrgb: REC2020_TO_SRGB,
    fromLinearSrgb: SRGB_TO_REC2020,
  },
};

export const COLOR_SPACE_LIST: ColorSpaceMeta[] = Object.values(COLOR_SPACES);
export const COLOR_SPACE_GROUPS: ColorSpaceMeta['group'][] = [
  'Display',
  'Grading',
  'Sony',
  'ARRI',
  'RED',
  'Canon',
  'Fujifilm',
  'Panasonic',
  'Blackmagic',
  'Other',
];
