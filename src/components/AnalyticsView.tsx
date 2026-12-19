'use client';

/**
 * [INPUT]: 依赖 ThemeModeProvider、Head3DScene（Z-Anatomy 热力图模式）、Recharts、src/lib/clinical-engine.ts 与 src/lib/ai-parser.ts
 * [OUTPUT]: 导出北欧实验室风格 3D 洞察分析页 AnalyticsView（含真实解剖 3D 累积热力图、斜纹酸橙疼痛趋势图、橄榄灰复合胶囊急性药效卡、酸橙高亮预防方案卡与双向诱因/保护因子对比）
 * [POS]: 复盘与循证洞察中心，将零散发作点聚合为临床可视化证据
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import React, { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Brain,
  Pill,
  Plus,
  ShieldCheck,
  Sparkles,
  TrendingDown,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AnatomySystemId } from '@/components/head3d/atlas-loader';
import type { HeadRenderStyle, StageBackdrop } from '@/components/head3d/Head3DScene';
import { useMigraineStore } from '@/components/ThemeModeProvider';
import { buildClinicalInsightSummary } from '@/lib/ai-parser';
import {
  computeFactorCorrelations,
  computeMedicationStats,
  computePeriodSummary,
  computeRegimenComparisons,
  computeZoneHeatmapStats,
  filterEpisodesByDays,
  formatDateKey,
} from '@/lib/clinical-engine';
import { MEDICATION_CATEGORY_LABEL, getPainMeta } from '@/lib/constants';
import type { RegimenAction } from '@/types/migraine';

const Head3DScene = dynamic(() => import('@/components/head3d/Head3DScene'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center text-xs text-ink-muted">
      正在渲染 Z-Anatomy 3D 累积痛点热力图...
    </div>
  ),
});

const PERIOD_OPTIONS = [
  { label: '近 30 天', days: 30 },
  { label: '近 90 天', days: 90 },
  { label: '近 180 天', days: 180 },
  { label: '全部记录', days: 3650 },
];

const ALL_VISIBLE_SYSTEMS: Record<AnatomySystemId, boolean> = {
  muscle: true,
  skull: true,
  eye: true,
  vessel: true,
  nerve: true,
  membrane: true,
  brain: true,
};

export default function AnalyticsView() {
  const { store, visualMode, addRegimenEvent } = useMigraineStore();
  const [periodDays, setPeriodDays] = useState(90);
  const [heatPeel, setHeatPeel] = useState(0.55);
  const [heatExplode, setHeatExplode] = useState(0);
  const [heatStyle, setHeatStyle] = useState<HeadRenderStyle>('xray');
  const [heatBackdrop, setHeatBackdrop] = useState<StageBackdrop>('studio_light');

  const [showAddRegimen, setShowAddRegimen] = useState(false);
  const [regDate, setRegDate] = useState(() => formatDateKey(new Date()));
  const [regName, setRegName] = useState('');
  const [regDose, setRegDose] = useState('');
  const [regAction, setRegAction] = useState<RegimenAction>('start');

  const scopedEpisodes = useMemo(
    () => filterEpisodesByDays(store.episodes, periodDays),
    [store.episodes, periodDays]
  );
  const summary = useMemo(
    () => computePeriodSummary(store.episodes, store.checkins, periodDays),
    [store.episodes, store.checkins, periodDays]
  );
  const zoneStats = useMemo(() => computeZoneHeatmapStats(scopedEpisodes), [scopedEpisodes]);
  const allPoints = useMemo(() => scopedEpisodes.flatMap((ep) => ep.painPoints), [scopedEpisodes]);
  const factorCorr = useMemo(
    () => computeFactorCorrelations(scopedEpisodes, store.checkins),
    [scopedEpisodes, store.checkins]
  );
  const medStats = useMemo(() => computeMedicationStats(scopedEpisodes), [scopedEpisodes]);
  const regimenComparisons = useMemo(
    () => computeRegimenComparisons(store.episodes, store.regimens),
    [store.episodes, store.regimens]
  );
  const insights = useMemo(
    () => buildClinicalInsightSummary(store.episodes, store.checkins, periodDays),
    [store.episodes, store.checkins, periodDays]
  );

  const trendData = useMemo(() => {
    return [...scopedEpisodes]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((ep) => ({
        date: ep.date.slice(5),
        pain: ep.painLevel,
        zone: ep.painPoints[0]?.zoneLabel ?? '未标部位',
      }));
  }, [scopedEpisodes]);

  const handleSaveRegimen = () => {
    if (!regName.trim()) return;
    addRegimenEvent({
      id: `reg-${Date.now()}`,
      date: regDate,
      medicationName: regName.trim(),
      dose: regDose.trim() || '按医嘱剂量',
      action: regAction,
    });
    setRegName('');
    setRegDose('');
    setShowAddRegimen(false);
  };

  const chartStroke = visualMode === 'green525' ? '#4cd476' : '#c8dc28';

  return (
    <div className="space-y-5">
      {/* 顶部标题与周期胶囊筛选（复刻参考图白色激活胶囊） */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-ink-primary">3D 痛点热力与临床洞察</h1>
          <p className="text-xs text-ink-muted">
            空间病灶分布、诱因与保护因子交叉验证、急性药效与预防方案追踪
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PERIOD_OPTIONS.map((opt) => (
            <button
              key={opt.days}
              type="button"
              onClick={() => setPeriodDays(opt.days)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                periodDays === opt.days
                  ? 'bg-surface-card text-ink-primary shadow-sm'
                  : 'bg-surface-subtle text-ink-secondary hover:text-ink-primary'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. AI 周期临床智能摘要条（复刻图 03 顶部状态条风格） */}
      <section className="rounded-[24px] border border-borderc bg-surface-subtle p-4">
        <div className="mb-2.5 flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-semibold text-accent-ink">
            <Sparkles className="h-3 w-3" />
            AI 临床洞察
          </span>
          <span className="text-xs text-ink-muted">基于近 {periodDays} 天结构化发作与无痛基线自动归纳</span>
        </div>
        <ul className="space-y-1.5 text-xs leading-relaxed text-ink-primary">
          {insights.map((line, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ink-primary" />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* 2. 3D 真实解剖累积热力图 + 高频解剖区分布 */}
      <section className="grid gap-5 rounded-[26px] border border-borderc bg-surface-card p-5 shadow-card lg:grid-cols-12">
        <div className="lg:col-span-6">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-primary">
              <Brain className="h-4 w-4 text-ink-secondary" />
              3D 真实解剖累积痛点热力图
            </span>
            <div className="flex flex-wrap items-center gap-1 text-[11px]">
              {(['xray', 'anatomical', 'porcelain'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setHeatStyle(st)}
                  className={`rounded-full px-2.5 py-0.5 font-medium transition ${
                    heatStyle === st
                      ? 'bg-cta text-cta-ink'
                      : 'bg-surface-subtle text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  {st === 'xray' ? '透视热力' : st === 'anatomical' ? '解剖写实' : '瓷白'}
                </button>
              ))}
              {visualMode !== 'green525' && (
                <button
                  type="button"
                  onClick={() =>
                    setHeatBackdrop((b) => (b === 'studio_light' ? 'studio_dark' : 'studio_light'))
                  }
                  className="rounded-full bg-surface-subtle px-2.5 py-0.5 text-ink-secondary"
                >
                  {heatBackdrop === 'studio_light' ? '明亮影棚' : '暗夜'}
                </button>
              )}
            </div>
          </div>

          <div className="h-[320px] w-full overflow-hidden rounded-[22px] border border-borderc">
            <Head3DScene
              mode="heatmap"
              painPoints={allPoints}
              visualMode={visualMode}
              renderStyle={heatStyle}
              backdrop={heatBackdrop}
              visibleSystems={ALL_VISIBLE_SYSTEMS}
              outerPeel={heatPeel}
              explodeAmount={heatExplode}
              clipAxis="none"
              clipOffset={0}
              autoRotate
            />
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-4 text-[11px] text-ink-muted">
            <label className="flex items-center gap-2">
              <span className="shrink-0">表层透视</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={heatPeel}
                onChange={(e) => setHeatPeel(Number(e.target.value))}
                className="flex-1 accent-ink-primary"
              />
            </label>
            <label className="flex items-center gap-2">
              <span className="shrink-0">爆炸拆解</span>
              <input
                type="range"
                min={0}
                max={0.6}
                step={0.05}
                value={heatExplode}
                onChange={(e) => setHeatExplode(Number(e.target.value))}
                className="flex-1 accent-ink-primary"
              />
            </label>
          </div>
        </div>

        <div className="flex flex-col justify-between space-y-4 lg:col-span-6">
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-semibold text-ink-primary">
                疼痛深度层级分布（共 {zoneStats.totalPoints} 个 3D 痛点）
              </span>
              <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-[10px] text-ink-secondary">
                表层 / 中深 / 颅内
              </span>
            </div>
            <div className="flex h-2.5 overflow-hidden rounded-full bg-surface-base">
              <div
                style={{ width: `${zoneStats.surfacePct}%`, backgroundColor: '#d9cf4c' }}
                className="transition-all"
              />
              <div
                style={{ width: `${zoneStats.midPct}%`, backgroundColor: '#e2743b' }}
                className="transition-all"
              />
              <div
                style={{ width: `${zoneStats.deepPct}%`, backgroundColor: '#a82b34' }}
                className="transition-all"
              />
            </div>
            <div className="mt-1.5 flex justify-between text-[11px] text-ink-secondary">
              <span>表层头皮 {zoneStats.surfacePct}%</span>
              <span>眼眶/鼻窦中深层 {zoneStats.midPct}%</span>
              <span>颅内深部 {zoneStats.deepPct}%</span>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-ink-primary">高频发病解剖区排行</div>
            {zoneStats.zones.length === 0 ? (
              <p className="text-xs text-ink-muted">当前周期暂无 3D 痛点记录</p>
            ) : (
              zoneStats.zones.slice(0, 5).map((z) => {
                const meta = getPainMeta(z.avgIntensity);
                return (
                  <div
                    key={z.zoneId}
                    className="rounded-2xl border border-borderc bg-surface-subtle px-3.5 py-2.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-ink-primary">{z.zoneLabel}</span>
                      <span className="tabular-nums text-ink-secondary">
                        {z.count} 次 ({z.pct}%) · 均痛{' '}
                        <strong style={{ color: meta.hex }}>{z.avgIntensity}</strong> · 均深{' '}
                        {z.avgDepth}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-base">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${z.pct}%`, backgroundColor: meta.hex }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* 3. 斜纹酸橙疼痛等级趋势图 + 诱因/保护因子双列（复刻图 01 Canopy VPD 卡片美学） */}
      <section className="grid gap-5 lg:grid-cols-12">
        <div className="rounded-[26px] border border-borderc bg-surface-card p-5 shadow-card lg:col-span-5">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-ink-primary">疼痛等级趋势</h2>
              <p className="text-[11px] text-ink-muted">VAS 1–10 波动曲线</p>
            </div>
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                summary.maxPain >= 7 ? 'bg-coral-bg text-coral-ink' : 'bg-accent text-accent-ink'
              }`}
            >
              峰值 {summary.maxPain || '—'}/10
            </span>
          </div>

          {trendData.length === 0 ? (
            <p className="py-12 text-center text-xs text-ink-muted">暂无趋势数据</p>
          ) : (
            <div className="h-52 w-full rounded-2xl bg-surface-subtle p-2">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 10, right: 8, left: -24, bottom: 0 }}>
                  <defs>
                    <pattern
                      id="limeDiagonalHatch"
                      width="6"
                      height="6"
                      patternTransform="rotate(45 0 0)"
                      patternUnits="userSpaceOnUse"
                    >
                      <line
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="6"
                        stroke={chartStroke}
                        strokeWidth="1.6"
                        strokeOpacity="0.45"
                      />
                    </pattern>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="var(--border-color)"
                  />
                  <XAxis dataKey="date" tick={{ fill: 'var(--ink-muted)', fontSize: 10 }} />
                  <YAxis domain={[0, 10]} tick={{ fill: 'var(--ink-muted)', fontSize: 10 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#191a17',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: 999,
                      padding: '6px 14px',
                      fontSize: 11,
                    }}
                    itemStyle={{ color: '#e5fa4a', fontWeight: 600 }}
                    labelStyle={{ color: '#b4b6ad', marginBottom: 2 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="pain"
                    name="VAS 痛级"
                    stroke={chartStroke}
                    strokeWidth={2.5}
                    fill="url(#limeDiagonalHatch)"
                    dot={{ r: 3.5, fill: '#191a17', stroke: chartStroke, strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="mt-3 flex items-center justify-between text-[11px] text-ink-secondary">
            <span>
              周期均值 <strong className="text-ink-primary">{summary.avgPain || '—'} / 10</strong>
            </span>
            <span>
              经期重叠 <strong className="text-ink-primary">{summary.menstrualOverlapPct}%</strong>
            </span>
          </div>
        </div>

        {/* 诱因 vs 保护因子 */}
        <div className="grid gap-5 sm:grid-cols-2 lg:col-span-7">
          <div className="rounded-[26px] border border-borderc bg-surface-card p-5 shadow-card">
            <div className="mb-3 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-primary">
                <Activity className="h-4 w-4 text-coral-ink" />
                高频疑似诱因
              </span>
              <span className="rounded-full bg-coral-bg px-2 py-0.5 text-[10px] font-semibold text-coral-ink">
                Triggers
              </span>
            </div>
            <div className="space-y-3">
              {factorCorr.triggers.length === 0 ? (
                <p className="text-xs text-ink-muted">暂无诱因记录</p>
              ) : (
                factorCorr.triggers.slice(0, 5).map((item) => (
                  <div key={item.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-ink-primary">{item.name}</span>
                      <span className="tabular-nums text-ink-secondary">
                        {item.headacheDayCount} 次 · {item.headacheRatePct}%
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-surface-base">
                      <div
                        className="h-full rounded-full bg-coral-ink"
                        style={{ width: `${Math.min(100, Math.max(12, item.headacheRatePct))}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-[26px] border border-borderc bg-surface-card p-5 shadow-card">
            <div className="mb-3 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-primary">
                <ShieldCheck className="h-4 w-4 text-sage-ink" />
                有效保护因子
              </span>
              <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold text-accent-ink">
                Protectors
              </span>
            </div>
            <div className="space-y-3">
              {factorCorr.protectors.length === 0 ? (
                <p className="text-xs text-ink-muted">
                  在首页日历多打几天“无痛打卡 + 保护因子”，系统会自动量化防护效果。
                </p>
              ) : (
                factorCorr.protectors.slice(0, 5).map((item) => {
                  const safeRate = 100 - item.headacheRatePct;
                  return (
                    <div key={item.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-ink-primary">{item.name}</span>
                        <span className="tabular-nums text-sage-ink">
                          {item.painFreeDayCount} 天无痛 · {safeRate}%
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-surface-base">
                        <div
                          className="h-full rounded-full bg-accent"
                          style={{ width: `${Math.min(100, Math.max(12, safeRate))}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 4. 急性药物 2h 有效率（复刻图 03 橄榄灰复合胶囊 + 酸橙进度条）& 预防方案调药卡（复刻图 03 右侧 Schedule） */}
      <section className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          <div className="flex items-center justify-between px-1">
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-primary">
              <Pill className="h-4 w-4 text-ink-secondary" />
              急性止痛药 · 2 小时缓解率追踪
            </span>
            <span className="text-[11px] text-ink-muted">按 2h 药效回访自动计算</span>
          </div>

          {medStats.length === 0 ? (
            <div className="rounded-[24px] border border-borderc bg-surface-card p-6 text-center text-xs text-ink-muted">
              暂无急性用药记录
            </div>
          ) : (
            medStats.map((m) => (
              <div
                key={m.name}
                className="flex flex-col justify-between gap-3 rounded-[24px] border border-borderc bg-surface-card p-4 shadow-card sm:flex-row sm:items-center"
              >
                {/* 左侧复刻图 03 Cal-Mag / Bio-Nitro 标志性橄榄灰复合胶囊 */}
                <div className="flex items-center gap-3 sm:w-48">
                  <div className="inline-flex items-center gap-2 rounded-full bg-olive py-1.5 pl-1.5 pr-3.5 text-xs font-semibold text-olive-ink">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#1a1b17]">
                      <Pill className="h-3.5 w-3.5" />
                    </span>
                    <span>{m.name}</span>
                  </div>
                </div>

                {/* 中央酸橙液位式进度条 */}
                <div className="flex-1">
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="text-ink-muted">{MEDICATION_CATEGORY_LABEL[m.category].split(' ')[0]}</span>
                    <span className="font-semibold tabular-nums text-ink-primary">
                      {m.evaluatedUses > 0 ? `2h 缓解 ${m.reliefRate2hPct}%` : '待评估'} · 共 {m.uses} 次
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-surface-base">
                    <div
                      className="h-full rounded-full bg-accent transition-all"
                      style={{ width: `${m.evaluatedUses > 0 ? Math.max(8, m.reliefRate2hPct) : 15}%` }}
                    />
                  </div>
                  <div className="mt-1 flex items-center gap-3 text-[10px] text-ink-muted">
                    <span>完全无痛率 {m.evaluatedUses > 0 ? `${m.painFreeRate2hPct}%` : '—'}</span>
                    {m.avgReliefMinutes && <span>平均起效 ~{m.avgReliefMinutes} 分钟</span>}
                  </div>
                </div>

                {/* 右侧状态胶囊 */}
                <div className="sm:text-right">
                  <span
                    className={`inline-block rounded-full px-3 py-1 text-[11px] font-semibold ${
                      m.evaluatedUses === 0
                        ? 'bg-surface-subtle text-ink-secondary'
                        : m.reliefRate2hPct >= 70
                          ? 'bg-accent text-accent-ink'
                          : m.reliefRate2hPct >= 40
                            ? 'bg-surface-subtle text-ink-primary'
                            : 'bg-coral-bg text-coral-ink'
                    }`}
                  >
                    {m.evaluatedUses === 0
                      ? '待回访'
                      : m.reliefRate2hPct >= 70
                        ? '高效 · On Target'
                        : m.reliefRate2hPct >= 40
                          ? '部分有效'
                          : '疗效偏弱'}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* 右侧：预防方案调药时间轴（复刻图 03 右侧 EC Ramp Schedule，当前阶段整块酸橙高亮） */}
        <div className="rounded-[26px] border border-borderc bg-surface-card p-5 shadow-card lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-primary">
              <TrendingDown className="h-4 w-4 text-ink-secondary" />
              预防方案调药对比
            </span>
            <button
              type="button"
              onClick={() => setShowAddRegimen((v) => !v)}
              className="inline-flex items-center gap-1 rounded-full bg-cta px-3 py-1 text-[11px] font-semibold text-cta-ink"
            >
              <Plus className="h-3.5 w-3.5" />
              记调药节点
            </button>
          </div>

          {showAddRegimen && (
            <div className="mb-3 space-y-2 rounded-2xl border border-borderc bg-surface-subtle p-3">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={regDate}
                  onChange={(e) => setRegDate(e.target.value)}
                  className="rounded-xl border border-borderc bg-surface-card px-2.5 py-1.5 text-xs text-ink-primary"
                />
                <select
                  value={regAction}
                  onChange={(e) => setRegAction(e.target.value as RegimenAction)}
                  className="rounded-xl border border-borderc bg-surface-card px-2.5 py-1.5 text-xs text-ink-primary"
                >
                  <option value="start">启动新方案</option>
                  <option value="increase">加量</option>
                  <option value="decrease">减量</option>
                  <option value="stop">停药</option>
                </select>
              </div>
              <input
                type="text"
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="方案/药名（如：丙戊酸钠、CGRP 单抗、无麸质饮食）"
                className="w-full rounded-xl border border-borderc bg-surface-card px-3 py-1.5 text-xs text-ink-primary"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={regDose}
                  onChange={(e) => setRegDose(e.target.value)}
                  placeholder="剂量说明（如：一天两片减至一片）"
                  className="flex-1 rounded-xl border border-borderc bg-surface-card px-3 py-1.5 text-xs text-ink-primary"
                />
                <button
                  type="button"
                  onClick={handleSaveRegimen}
                  className="rounded-full bg-cta px-4 py-1.5 text-xs font-semibold text-cta-ink"
                >
                  保存
                </button>
              </div>
            </div>
          )}

          {regimenComparisons.length === 0 ? (
            <p className="text-xs text-ink-muted">
              记录医生调整预防药或饮食干预的日期后，系统将自动对比调药前 30 天与调药后月发作频率变化。
            </p>
          ) : (
            <div className="space-y-3">
              {regimenComparisons.map((cmp, idx) => {
                const isCurrent = idx === 0;
                const improved = cmp.deltaPct <= 0;
                return (
                  <div
                    key={cmp.event.id}
                    className={`rounded-[20px] p-4 ${
                      isCurrent
                        ? 'bg-accent text-accent-ink'
                        : 'border border-borderc bg-surface-subtle text-ink-primary'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div
                          className={`text-[10px] font-semibold uppercase tracking-wider ${
                            isCurrent ? 'text-accent-ink opacity-70' : 'text-ink-muted'
                          }`}
                        >
                          {isCurrent ? 'CURRENT REGIMEN · 当前阶段' : 'PREVIOUS'} · {cmp.event.date}
                        </div>
                        <div className="mt-0.5 text-sm font-semibold">{cmp.event.medicationName}</div>
                        <div
                          className={`text-[11px] ${
                            isCurrent ? 'text-accent-ink opacity-80' : 'text-ink-secondary'
                          }`}
                        >
                          {cmp.event.dose}
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-0.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          isCurrent
                            ? 'bg-cta text-cta-ink'
                            : improved
                              ? 'bg-sage-bg text-sage-ink'
                              : 'bg-coral-bg text-coral-ink'
                        }`}
                      >
                        {improved ? (
                          <ArrowDownRight className="h-3.5 w-3.5" />
                        ) : (
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        )}
                        {cmp.deltaPct > 0 ? `+${cmp.deltaPct}%` : `${cmp.deltaPct}%`}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                      <div
                        className={`rounded-xl p-2 ${
                          isCurrent ? 'bg-black/8' : 'bg-surface-card'
                        }`}
                      >
                        <div
                          className={`text-[10px] ${
                            isCurrent ? 'text-accent-ink opacity-70' : 'text-ink-muted'
                          }`}
                        >
                          调药前 30 天
                        </div>
                        <div className="font-semibold tabular-nums">
                          {cmp.beforeMhdPer30d} 天/月 · 均痛 {cmp.beforeAvgPain || '—'}
                        </div>
                      </div>
                      <div
                        className={`rounded-xl p-2 ${
                          isCurrent ? 'bg-black/10' : 'bg-surface-card'
                        }`}
                      >
                        <div
                          className={`text-[10px] ${
                            isCurrent ? 'text-accent-ink opacity-70' : 'text-ink-muted'
                          }`}
                        >
                          调药后折合月频
                        </div>
                        <div className="font-semibold tabular-nums">
                          {cmp.afterMhdPer30d} 天/月 · 均痛 {cmp.afterAvgPain || '—'}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
