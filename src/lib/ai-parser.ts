/**
 * [INPUT]: 依赖 src/types/migraine.ts 与 src/lib/constants.ts 的解剖锚点/药箱/诱因词库，以及 clinical-engine 统计结果
 * [OUTPUT]: 导出中文偏头痛口述结构化解析器（内置离线高精准语义引擎 + 可选大模型 API 增强）和 AI 临床洞察周报生成器
 * [POS]: 大模型交互增强核心，实现“说一句话自动填完 3D 部位、深度、痛级、诱因、症状与用药”及复诊洞察摘要
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import {
  ANATOMICAL_PRESETS,
  DEFAULT_RELIEF_METHODS,
  DEFAULT_SYMPTOMS,
  TRIGGER_CATEGORIES,
  getDepthLayer,
} from '@/lib/constants';
import {
  computeFactorCorrelations,
  computeMedicationStats,
  computeMohRisk,
  computePeriodSummary,
  computeZoneHeatmapStats,
} from '@/lib/clinical-engine';
import type {
  AISettings,
  AnatomicalZoneId,
  DailyCheckin,
  MedEfficacy,
  MedicationIntake,
  MedicationItem,
  MigraineEpisode,
  PainPoint3D,
  PainQuality,
} from '@/types/migraine';

export interface ParsedVoiceAttack {
  painLevel?: number;
  painPoints: PainPoint3D[];
  triggers: string[];
  symptoms: string[];
  reliefMethods: string[];
  medications: MedicationIntake[];
  duringPeriod?: boolean;
  startHour?: number;
  startMinute?: number;
  summaryNote: string;
  engineUsed: 'builtin' | 'llm';
}

/* ==================== 内置离线高精准中文偏头痛语义解析器 ==================== */

const ZONE_KEYWORDS: Array<{ zoneId: AnatomicalZoneId; patterns: RegExp[]; forceDeep?: boolean }> = [
  {
    zoneId: 'left_retro_orbital',
    patterns: [/左眼|左眉|左眶|左眼眶|左眼后|左边眼睛/],
    forceDeep: true,
  },
  {
    zoneId: 'right_retro_orbital',
    patterns: [/右眼|右眉|右眶|右眼眶|右眼后|右边眼睛/],
    forceDeep: true,
  },
  {
    zoneId: 'left_temple',
    patterns: [/左太阳穴|左侧太阳穴|左颞|左边头|左侧头|左半边/],
  },
  {
    zoneId: 'right_temple',
    patterns: [/右太阳穴|右侧太阳穴|右颞|右边头|右侧头|右半边/],
  },
  {
    zoneId: 'forehead',
    patterns: [/前额|额头|眉心|印堂/],
  },
  {
    zoneId: 'sinus_cheek',
    patterns: [/鼻窦|鼻梁|面颊|脸颊|颧骨/],
    forceDeep: true,
  },
  {
    zoneId: 'vertex',
    patterns: [/头顶|顶骨|天灵盖/],
  },
  {
    zoneId: 'deep_intracranial',
    patterns: [/颅内|脑子里面|头里面|脑内|全脑|整个脑袋里面/],
    forceDeep: true,
  },
  {
    zoneId: 'left_occipital',
    patterns: [/左后脑|左后枕|左风池/],
  },
  {
    zoneId: 'right_occipital',
    patterns: [/右后脑|右后枕|右风池/],
  },
  {
    zoneId: 'cervical_neck',
    patterns: [/后颈|脖子|颈椎|肩颈/],
  },
];

const TRIGGER_SYNONYMS: Array<[string, RegExp]> = [
  ['熬夜/睡眠不足', /熬夜|没睡好|失眠|睡眠不足|通宵|晚睡/],
  ['睡得过多', /睡太多|赖床|睡过头/],
  ['降温变天', /降温|变天|冷空气|下雨|阴天|骤降/],
  ['气压骤降', /气压|低气压|闷沉/],
  ['吹冷风', /吹风|冷风|着风|受凉/],
  ['空调直吹', /空调/],
  ['洗头未吹干', /洗头|头发没干|没吹干/],
  ['高压焦虑', /压力|焦虑|紧张|加班|生气|情绪/],
  ['咖啡因波动', /咖啡|奶茶|浓茶|戒咖啡/],
  ['饮酒', /喝酒|红酒|啤酒|白酒|酒精/],
  ['麸质食物', /麸质|面食|面包|面条|麦/],
  ['奶酪/巧克力', /奶酪|芝士|巧克力/],
  ['漏餐/饥饿', /没吃|饿|低血糖|漏餐/],
  ['经期相关', /经期|姨妈|月经|例假|生理期/],
  ['强光/闪光', /强光|太阳晒|刺眼|闪光/],
  ['长时间盯屏幕', /盯屏幕|看电脑|看手机太久/],
  ['颈肩僵硬', /落枕|低头|脖子僵|颈肩/],
];

const SYMPTOM_SYNONYMS: Array<[string, RegExp]> = [
  ['畏光', /畏光|怕光|见光难受|光敏感/],
  ['畏声', /畏声|怕吵|声音敏感|怕声音/],
  ['恶心', /恶心|反胃|想吐/],
  ['呕吐', /呕吐|吐了|吐完/],
  ['视觉光环/锯齿闪光', /光环|闪光|锯齿|视野缺损|重影|眼花/],
  ['颈痛僵硬', /颈痛|脖子痛|颈部僵硬/],
  ['眩晕', /头晕|眩晕|天旋地转/],
  ['耳鸣', /耳鸣/],
  ['畏味(气味敏感)', /怕味道|闻不得|气味敏感/],
  ['短暂失语/找词困难', /失语|说不出话|表达困难/],
  ['手麻/拿物不稳', /手麻|掉东西|拿不稳|发麻/],
  ['极度疲倦/脑雾', /脑雾|昏沉|疲惫|没力气/],
];

const RELIEF_SYNONYMS: Array<[string, RegExp]> = [
  ['暗室静卧', /关灯|暗室|躺着|闭眼休息/],
  ['午睡/入睡缓解', /睡觉|午睡|睡了一觉|睡醒/],
  ['头部冷敷/冰袋', /冰敷|冷敷|冰袋/],
  ['颈部热敷', /热敷|暖宝宝/],
  ['头部/太阳穴按摩', /按摩|揉/],
  ['呕吐后缓解', /吐完就舒服|吐后缓解|吐了就好/],
];

function detectQuality(text: string): PainQuality {
  if (/跳痛|搏动|一跳一跳|脉搏/.test(text)) return 'throbbing';
  if (/刺痛|针刺|电击|闪电|扎/.test(text)) return 'stabbing';
  if (/炸裂|爆裂|裂开|放射/.test(text)) return 'explosive';
  if (/闷痛|发沉|紧箍|压迫|箍/.test(text)) return 'pressure';
  return 'dull';
}

function detectPainLevel(text: string): number | undefined {
  const numMatch = text.match(/([1-9]|10)\s*(?:分|级|\/10)/);
  if (numMatch) return Number(numMatch[1]);
  if (/极重|生不如死|炸裂|剧痛|痛死/.test(text)) return 9;
  if (/很痛|很疼|厉害|重度|剧烈/.test(text)) return 7;
  if (/中度|有点难受|挺疼|比较疼/.test(text)) return 5;
  if (/轻微|微微|隐隐|轻度|一点点/.test(text)) return 3;
  return undefined;
}

function detectTime(text: string): { hour?: number; minute?: number } {
  const colon = text.match(/(\d{1,2})\s*[:：点时]\s*(\d{1,2}|半)?/);
  if (!colon) return {};
  let hour = Number(colon[1]);
  const minRaw = colon[2];
  const minute = minRaw === '半' ? 30 : minRaw ? Number(minRaw) : 0;
  if (/下午|晚上|傍晚|夜里/.test(text) && hour < 12) hour += 12;
  if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) {
    return { hour, minute };
  }
  return {};
}

export function parseAttackTextBuiltin(
  text: string,
  cabinet: MedicationItem[],
  customTriggers: string[] = []
): ParsedVoiceAttack {
  const clean = text.trim();
  const painLevel = detectPainLevel(clean);
  const quality = detectQuality(clean);
  const deepCue = /里面|深处|深层|眼球后|眶后|颅内|钻到里面/.test(clean);
  const surfaceCue = /头皮|表层|表面|一摸就痛/.test(clean);

  const painPoints: PainPoint3D[] = [];
  const matchedZones = new Set<AnatomicalZoneId>();

  // 特殊：双侧太阳穴 / 双侧后脑勺
  if (/两侧太阳穴|双侧太阳穴|两边太阳穴/.test(clean)) {
    matchedZones.add('left_temple');
    matchedZones.add('right_temple');
  }
  if (/后脑勺|后枕/.test(clean) && !/左后|右后/.test(clean)) {
    matchedZones.add('left_occipital');
    matchedZones.add('right_occipital');
  }

  for (const item of ZONE_KEYWORDS) {
    if (item.patterns.some((p) => p.test(clean))) {
      matchedZones.add(item.zoneId);
    }
  }

  let idx = 0;
  for (const zId of Array.from(matchedZones)) {
    const preset = ANATOMICAL_PRESETS.find((p) => p.zoneId === zId);
    if (!preset) continue;
    const depth = deepCue
      ? Math.max(preset.defaultDepth, 68)
      : surfaceCue
        ? 14
        : preset.defaultDepth;
    painPoints.push({
      id: `pt-ai-${Date.now()}-${idx}`,
      surfacePos: [...preset.surfacePos],
      normal: [...preset.normal],
      depth,
      depthLayer: getDepthLayer(depth),
      zoneId: preset.zoneId,
      zoneLabel: preset.label,
      intensity: painLevel ?? 6,
      quality,
      isPrimary: idx === 0,
    });
    idx += 1;
  }

  // 诱因匹配（内置同义词 + 全词库 + 自定义诱因）
  const triggers = new Set<string>();
  for (const [label, regex] of TRIGGER_SYNONYMS) {
    if (regex.test(clean)) triggers.add(label);
  }
  const allPresetTriggers = TRIGGER_CATEGORIES.flatMap((g) => g.items).concat(customTriggers);
  for (const t of allPresetTriggers) {
    if (t.length >= 2 && clean.includes(t)) triggers.add(t);
  }

  // 伴随症状匹配
  const symptoms = new Set<string>();
  for (const [label, regex] of SYMPTOM_SYNONYMS) {
    if (regex.test(clean)) symptoms.add(label);
  }
  for (const s of DEFAULT_SYMPTOMS) {
    if (s.length >= 2 && clean.includes(s)) symptoms.add(s);
  }

  // 非药物缓解方式
  const reliefMethods = new Set<string>();
  for (const [label, regex] of RELIEF_SYNONYMS) {
    if (regex.test(clean)) reliefMethods.add(label);
  }
  for (const r of DEFAULT_RELIEF_METHODS) {
    if (r.length >= 2 && clean.includes(r)) reliefMethods.add(r);
  }

  // 药物与药效解析
  const medications: MedicationIntake[] = [];
  let inferredEfficacy: MedEfficacy = 'pending';
  if (/完全不痛|完全好了|基本不疼|全好了/.test(clean)) inferredEfficacy = 'pain_free';
  else if (/明显缓解|减轻|好多了|舒服了|缓解/.test(clean)) inferredEfficacy = 'significant';
  else if (/稍微|略微|一点缓解/.test(clean)) inferredEfficacy = 'partial';
  else if (/没用|无效|效果不明显|不管用/.test(clean)) inferredEfficacy = 'none';

  let reliefMinutes: number | undefined;
  if (/半小时|30分钟/.test(clean)) reliefMinutes = 30;
  else if (/1小时|一小时|60分钟/.test(clean)) reliefMinutes = 60;
  else if (/2小时|两小时/.test(clean)) reliefMinutes = 120;

  for (const med of cabinet) {
    if (!med.isAcute) continue;
    const hit =
      clean.includes(med.name) ||
      (med.genericName && clean.includes(med.genericName.split(' ')[0]));
    if (hit) {
      medications.push({
        id: `med-ai-${Date.now()}-${med.id}`,
        medicationId: med.id,
        name: med.name,
        dose: med.defaultDose,
        category: med.category,
        takenAt: new Date().toISOString(),
        efficacy2h: inferredEfficacy,
        reliefMinutes,
      });
    }
  }

  const time = detectTime(clean);
  const duringPeriod = /经期|姨妈|月经|例假/.test(clean) ? true : undefined;

  return {
    painLevel,
    painPoints,
    triggers: Array.from(triggers),
    symptoms: Array.from(symptoms),
    reliefMethods: Array.from(reliefMethods),
    medications,
    duringPeriod,
    startHour: time.hour,
    startMinute: time.minute,
    summaryNote: clean,
    engineUsed: 'builtin',
  };
}

/* ==================== 可选真大模型增强解析（用户自配 API Key 时启用） ==================== */

export async function parseAttackSmart(
  text: string,
  cabinet: MedicationItem[],
  ai: AISettings,
  customTriggers: string[] = []
): Promise<ParsedVoiceAttack> {
  const fallback = parseAttackTextBuiltin(text, cabinet, customTriggers);
  if (ai.provider === 'builtin' || !ai.apiKey.trim()) {
    return fallback;
  }

  try {
    const zoneList = ANATOMICAL_PRESETS.map((z) => `${z.zoneId}(${z.label})`).join(', ');
    const medList = cabinet.filter((m) => m.isAcute).map((m) => m.name).join(', ');
    const prompt = `你是神经内科偏头痛病历提取助手。请把用户口述提取为严格 JSON（不要 markdown 代码块）：
字段：
- painLevel: 1-10 数字或 null
- zones: 数组，每项 { zoneId: 取自[${zoneList}], depth: 0-100数字(表层15,眼眶鼻窦55,颅内深部85), quality: "throbbing"|"pressure"|"stabbing"|"dull"|"explosive" }
- triggers: 字符串数组
- symptoms: 字符串数组
- reliefMethods: 字符串数组
- medicationNames: 字符串数组（优先匹配：${medList}）
- efficacy2h: "pain_free"|"significant"|"partial"|"none"|"pending"
- duringPeriod: boolean

用户口述：${text}`;

    let rawText = '';

    if (ai.provider === 'gemini') {
      const model = ai.model || 'gemini-2.0-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(ai.apiKey.trim())}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      });
      if (!res.ok) return fallback;
      const data = await res.json();
      rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    } else {
      const base = (ai.baseUrl || 'https://api.deepseek.com/v1').replace(/\/$/, '');
      const res = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ai.apiKey.trim()}`,
        },
        body: JSON.stringify({
          model: ai.model || 'deepseek-chat',
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.1,
        }),
      });
      if (!res.ok) return fallback;
      const data = await res.json();
      rawText = data.choices?.[0]?.message?.content ?? '';
    }

    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return fallback;
    const parsed = JSON.parse(jsonMatch[0]);

    const aiPoints: PainPoint3D[] = Array.isArray(parsed.zones)
      ? parsed.zones
          .map((z: { zoneId?: string; depth?: number; quality?: PainQuality }, idx: number) => {
            const preset = ANATOMICAL_PRESETS.find((p) => p.zoneId === z.zoneId);
            if (!preset) return null;
            const depth = Math.max(0, Math.min(100, Number(z.depth ?? preset.defaultDepth)));
            return {
              id: `pt-llm-${Date.now()}-${idx}`,
              surfacePos: [...preset.surfacePos],
              normal: [...preset.normal],
              depth,
              depthLayer: getDepthLayer(depth),
              zoneId: preset.zoneId,
              zoneLabel: preset.label,
              intensity: Number(parsed.painLevel ?? fallback.painLevel ?? 6),
              quality: z.quality ?? 'throbbing',
              isPrimary: idx === 0,
            } as PainPoint3D;
          })
          .filter(Boolean)
      : [];

    const aiMeds: MedicationIntake[] = Array.isArray(parsed.medicationNames)
      ? parsed.medicationNames.map((name: string, i: number) => {
          const found = cabinet.find((m) => m.name.includes(name) || name.includes(m.name));
          return {
            id: `med-llm-${Date.now()}-${i}`,
            medicationId: found?.id ?? `custom-${name}`,
            name: found?.name ?? name,
            dose: found?.defaultDose ?? '1次',
            category: found?.category ?? 'other',
            takenAt: new Date().toISOString(),
            efficacy2h: parsed.efficacy2h ?? 'pending',
          };
        })
      : [];

    return {
      ...fallback,
      painLevel: typeof parsed.painLevel === 'number' ? parsed.painLevel : fallback.painLevel,
      painPoints: aiPoints.length > 0 ? aiPoints : fallback.painPoints,
      triggers: Array.from(new Set([...fallback.triggers, ...(parsed.triggers ?? [])])),
      symptoms: Array.from(new Set([...fallback.symptoms, ...(parsed.symptoms ?? [])])),
      reliefMethods: Array.from(
        new Set([...fallback.reliefMethods, ...(parsed.reliefMethods ?? [])])
      ),
      medications: aiMeds.length > 0 ? aiMeds : fallback.medications,
      duringPeriod:
        typeof parsed.duringPeriod === 'boolean' ? parsed.duringPeriod : fallback.duringPeriod,
      engineUsed: 'llm',
    };
  } catch {
    return fallback;
  }
}

/* ==================== 临床洞察周报/季报自然语言生成 ==================== */

export function buildClinicalInsightSummary(
  episodes: MigraineEpisode[],
  checkins: DailyCheckin[],
  periodDays: number
): string[] {
  const summary = computePeriodSummary(episodes, checkins, periodDays);
  const moh = computeMohRisk(episodes);
  const factors = computeFactorCorrelations(episodes, checkins);
  const zones = computeZoneHeatmapStats(episodes);
  const meds = computeMedicationStats(episodes);

  const lines: string[] = [];

  if (summary.episodeCount === 0) {
    return ['最近周期内尚无偏头痛发作记录，继续保持规律作息与每日无痛打卡，帮助建立个人基线。'];
  }

  lines.push(
    `近 ${periodDays} 天共记录 ${summary.episodeCount} 次发作（折合月均头痛 ${summary.mhdPer30d} 天，典型偏头痛 ${summary.mmdPer30d} 天），平均痛级 ${summary.avgPain}/10，单次平均持续 ${summary.avgDurationHours || '—'} 小时。`
  );

  if (zones.zones.length > 0) {
    const topZone = zones.zones[0];
    const deepText =
      zones.midPct + zones.deepPct >= 50
        ? `深部/眼眶鼻窦层痛感占比高达 ${zones.midPct + zones.deepPct}%`
        : `以表层痛感为主（${zones.surfacePct}%）`;
    lines.push(
      `3D 空间热力显示最高发部位为「${topZone.zoneLabel}」（占 ${topZone.pct}%，均痛 ${topZone.avgIntensity} 分），整体${deepText}。`
    );
  }

  if (factors.triggers.length > 0) {
    const top2 = factors.triggers
      .slice(0, 2)
      .map((t) => `${t.name}(${t.headacheDayCount}次)`)
      .join('、');
    const protectorNote =
      factors.protectors.length > 0
        ? `；而在坚持「${factors.protectors[0].name}」的日期中，无痛占比达 ${100 - factors.protectors[0].headacheRatePct}%。`
        : '。建议多打几天“今日无痛打卡”以交叉验证真正诱因。';
    lines.push(`高频疑似诱因集中于 ${top2}${protectorNote}`);
  }

  if (meds.length > 0) {
    const best = meds.find((m) => m.evaluatedUses > 0) ?? meds[0];
    lines.push(
      `急性用药以「${best.name}」为主（${best.uses} 次${
        best.evaluatedUses > 0 ? `，2 小时有效缓解率 ${best.reliefRate2hPct}%` : ''
      }）。${moh.warningText}。`
    );
  }

  if (summary.menstrualOverlapCount > 0) {
    lines.push(
      `激素关联提示：有 ${summary.menstrualOverlapCount} 次发作与经期重叠（占比 ${summary.menstrualOverlapPct}%），复诊时可与医生讨论经期前短程预防策略。`
    );
  }

  return lines;
}
