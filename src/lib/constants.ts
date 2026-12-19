/**
 * [INPUT]: 依赖 src/types/migraine.ts 的解剖区、痛质、药物分类与默认配置类型
 * [OUTPUT]: 导出 3D 头部解剖锚点表、VAS 疼痛色阶、分类诱因/保护/症状/缓解库、国内神经内科高频药库、MIDAS/HIT-6 临床题库
 * [POS]: lib 层的静态医学词典与视觉规范常量源，杜绝魔法数字与散落文案
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import type {
  AnatomicalZoneId,
  DepthLayer,
  MedicationCategory,
  MedicationItem,
  PainQuality,
  UserSettings,
} from '@/types/migraine';

/* ==================== 解剖定位预设锚点（手抖兜底 + 3D 坐标反推基准） ==================== */

export interface AnatomicalPreset {
  zoneId: AnatomicalZoneId;
  label: string;
  shortLabel: string;
  surfacePos: [number, number, number];
  normal: [number, number, number];
  defaultDepth: number;
  cameraPos: [number, number, number];
  clinicalHint: string;
}

/**
 * 坐标系约定（与 Head3DScene 头颅网格严格对齐）：
 * +X = 患者右侧（屏幕观察者的左侧，注意解剖学左右对称）
 * -X = 患者左侧（屏幕观察者的右侧）
 * Wait：面向患者时，患者的左眼在画面右侧（+X），右眼在画面左侧（-X）。
 * 为确保患者直觉与医学标注完全一致：
 * 我们将患者自身「左侧」定义为 +X（屏幕右侧，如照镜子？不，按通用医学正视像：患者左=画面右=+X，并在3D界面明确标注“左 / 右”方位牌！）
 */
export const ANATOMICAL_PRESETS: AnatomicalPreset[] = [
  {
    zoneId: 'left_retro_orbital',
    label: '左眼眶后深处',
    shortLabel: '左眼眶深',
    surfacePos: [0.31, -0.02, 0.84],
    normal: [0.32, -0.02, 0.95],
    defaultDepth: 52,
    cameraPos: [1.35, 0.22, 4.15],
    clinicalHint: '典型三叉神经眼支/眶后血管区，常见于偏头痛首发',
  },
  {
    zoneId: 'right_retro_orbital',
    label: '右眼眶后深处',
    shortLabel: '右眼眶深',
    surfacePos: [-0.31, -0.02, 0.84],
    normal: [-0.32, -0.02, 0.95],
    defaultDepth: 52,
    cameraPos: [-1.35, 0.22, 4.15],
    clinicalHint: '典型三叉神经眼支/眶后血管区，常见于偏头痛首发',
  },
  {
    zoneId: 'left_temple',
    label: '左侧太阳穴（颞区）',
    shortLabel: '左太阳穴',
    surfacePos: [0.74, 0.18, 0.22],
    normal: [0.94, 0.16, 0.28],
    defaultDepth: 18,
    cameraPos: [4.15, 0.3, 1.55],
    clinicalHint: '颞浅动脉与颞肌区，搏动性跳痛高频部位',
  },
  {
    zoneId: 'right_temple',
    label: '右侧太阳穴（颞区）',
    shortLabel: '右太阳穴',
    surfacePos: [-0.74, 0.18, 0.22],
    normal: [-0.94, 0.16, 0.28],
    defaultDepth: 18,
    cameraPos: [-4.15, 0.3, 1.55],
    clinicalHint: '颞浅动脉与颞肌区，搏动性跳痛高频部位',
  },
  {
    zoneId: 'forehead',
    label: '前额 / 眉弓区',
    shortLabel: '前额眉心',
    surfacePos: [0.0, 0.44, 0.88],
    normal: [0.0, 0.36, 0.93],
    defaultDepth: 18,
    cameraPos: [0.0, 0.48, 4.35],
    clinicalHint: '额肌与额窦区，紧箍感或沉闷胀痛常见',
  },
  {
    zoneId: 'sinus_cheek',
    label: '鼻窦 / 面颊深部',
    shortLabel: '鼻窦深处',
    surfacePos: [0.27, -0.26, 0.86],
    normal: [0.28, -0.15, 0.95],
    defaultDepth: 46,
    cameraPos: [0.68, -0.1, 4.25],
    clinicalHint: '上颌窦/筛窦区，易伴随气压敏感与面部胀压感',
  },
  {
    zoneId: 'vertex',
    label: '头顶（顶骨区）',
    shortLabel: '头顶',
    surfacePos: [0.0, 1.1, -0.05],
    normal: [0.0, 0.99, 0.05],
    defaultDepth: 24,
    cameraPos: [0.0, 4.35, 1.45],
    clinicalHint: '顶部重压感或全头弥散性疼痛',
  },
  {
    zoneId: 'deep_intracranial',
    label: '颅内深部 / 核心区',
    shortLabel: '颅内深处',
    surfacePos: [0.0, 0.42, 0.65],
    normal: [0.0, 0.45, 0.89],
    defaultDepth: 84,
    cameraPos: [2.6, 0.9, 3.5],
    clinicalHint: '深层脑内胀痛、闷压或难以触及表皮的内部痛感',
  },
  {
    zoneId: 'left_occipital',
    label: '左后枕 / 风池区',
    shortLabel: '左后脑勺',
    surfacePos: [0.39, 0.08, -0.96],
    normal: [0.38, 0.06, -0.92],
    defaultDepth: 22,
    cameraPos: [1.65, 0.2, -4.15],
    clinicalHint: '枕大神经走行区，常与冷风、低头或颈源性头痛相关',
  },
  {
    zoneId: 'right_occipital',
    label: '右后枕 / 风池区',
    shortLabel: '右后脑勺',
    surfacePos: [-0.39, 0.08, -0.96],
    normal: [-0.38, 0.06, -0.92],
    defaultDepth: 22,
    cameraPos: [-1.65, 0.2, -4.15],
    clinicalHint: '枕大神经走行区，常与冷风、低头或颈源性头痛相关',
  },
  {
    zoneId: 'cervical_neck',
    label: '后颈 / 枕颈交界',
    shortLabel: '后颈放射',
    surfacePos: [0.0, -0.78, -0.58],
    normal: [0.0, -0.2, -0.98],
    defaultDepth: 24,
    cameraPos: [0.8, -0.5, -4.15],
    clinicalHint: '颈部僵硬与牵涉痛高发区，常作为偏头痛前驱症状出现',
  },
];

/* ==================== 深度分层与疼痛性质 ==================== */

export function getDepthLayer(depth: number): DepthLayer {
  if (depth < 34) return 'surface';
  if (depth < 68) return 'mid';
  return 'deep';
}

export const DEPTH_LAYER_META: Record<
  DepthLayer,
  { label: string; short: string; anatomy: string }
> = {
  surface: {
    label: '浅表层（头皮 / 肌肉）',
    short: '表层',
    anatomy: '头皮神经末梢、颞肌、枕额肌',
  },
  mid: {
    label: '中深层（眼眶后 / 鼻窦 / 血管）',
    short: '中深层',
    anatomy: '球后间隙、鼻窦腔、脑膜血管区',
  },
  deep: {
    label: '颅内深部（大脑深层 / 脑干）',
    short: '颅内深部',
    anatomy: '颅内深部核团、脑干三叉神经通路',
  },
};

export const PAIN_QUALITY_OPTIONS: Array<{
  id: PainQuality;
  label: string;
  desc: string;
}> = [
  { id: 'throbbing', label: '搏动跳痛', desc: '随脉搏一跳一跳' },
  { id: 'pressure', label: '沉闷紧箍', desc: '发紧、压迫或发沉' },
  { id: 'stabbing', label: '针刺电击', desc: '阵发性尖锐刺痛' },
  { id: 'dull', label: '持续钝痛', desc: '绵绵不绝的深层隐痛' },
  { id: 'explosive', label: '胀裂放射', desc: '剧烈膨胀并向周围扩散' },
];

/* ==================== 疼痛等级色阶（低眩光但阶梯清晰） ==================== */

export interface PainScaleMeta {
  level: number;
  label: string;
  hex: string;
  softBg: string;
  border: string;
  textHex: string;
  clinicalDesc: string;
}

const PAIN_HEX_SCALE: Record<number, string> = {
  1: '#c8dd58',
  2: '#d9cf4c',
  3: '#e5b848',
  4: '#e89643',
  5: '#e2743b',
  6: '#d85838',
  7: '#c43e38',
  8: '#a82b34',
  9: '#851b2d',
  10: '#5f1122',
};

export function getPainMeta(level: number): PainScaleMeta {
  const clamped = Math.max(1, Math.min(10, Math.round(level)));
  const hex = PAIN_HEX_SCALE[clamped];
  if (clamped <= 3) {
    return {
      level: clamped,
      label: '轻度',
      hex,
      softBg: `${hex}38`,
      border: `${hex}88`,
      textHex: '#555c18',
      clinicalDesc: '可察觉不适，基本不影响工作与日常活动',
    };
  }
  if (clamped <= 6) {
    return {
      level: clamped,
      label: '中度',
      hex,
      softBg: `${hex}26`,
      border: `${hex}7a`,
      textHex: '#9c431e',
      clinicalDesc: '明显影响专注力，建议及时干预或服药',
    };
  }
  if (clamped <= 8) {
    return {
      level: clamped,
      label: '重度',
      hex,
      softBg: `${hex}22`,
      border: `${hex}85`,
      textHex: '#962228',
      clinicalDesc: '难以维持正常活动，需暗室静卧并积极止痛',
    };
  }
  return {
    level: clamped,
    label: '极重度',
    hex,
    softBg: `${hex}28`,
    border: `${hex}99`,
    textHex: '#6e1022',
    clinicalDesc: '剧烈失能疼痛，请优先休息并记录用药时间',
  };
}

/* ==================== 诱因库 / 保护因子 / 症状先兆 / 非药物缓解 ==================== */

export const TRIGGER_CATEGORIES: Array<{ group: string; items: string[] }> = [
  {
    group: '气象与环境',
    items: ['气压骤降', '降温变天', '吹冷风', '空调直吹', '闷热空气差', '洗头未吹干', '强光/闪光', '刺鼻气味', '噪音刺激'],
  },
  {
    group: '作息与压力',
    items: ['熬夜/睡眠不足', '睡得过多', '高压焦虑', '周末放松后(撤退)', '长时间盯屏幕', '过度劳累'],
  },
  {
    group: '饮食与代谢',
    items: ['漏餐/饥饿', '饮水不足', '咖啡因波动', '饮酒', '麸质食物', '奶酪/巧克力', '加工腌制食品'],
  },
  {
    group: '生理与身体',
    items: ['经期相关', '颈肩僵硬', '感冒/鼻炎', '剧烈运动'],
  },
];

export const DEFAULT_PROTECTORS: string[] = [
  '规律作息(7-8h)',
  '无麸质饮食',
  '充足饮水',
  '温和有氧运动',
  '午休20-30分钟',
  '远离强光/佩戴防蓝光',
  '颈部拉伸放松',
  '情绪平稳/冥想',
];

export const DEFAULT_SYMPTOMS: string[] = [
  '畏光',
  '畏声',
  '恶心',
  '呕吐',
  '视觉光环/锯齿闪光',
  '颈痛僵硬',
  '眩晕',
  '耳鸣',
  '畏味(气味敏感)',
  '短暂失语/找词困难',
  '手麻/拿物不稳',
  '极度疲倦/脑雾',
  '哈欠连连(前驱)',
];

export const DEFAULT_RELIEF_METHODS: string[] = [
  '暗室静卧',
  '午睡/入睡缓解',
  '头部冷敷/冰袋',
  '颈部热敷',
  '头部/太阳穴按摩',
  '呕吐后缓解',
  '深呼吸放松',
  '喝温水/电解质',
];

/* ==================== 国内神经内科高频药箱 ==================== */

export const DEFAULT_MEDICATIONS: MedicationItem[] = [
  {
    id: 'med-rimegepant',
    name: '瑞美吉泮',
    genericName: '乐泰可 (CGRP拮抗剂)',
    defaultDose: '75mg 口崩片',
    category: 'gepant',
    isAcute: true,
    notes: '急性止痛/按需预防，MOH 风险极低',
  },
  {
    id: 'med-zolmitriptan',
    name: '佐米曲普坦',
    genericName: '曲普坦类',
    defaultDose: '2.5mg',
    category: 'triptan',
    isAcute: true,
    notes: '每月建议 < 10 天',
  },
  {
    id: 'med-rizatriptan',
    name: '利扎曲普坦',
    genericName: '曲普坦类',
    defaultDose: '5mg',
    category: 'triptan',
    isAcute: true,
    notes: '每月建议 < 10 天',
  },
  {
    id: 'med-ibuprofen',
    name: '布洛芬',
    genericName: '单纯 NSAIDs',
    defaultDose: '400mg',
    category: 'nsaid_simple',
    isAcute: true,
    notes: '每月建议 < 15 天',
  },
  {
    id: 'med-saridon',
    name: '散利痛',
    genericName: '复方对乙酰氨基酚片',
    defaultDose: '1片',
    category: 'combination',
    isAcute: true,
    notes: '复方止痛药，每月严格 < 10 天',
  },
  {
    id: 'med-naproxen',
    name: '萘普生',
    genericName: '单纯 NSAIDs',
    defaultDose: '250mg',
    category: 'nsaid_simple',
    isAcute: true,
  },
  {
    id: 'med-valproate',
    name: '丙戊酸钠',
    genericName: '预防性用药',
    defaultDose: '500mg/日',
    category: 'preventive',
    isAcute: false,
  },
  {
    id: 'med-flunarizine',
    name: '氟桂利嗪',
    genericName: '西比灵 (预防性)',
    defaultDose: '5mg 睡前',
    category: 'preventive',
    isAcute: false,
  },
  {
    id: 'med-topiramate',
    name: '托吡酯',
    genericName: '预防性用药',
    defaultDose: '25mg',
    category: 'preventive',
    isAcute: false,
  },
];

export const MEDICATION_CATEGORY_LABEL: Record<MedicationCategory, string> = {
  gepant: '吉泮类 (CGRP)',
  triptan: '曲普坦类 (MOH红线10天)',
  combination: '复方止痛药 (MOH红线10天)',
  nsaid_simple: '单纯解热镇痛 (MOH红线15天)',
  preventive: '预防性治疗',
  other: '其他药物',
};

export const EFFICACY_OPTIONS = [
  { id: 'pain_free', label: '2h 完全无痛', tone: 'emerald' },
  { id: 'significant', label: '明显缓解', tone: 'teal' },
  { id: 'partial', label: '略有减轻', tone: 'amber' },
  { id: 'none', label: '几乎无效', tone: 'rose' },
  { id: 'pending', label: '稍后再评', tone: 'slate' },
] as const;

/* ==================== MIDAS & HIT-6 标准题库 ==================== */

export const MIDAS_QUESTIONS = [
  '过去 3 个月中，您有多少天因头痛未能上班或上学？',
  '过去 3 个月中，您有多少天在工作/学习时因头痛效率下降一半以上？（不含第1题天数）',
  '过去 3 个月中，您有多少天因头痛无法做家务？',
  '过去 3 个月中，您有多少天做家务的效率因头痛下降一半以上？（不含第3题天数）',
  '过去 3 个月中，您有多少天因头痛错过了家庭、社交或休闲活动？',
] as const;

export const HIT6_QUESTIONS = [
  '当您头痛发作时，疼痛有多常达到非常剧烈的程度？',
  '头痛有多常限制您完成日常活动（家务、工作、学习或社交）？',
  '头痛时，您有多常渴望能立刻躺下休息？',
  '过去 4 周内，您有多常因头痛感到过于疲惫而无法工作或处理日常事务？',
  '过去 4 周内，您有多常因头痛感到烦躁或易怒？',
  '过去 4 周内，您有多常因头痛难以集中精力工作或日常活动？',
] as const;

export const HIT6_CHOICES = [
  { label: '从不', score: 6 },
  { label: '很少', score: 8 },
  { label: '有时', score: 10 },
  { label: '经常', score: 11 },
  { label: '总是', score: 13 },
] as const;

/* ==================== 默认用户设置 ==================== */

export const DEFAULT_SETTINGS: UserSettings = {
  displayName: '偏头痛记录者',
  visualMode: 'stone',
  enableMenstrualTracking: true,
  customTriggers: [],
  customProtectors: [],
  customSymptoms: [],
  customReliefs: [],
  medications: DEFAULT_MEDICATIONS,
  ai: {
    provider: 'builtin',
    apiKey: '',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
  },
};
