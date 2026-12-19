/**
 * [INPUT]: 无外部模块依赖（纯 TypeScript 领域契约）
 * [OUTPUT]: 导出偏头痛图谱全部核心实体类型（3D 痛点、发作记录、每日无痛/经期/保护打卡、药箱、预防方案、量表、设置与临床统计报告结构）
 * [POS]: types 模块的单一领域数据源，被 lib 临床引擎、storage 持久化层与全部 UI 组件共享
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

/* ==================== 3D 痛点与解剖结构 ==================== */

export type PainQuality = 'throbbing' | 'stabbing' | 'pressure' | 'dull' | 'explosive';

export type DepthLayer = 'surface' | 'mid' | 'deep';

export type AnatomicalZoneId =
  | 'left_retro_orbital'
  | 'right_retro_orbital'
  | 'left_temple'
  | 'right_temple'
  | 'forehead'
  | 'sinus_cheek'
  | 'vertex'
  | 'deep_intracranial'
  | 'left_occipital'
  | 'right_occipital'
  | 'cervical_neck';

export interface PainPoint3D {
  id: string;
  /** 3D 头颅表面归一化锚点坐标（用于旋转与连线） */
  surfacePos: [number, number, number];
  /** 表面外法线方向（用于沿法线向颅内潜入） */
  normal: [number, number, number];
  /** 穿透深度 0(表层头皮) ~ 100(颅内深部/脑干) */
  depth: number;
  depthLayer: DepthLayer;
  zoneId: AnatomicalZoneId;
  zoneLabel: string;
  /** 局部痛感强度 1-10 */
  intensity: number;
  quality: PainQuality;
  /** 是否为首发痛点（用于放射路径可视化） */
  isPrimary?: boolean;
}

/* ==================== 用药与 MOH 临床分类 ==================== */

/**
 * MOH（药物过度使用性头痛）临床大类：
 * - triptan / combination / opioid: ≥10 天/月触发 MOH 红线
 * - nsaid_simple: ≥15 天/月触发 MOH 红线
 * - gepant: CGRP 受体拮抗剂（如瑞美吉泮），目前临床证据显示 MOH 风险极低，单独统计
 * - preventive: 预防性药物，不计入急性 MOH
 */
export type MedicationCategory =
  | 'gepant'
  | 'triptan'
  | 'combination'
  | 'nsaid_simple'
  | 'preventive'
  | 'other';

export interface MedicationItem {
  id: string;
  name: string;
  genericName?: string;
  defaultDose: string;
  category: MedicationCategory;
  isAcute: boolean;
  notes?: string;
}

export type MedEfficacy = 'pending' | 'pain_free' | 'significant' | 'partial' | 'none';

export interface MedicationIntake {
  id: string;
  medicationId: string;
  name: string;
  dose: string;
  category: MedicationCategory;
  takenAt: string; // ISO 时间
  efficacy2h: MedEfficacy;
  reliefMinutes?: number;
}

export type RegimenAction = 'start' | 'increase' | 'decrease' | 'stop';

export interface PreventiveRegimenEvent {
  id: string;
  date: string; // YYYY-MM-DD
  medicationName: string;
  dose: string;
  action: RegimenAction;
  notes?: string;
}

/* ==================== 天气与气压快照 ==================== */

export interface WeatherSnapshot {
  temperatureC: number;
  humidityPct: number;
  pressureHpa: number;
  /** 过去 24 小时气压变化幅（负值代表气压骤降） */
  pressureDelta24h?: number;
  condition: string;
  city?: string;
  capturedAt: string;
}

/* ==================== 发作记录主实体 ==================== */

export type EpisodeStatus = 'ongoing' | 'resolved';

export interface MigraineEpisode {
  id: string;
  /** 日期索引 YYYY-MM-DD（便于日历快速查询） */
  date: string;
  startTime: string; // ISO 字符串
  endTime?: string; // ISO 字符串
  status: EpisodeStatus;
  /** 总体最高 VAS 疼痛等级 1-10 */
  painLevel: number;
  /** 是否为典型偏头痛日（或由临床特征自动推算） */
  isMigraineDay: boolean;
  /** 3D 立体痛点列表（按顺序支持起点 -> 放射路径） */
  painPoints: PainPoint3D[];
  /** 先兆与伴随症状标签 */
  symptoms: string[];
  /** 疑似诱因标签 */
  triggers: string[];
  /** 急性期用药记录 */
  medications: MedicationIntake[];
  /** 非药物缓解方式 */
  reliefMethods: string[];
  /** 自动或手动记录的天气气压快照 */
  weather?: WeatherSnapshot;
  /** 24 小时关键饮食备注（如麸质、咖啡、乳制品） */
  dietNotes?: string;
  /** 补充自由备注或原始语音口述 */
  notes?: string;
  /** 是否处于经期 */
  duringPeriod?: boolean;
  createdAt: string;
  updatedAt: string;
}

/* ==================== 每日无痛 / 保护因子 / 经期打卡 ==================== */

export interface DailyCheckin {
  date: string; // YYYY-MM-DD
  /** 无痛日确认（用于 N1 保护因子对比基线） */
  painFree: boolean;
  /** 经期标记 */
  isPeriodDay: boolean;
  /** 当日保护因子（如规律睡眠、无麸质饮食、运动、充足饮水） */
  protectors: string[];
  /** 当日暴露的潜在诱因（即使没痛也记录，剔除幸存者偏差） */
  exposedTriggers: string[];
  sleepHours?: number;
  stressLevel?: 1 | 2 | 3 | 4 | 5;
  notes?: string;
}

/* ==================== MIDAS & HIT-6 标准临床量表 ==================== */

export interface MidasAssessment {
  id: string;
  date: string;
  /** 近 3 个月 5 道标准题天数答案 */
  answers: [number, number, number, number, number];
  totalScore: number;
  grade: 'I' | 'II' | 'III' | 'IV';
  gradeLabel: string;
}

export interface Hit6Assessment {
  id: string;
  date: string;
  /** 近 4 周 6 道标准题分值（每题 6 / 8 / 10 / 11 / 13） */
  answers: [number, number, number, number, number, number];
  totalScore: number;
  tierLabel: string;
}

/* ==================== 用户配置与主题 ==================== */

export type VisualMode = 'stone' | 'green525';

export interface AISettings {
  provider: 'builtin' | 'openai_compatible' | 'gemini';
  apiKey: string;
  baseUrl: string;
  model: string;
}

export interface UserSettings {
  displayName: string;
  visualMode: VisualMode;
  enableMenstrualTracking: boolean;
  customTriggers: string[];
  customProtectors: string[];
  customSymptoms: string[];
  customReliefs: string[];
  medications: MedicationItem[];
  ai: AISettings;
}

/* ==================== 聚合应用数据快照 ==================== */

export interface MigraineStoreData {
  version: number;
  episodes: MigraineEpisode[];
  checkins: DailyCheckin[];
  regimens: PreventiveRegimenEvent[];
  midasHistory: MidasAssessment[];
  hit6History: Hit6Assessment[];
  settings: UserSettings;
}

/* ==================== 临床分析计算输出 ==================== */

export interface MohRiskSummary {
  monthKey: string;
  triptanComboDays: number;
  nsaidSimpleDays: number;
  gepantDays: number;
  totalAcuteMedDays: number;
  status: 'safe' | 'caution' | 'danger';
  warningText: string;
}

export interface FactorCorrelation {
  name: string;
  kind: 'trigger' | 'protector';
  headacheDayCount: number;
  painFreeDayCount: number;
  headacheRatePct: number;
  impactScore: number; // 正值偏诱发，负值偏保护
}

export interface MedEffectivenessStat {
  name: string;
  category: MedicationCategory;
  uses: number;
  evaluatedUses: number;
  reliefRate2hPct: number;
  painFreeRate2hPct: number;
  avgReliefMinutes: number | null;
}

export interface ZoneHeatmapStat {
  zoneId: AnatomicalZoneId;
  zoneLabel: string;
  count: number;
  avgIntensity: number;
  avgDepth: number;
  pct: number;
}

export interface RegimenComparison {
  event: PreventiveRegimenEvent;
  beforeMhdPer30d: number;
  afterMhdPer30d: number;
  beforeAvgPain: number;
  afterAvgPain: number;
  deltaPct: number;
}
