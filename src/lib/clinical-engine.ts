/**
 * [INPUT]: 依赖 src/types/migraine.ts 的领域模型与 src/lib/constants.ts 的解剖/分级规范
 * [OUTPUT]: 导出临床统计引擎：MHD/MMD、MOH 红线监测、2小时药效分析、诱因vs保护因子关联、3D 区域热点统计、预防药调药前后对比、经期重叠分析、MIDAS/HIT-6 计算
 * [POS]: 核心医学计算大脑，为分析页、首页警示胶囊与医生复诊 PDF 报告提供统一的循证统计指标
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import type {
  DailyCheckin,
  FactorCorrelation,
  Hit6Assessment,
  MedEffectivenessStat,
  MidasAssessment,
  MigraineEpisode,
  MohRiskSummary,
  PreventiveRegimenEvent,
  RegimenComparison,
  ZoneHeatmapStat,
} from '@/types/migraine';

/* ==================== 日期与持续时长工具 ==================== */

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function getEpisodeDurationHours(ep: MigraineEpisode): number {
  const start = new Date(ep.startTime).getTime();
  const end = ep.endTime ? new Date(ep.endTime).getTime() : Date.now();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 0;
  return Math.min(72, Math.round(((end - start) / 3600000) * 10) / 10);
}

/**
 * 临床规定：一次连续跨天的发作，覆盖的每个自然日均计入头痛日（Headache Day）
 */
export function expandEpisodeDates(ep: MigraineEpisode): string[] {
  const dates = new Set<string>([ep.date]);
  if (ep.endTime) {
    const start = new Date(ep.startTime);
    const end = new Date(ep.endTime);
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && end > start) {
      const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
      const endDay = new Date(end.getFullYear(), end.getMonth(), end.getDate());
      let guard = 0;
      while (cursor <= endDay && guard < 10) {
        dates.add(formatDateKey(cursor));
        cursor.setDate(cursor.getDate() + 1);
        guard += 1;
      }
    }
  }
  return Array.from(dates);
}

/**
 * 根据 ICHD-3 核心特征自动判断是否为典型偏头痛日（搏动痛/单侧/中重度/畏光畏声/恶心呕吐/先兆）
 */
export function inferMigraineDay(ep: Pick<MigraineEpisode, 'painLevel' | 'symptoms' | 'painPoints'>): boolean {
  const hasMigraineSymptom = ep.symptoms.some((s) =>
    ['畏光', '畏声', '恶心', '呕吐', '视觉光环/锯齿闪光'].includes(s)
  );
  const hasThrobbing = ep.painPoints.some((p) => p.quality === 'throbbing');
  return ep.painLevel >= 4 && (hasMigraineSymptom || hasThrobbing);
}

/* ==================== 周期窗口过滤与核心临床指标 ==================== */

export function filterEpisodesByDays(episodes: MigraineEpisode[], days: number): MigraineEpisode[] {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  const cutoffKey = formatDateKey(cutoff);
  return episodes.filter((ep) => ep.date >= cutoffKey);
}

export interface PeriodClinicalSummary {
  periodDays: number;
  episodeCount: number;
  headacheDays: number;
  migraineDays: number;
  mhdPer30d: number;
  mmdPer30d: number;
  avgPain: number;
  maxPain: number;
  avgDurationHours: number;
  severeDays: number; // VAS >= 7
  menstrualOverlapCount: number;
  menstrualOverlapPct: number;
}

export function computePeriodSummary(
  episodes: MigraineEpisode[],
  checkins: DailyCheckin[],
  periodDays: number
): PeriodClinicalSummary {
  const scoped = filterEpisodesByDays(episodes, periodDays);
  const headacheDateSet = new Set<string>();
  const migraineDateSet = new Set<string>();
  const severeDateSet = new Set<string>();

  for (const ep of scoped) {
    const days = expandEpisodeDates(ep);
    for (const d of days) {
      headacheDateSet.add(d);
      if (ep.isMigraineDay) migraineDateSet.add(d);
      if (ep.painLevel >= 7) severeDateSet.add(d);
    }
  }

  const periodDateSet = new Set(
    checkins.filter((c) => c.isPeriodDay).map((c) => c.date)
  );
  const menstrualOverlapCount = scoped.filter(
    (ep) => ep.duringPeriod || periodDateSet.has(ep.date)
  ).length;

  const avgPain =
    scoped.length > 0
      ? Math.round((scoped.reduce((sum, e) => sum + e.painLevel, 0) / scoped.length) * 10) / 10
      : 0;
  const maxPain = scoped.reduce((max, e) => Math.max(max, e.painLevel), 0);
  const durations = scoped.map(getEpisodeDurationHours).filter((h) => h > 0);
  const avgDurationHours =
    durations.length > 0
      ? Math.round((durations.reduce((s, h) => s + h, 0) / durations.length) * 10) / 10
      : 0;

  const scale = periodDays > 0 ? 30 / periodDays : 1;

  return {
    periodDays,
    episodeCount: scoped.length,
    headacheDays: headacheDateSet.size,
    migraineDays: migraineDateSet.size,
    mhdPer30d: Math.round(headacheDateSet.size * scale * 10) / 10,
    mmdPer30d: Math.round(migraineDateSet.size * scale * 10) / 10,
    avgPain,
    maxPain,
    avgDurationHours,
    severeDays: severeDateSet.size,
    menstrualOverlapCount,
    menstrualOverlapPct:
      scoped.length > 0 ? Math.round((menstrualOverlapCount / scoped.length) * 100) : 0,
  };
}

/* ==================== MOH（药物过度使用性头痛）红线监测 ==================== */

export function computeMohRisk(episodes: MigraineEpisode[], monthKey?: string): MohRiskSummary {
  const targetMonth = monthKey ?? formatDateKey(new Date()).slice(0, 7);
  const triptanComboDates = new Set<string>();
  const nsaidSimpleDates = new Set<string>();
  const gepantDates = new Set<string>();
  const anyAcuteDates = new Set<string>();

  for (const ep of episodes) {
    if (getMonthKey(ep.date) !== targetMonth) continue;
    for (const med of ep.medications) {
      if (med.category === 'preventive') continue;
      anyAcuteDates.add(ep.date);
      if (med.category === 'triptan' || med.category === 'combination') {
        triptanComboDates.add(ep.date);
      } else if (med.category === 'nsaid_simple') {
        nsaidSimpleDates.add(ep.date);
      } else if (med.category === 'gepant') {
        gepantDates.add(ep.date);
      }
    }
  }

  const triptanComboDays = triptanComboDates.size;
  const nsaidSimpleDays = nsaidSimpleDates.size;
  const gepantDays = gepantDates.size;
  const totalAcuteMedDays = anyAcuteDates.size;

  let status: MohRiskSummary['status'] = 'safe';
  let warningText = '本月急性止痛药频次处于安全范围';

  if (triptanComboDays >= 10 || nsaidSimpleDays >= 15) {
    status = 'danger';
    warningText =
      triptanComboDays >= 10
        ? `MOH 高风险警告：曲普坦/复方止痛药已用 ${triptanComboDays} 天（临床红线 ≥10天/月），建议尽快复诊评估预防治疗`
        : `MOH 高风险警告：单纯解热镇痛药已用 ${nsaidSimpleDays} 天（临床红线 ≥15天/月），需警惕药物过度使用性头痛`;
  } else if (triptanComboDays >= 7 || nsaidSimpleDays >= 11) {
    status = 'caution';
    warningText = `接近 MOH 警戒线：曲普坦/复方已用 ${triptanComboDays}/10 天，单纯 NSAIDs 已用 ${nsaidSimpleDays}/15 天`;
  } else if (gepantDays > 0 && triptanComboDays === 0 && nsaidSimpleDays === 0) {
    warningText = `本月急性期主要使用吉泮类（${gepantDays} 天），MOH 风险极低，保持观察`;
  }

  return {
    monthKey: targetMonth,
    triptanComboDays,
    nsaidSimpleDays,
    gepantDays,
    totalAcuteMedDays,
    status,
    warningText,
  };
}

/* ==================== 急性药物 2 小时疗效统计 ==================== */

export function computeMedicationStats(episodes: MigraineEpisode[]): MedEffectivenessStat[] {
  const map = new Map<
    string,
    {
      category: MedEffectivenessStat['category'];
      uses: number;
      evaluatedUses: number;
      reliefCount: number;
      painFreeCount: number;
      minutes: number[];
    }
  >();

  for (const ep of episodes) {
    for (const med of ep.medications) {
      if (med.category === 'preventive') continue;
      const entry = map.get(med.name) ?? {
        category: med.category,
        uses: 0,
        evaluatedUses: 0,
        reliefCount: 0,
        painFreeCount: 0,
        minutes: [],
      };
      entry.uses += 1;
      if (med.efficacy2h !== 'pending') {
        entry.evaluatedUses += 1;
        if (med.efficacy2h === 'pain_free') {
          entry.painFreeCount += 1;
          entry.reliefCount += 1;
        } else if (med.efficacy2h === 'significant') {
          entry.reliefCount += 1;
        }
      }
      if (typeof med.reliefMinutes === 'number' && med.reliefMinutes > 0) {
        entry.minutes.push(med.reliefMinutes);
      }
      map.set(med.name, entry);
    }
  }

  return Array.from(map.entries())
    .map(([name, s]) => ({
      name,
      category: s.category,
      uses: s.uses,
      evaluatedUses: s.evaluatedUses,
      reliefRate2hPct:
        s.evaluatedUses > 0 ? Math.round((s.reliefCount / s.evaluatedUses) * 100) : 0,
      painFreeRate2hPct:
        s.evaluatedUses > 0 ? Math.round((s.painFreeCount / s.evaluatedUses) * 100) : 0,
      avgReliefMinutes:
        s.minutes.length > 0
          ? Math.round(s.minutes.reduce((a, b) => a + b, 0) / s.minutes.length)
          : null,
    }))
    .sort((a, b) => b.uses - a.uses);
}

/* ==================== 诱因 vs 保护因子双向关联引擎（N1-Headache 范式） ==================== */

export function computeFactorCorrelations(
  episodes: MigraineEpisode[],
  checkins: DailyCheckin[]
): { triggers: FactorCorrelation[]; protectors: FactorCorrelation[] } {
  const headacheDates = new Set(episodes.map((e) => e.date));
  const triggerStats = new Map<string, { hd: number; pf: number }>();
  const protectorStats = new Map<string, { hd: number; pf: number }>();

  for (const ep of episodes) {
    for (const t of ep.triggers) {
      const cur = triggerStats.get(t) ?? { hd: 0, pf: 0 };
      cur.hd += 1;
      triggerStats.set(t, cur);
    }
  }

  for (const c of checkins) {
    const isHeadache = headacheDates.has(c.date) || !c.painFree;
    for (const t of c.exposedTriggers) {
      if (isHeadache) continue; // 已在 episodes 中计入
      const cur = triggerStats.get(t) ?? { hd: 0, pf: 0 };
      cur.pf += 1;
      triggerStats.set(t, cur);
    }
    for (const p of c.protectors) {
      const cur = protectorStats.get(p) ?? { hd: 0, pf: 0 };
      if (isHeadache) cur.hd += 1;
      else cur.pf += 1;
      protectorStats.set(p, cur);
    }
  }

  const triggers: FactorCorrelation[] = Array.from(triggerStats.entries())
    .map(([name, s]) => {
      const total = s.hd + s.pf;
      const rate = total > 0 ? Math.round((s.hd / total) * 100) : 0;
      return {
        name,
        kind: 'trigger' as const,
        headacheDayCount: s.hd,
        painFreeDayCount: s.pf,
        headacheRatePct: rate,
        impactScore: Math.round(s.hd * (rate / 100) * 10) / 10,
      };
    })
    .sort((a, b) => b.impactScore - a.impactScore || b.headacheDayCount - a.headacheDayCount);

  const protectors: FactorCorrelation[] = Array.from(protectorStats.entries())
    .map(([name, s]) => {
      const total = s.hd + s.pf;
      const painFreeRate = total > 0 ? Math.round((s.pf / total) * 100) : 0;
      return {
        name,
        kind: 'protector' as const,
        headacheDayCount: s.hd,
        painFreeDayCount: s.pf,
        headacheRatePct: 100 - painFreeRate,
        impactScore: -Math.round(s.pf * (painFreeRate / 100) * 10) / 10,
      };
    })
    .sort((a, b) => a.impactScore - b.impactScore);

  return { triggers, protectors };
}

/* ==================== 3D 累积痛点热点与浅表/深部占比统计 ==================== */

export function computeZoneHeatmapStats(episodes: MigraineEpisode[]): {
  zones: ZoneHeatmapStat[];
  surfacePct: number;
  midPct: number;
  deepPct: number;
  totalPoints: number;
} {
  const allPoints = episodes.flatMap((ep) => ep.painPoints);
  if (allPoints.length === 0) {
    return { zones: [], surfacePct: 0, midPct: 0, deepPct: 0, totalPoints: 0 };
  }

  const map = new Map<
    string,
    { zoneId: ZoneHeatmapStat['zoneId']; label: string; count: number; painSum: number; depthSum: number }
  >();

  let surface = 0;
  let mid = 0;
  let deep = 0;

  for (const pt of allPoints) {
    if (pt.depthLayer === 'surface') surface += 1;
    else if (pt.depthLayer === 'mid') mid += 1;
    else deep += 1;

    const cur = map.get(pt.zoneId) ?? {
      zoneId: pt.zoneId,
      label: pt.zoneLabel,
      count: 0,
      painSum: 0,
      depthSum: 0,
    };
    cur.count += 1;
    cur.painSum += pt.intensity;
    cur.depthSum += pt.depth;
    map.set(pt.zoneId, cur);
  }

  const total = allPoints.length;
  const zones: ZoneHeatmapStat[] = Array.from(map.values())
    .map((z) => ({
      zoneId: z.zoneId,
      zoneLabel: z.label,
      count: z.count,
      avgIntensity: Math.round((z.painSum / z.count) * 10) / 10,
      avgDepth: Math.round(z.depthSum / z.count),
      pct: Math.round((z.count / total) * 100),
    }))
    .sort((a, b) => b.count - a.count);

  return {
    zones,
    surfacePct: Math.round((surface / total) * 100),
    midPct: Math.round((mid / total) * 100),
    deepPct: Math.round((deep / total) * 100),
    totalPoints: total,
  };
}

/* ==================== 预防性药物调药前后疗效对比 ==================== */

export function computeRegimenComparisons(
  episodes: MigraineEpisode[],
  regimens: PreventiveRegimenEvent[]
): RegimenComparison[] {
  const windowDays = 30;
  return [...regimens]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((event) => {
      const anchor = new Date(`${event.date}T00:00:00`).getTime();
      const msDay = 86400000;
      const beforeStart = anchor - windowDays * msDay;
      const afterEnd = Math.min(Date.now(), anchor + windowDays * msDay);
      const afterDays = Math.max(7, Math.round((afterEnd - anchor) / msDay));

      const beforeEps = episodes.filter((e) => {
        const t = new Date(`${e.date}T00:00:00`).getTime();
        return t >= beforeStart && t < anchor;
      });
      const afterEps = episodes.filter((e) => {
        const t = new Date(`${e.date}T00:00:00`).getTime();
        return t >= anchor && t <= afterEnd;
      });

      const beforeDays = new Set(beforeEps.flatMap(expandEpisodeDates)).size;
      const afterDayCount = new Set(afterEps.flatMap(expandEpisodeDates)).size;

      const beforeMhdPer30d = Math.round(beforeDays * (30 / windowDays) * 10) / 10;
      const afterMhdPer30d = Math.round(afterDayCount * (30 / afterDays) * 10) / 10;

      const beforeAvgPain =
        beforeEps.length > 0
          ? Math.round((beforeEps.reduce((s, e) => s + e.painLevel, 0) / beforeEps.length) * 10) / 10
          : 0;
      const afterAvgPain =
        afterEps.length > 0
          ? Math.round((afterEps.reduce((s, e) => s + e.painLevel, 0) / afterEps.length) * 10) / 10
          : 0;

      const deltaPct =
        beforeMhdPer30d > 0
          ? Math.round(((afterMhdPer30d - beforeMhdPer30d) / beforeMhdPer30d) * 100)
          : 0;

      return {
        event,
        beforeMhdPer30d,
        afterMhdPer30d,
        beforeAvgPain,
        afterAvgPain,
        deltaPct,
      };
    });
}

/* ==================== MIDAS & HIT-6 临床标准计分 ==================== */

export function scoreMidas(answers: [number, number, number, number, number]): MidasAssessment {
  const totalScore = answers.reduce((a, b) => a + Math.max(0, Math.round(b)), 0);
  let grade: MidasAssessment['grade'] = 'I';
  let gradeLabel = 'I 级 · 轻微或无失能 (0–5分)';
  if (totalScore >= 21) {
    grade = 'IV';
    gradeLabel = 'IV 级 · 重度失能 (≥21分，建议专科评估预防治疗)';
  } else if (totalScore >= 11) {
    grade = 'III';
    gradeLabel = 'III 级 · 中度失能 (11–20分)';
  } else if (totalScore >= 6) {
    grade = 'II';
    gradeLabel = 'II 级 · 轻度失能 (6–10分)';
  }
  return {
    id: `midas-${Date.now()}`,
    date: formatDateKey(new Date()),
    answers,
    totalScore,
    grade,
    gradeLabel,
  };
}

export function scoreHit6(answers: [number, number, number, number, number, number]): Hit6Assessment {
  const totalScore = answers.reduce((a, b) => a + b, 0);
  let tierLabel = '极小或无影响 (≤49分)';
  if (totalScore >= 60) tierLabel = '极严重影响 (≥60分，强烈建议门诊干预)';
  else if (totalScore >= 56) tierLabel = '显著影响 (56–59分)';
  else if (totalScore >= 50) tierLabel = '一定程度影响 (50–55分)';
  return {
    id: `hit6-${Date.now()}`,
    date: formatDateKey(new Date()),
    answers,
    totalScore,
    tierLabel,
  };
}
