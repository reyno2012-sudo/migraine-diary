'use client';

/**
 * [INPUT]: 依赖 ThemeModeProvider、ClinicalScalesModal、src/lib/clinical-engine.ts、src/lib/storage.ts 与 src/lib/constants.ts
 * [OUTPUT]: 导出神经内科医生专用 A4 临床复诊报告页 DoctorReportView（屏幕即时预览 + 一键调用浏览器导出白底高清 PDF / 打印 + MIDAS/HIT-6 自测入口）
 * [POS]: 医患沟通核心交付端，把日常记录直接转化为 301/三甲神经内科医生 3 分钟内可读完的循证一页纸报告
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import React, { useMemo, useState } from 'react';
import { ClipboardList, Download, Printer } from 'lucide-react';
import ClinicalScalesModal from '@/components/ClinicalScalesModal';
import { useMigraineStore } from '@/components/ThemeModeProvider';
import {
  computeFactorCorrelations,
  computeMedicationStats,
  computeMohRisk,
  computePeriodSummary,
  computeRegimenComparisons,
  computeZoneHeatmapStats,
  filterEpisodesByDays,
  formatDateKey,
  getEpisodeDurationHours,
} from '@/lib/clinical-engine';
import { DEPTH_LAYER_META, EFFICACY_OPTIONS, MEDICATION_CATEGORY_LABEL } from '@/lib/constants';
import { exportEpisodesAsCsv } from '@/lib/storage';

const RANGE_OPTIONS = [
  { label: '近 1 个月 (30天)', days: 30 },
  { label: '近 3 个月 (90天 · 推荐复诊)', days: 90 },
  { label: '近半年 (180天)', days: 180 },
];

export default function DoctorReportView() {
  const { store, addMidas, addHit6 } = useMigraineStore();
  const [periodDays, setPeriodDays] = useState(90);
  const [scaleModal, setScaleModal] = useState<'midas' | 'hit6' | null>(null);

  const scopedEpisodes = useMemo(
    () => filterEpisodesByDays(store.episodes, periodDays),
    [store.episodes, periodDays]
  );
  const summary = useMemo(
    () => computePeriodSummary(store.episodes, store.checkins, periodDays),
    [store.episodes, store.checkins, periodDays]
  );
  const moh = useMemo(() => computeMohRisk(store.episodes), [store.episodes]);
  const medStats = useMemo(() => computeMedicationStats(scopedEpisodes), [scopedEpisodes]);
  const zoneStats = useMemo(() => computeZoneHeatmapStats(scopedEpisodes), [scopedEpisodes]);
  const factors = useMemo(
    () => computeFactorCorrelations(scopedEpisodes, store.checkins),
    [scopedEpisodes, store.checkins]
  );
  const regimens = useMemo(
    () => computeRegimenComparisons(store.episodes, store.regimens),
    [store.episodes, store.regimens]
  );

  const latestMidas = store.midasHistory[0];
  const latestHit6 = store.hit6History[0];
  const efficacyLabelMap = useMemo(
    () => Object.fromEntries(EFFICACY_OPTIONS.map((o) => [o.id, o.label])),
    []
  );

  return (
    <div className="space-y-4">
      {/* 屏幕专属操作栏（打印/导出 PDF 时自动隐藏） */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-[26px] border border-borderc bg-surface-card p-4 shadow-card sm:p-5">
        <div>
          <h1 className="text-base font-semibold text-ink-primary">神经内科复诊报告引擎</h1>
          <p className="text-xs text-ink-muted">
            下方即为医生阅览用白底 A4 排版，点击“导出 PDF / 打印”即可保存发给医生或打印带进诊室
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={periodDays}
            onChange={(e) => setPeriodDays(Number(e.target.value))}
            className="rounded-full border border-borderc bg-surface-subtle px-3.5 py-2 text-xs font-medium text-ink-primary"
          >
            {RANGE_OPTIONS.map((r) => (
              <option key={r.days} value={r.days}>
                {r.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setScaleModal('midas')}
            className="inline-flex items-center gap-1 rounded-full border border-borderc bg-surface-subtle px-3.5 py-2 text-xs font-medium text-ink-primary hover:bg-accent hover:text-accent-ink"
          >
            <ClipboardList className="h-3.5 w-3.5" />
            测 MIDAS
          </button>

          <button
            type="button"
            onClick={() => setScaleModal('hit6')}
            className="inline-flex items-center gap-1 rounded-full border border-borderc bg-surface-subtle px-3.5 py-2 text-xs font-medium text-ink-primary hover:bg-accent hover:text-accent-ink"
          >
            <ClipboardList className="h-3.5 w-3.5" />
            测 HIT-6
          </button>

          <button
            type="button"
            onClick={() => exportEpisodesAsCsv(store)}
            className="inline-flex items-center gap-1 rounded-full border border-borderc bg-surface-subtle px-3.5 py-2 text-xs font-medium text-ink-secondary hover:text-ink-primary"
          >
            <Download className="h-3.5 w-3.5" />
            CSV 明细
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-full bg-cta px-4 py-2 text-xs font-semibold text-cta-ink"
          >
            <Printer className="h-4 w-4" />
            导出 PDF / 打印 A4
          </button>
        </div>
      </div>

      {/* A4 临床复诊单主体（高信息密度、纯白临床规范排版，方便医生 3 分钟审阅） */}
      <article className="print-report-sheet mx-auto max-w-4xl rounded-[28px] border border-borderc bg-[#ffffff] p-5 text-slate-900 shadow-card sm:p-8">
        {/* 报告眉首 */}
        <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">
              NEUROLOGY HEADACHE CLINIC SUMMARY · ICHD-3 ALIGNED
            </div>
            <h2 className="mt-1 text-xl font-bold text-slate-950">
              偏头痛临床随访与复诊摘要报告
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              患者标识：{store.settings.displayName} · 统计窗口：近 {periodDays} 天 · 生成日期：
              {formatDateKey(new Date())}
            </p>
          </div>
          <div className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-right text-xs">
            <div className="text-slate-500">本月 MOH 风险评估 ({moh.monthKey})</div>
            <div
              className={`mt-0.5 font-bold ${
                moh.status === 'danger'
                  ? 'text-red-700'
                  : moh.status === 'caution'
                    ? 'text-amber-700'
                    : 'text-emerald-700'
              }`}
            >
              {moh.status === 'danger'
                ? '高风险 · 超 MOH 红线'
                : moh.status === 'caution'
                  ? '预警 · 接近 MOH 红线'
                  : '安全 · 未见药物过量'}
            </div>
          </div>
        </header>

        {/* 1. 核心临床指标网格 */}
        <section className="print-break-avoid mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="text-[11px] text-slate-500">月均头痛日 (MHD)</div>
            <div className="mt-1 text-xl font-bold text-slate-900">{summary.mhdPer30d} 天/月</div>
            <div className="text-[10px] text-slate-500">周期累计 {summary.headacheDays} 天</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="text-[11px] text-slate-500">月均偏头痛日 (MMD)</div>
            <div className="mt-1 text-xl font-bold text-slate-900">{summary.mmdPer30d} 天/月</div>
            <div className="text-[10px] text-slate-500">重度(≥7分) {summary.severeDays} 天</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="text-[11px] text-slate-500">平均 / 峰值痛级</div>
            <div className="mt-1 text-xl font-bold text-slate-900">
              {summary.avgPain || '—'} / {summary.maxPain || '—'}
            </div>
            <div className="text-[10px] text-slate-500">VAS 1–10 分制</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="text-[11px] text-slate-500">平均单次持续</div>
            <div className="mt-1 text-xl font-bold text-slate-900">
              {summary.avgDurationHours || '—'} h
            </div>
            <div className="text-[10px] text-slate-500">共 {summary.episodeCount} 次发作</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="text-[11px] text-slate-500">经期重叠比例</div>
            <div className="mt-1 text-xl font-bold text-slate-900">
              {summary.menstrualOverlapPct}%
            </div>
            <div className="text-[10px] text-slate-500">
              {summary.menstrualOverlapCount} 次发生于经期
            </div>
          </div>
        </section>

        {/* 2. MIDAS / HIT-6 失能评估 + MOH 急性用药分类明细 */}
        <section className="print-break-avoid mt-5 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
              一、标准化临床失能量表（MIDAS & HIT-6）
            </h3>
            <div className="mt-2.5 space-y-2 text-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="font-medium text-slate-700">MIDAS（近 3 个月失能）</span>
                {latestMidas ? (
                  <span className="font-semibold text-slate-900">
                    {latestMidas.totalScore} 分 · {latestMidas.grade} 级（{latestMidas.date}）
                  </span>
                ) : (
                  <span className="text-slate-400">尚未填写</span>
                )}
              </div>
              {latestMidas && <p className="text-[11px] text-slate-600">{latestMidas.gradeLabel}</p>}

              <div className="flex items-center justify-between pt-1">
                <span className="font-medium text-slate-700">HIT-6（近 4 周影响测试）</span>
                {latestHit6 ? (
                  <span className="font-semibold text-slate-900">
                    {latestHit6.totalScore} 分（{latestHit6.date}）
                  </span>
                ) : (
                  <span className="text-slate-400">尚未填写</span>
                )}
              </div>
              {latestHit6 && <p className="text-[11px] text-slate-600">{latestHit6.tierLabel}</p>}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
              二、本月急性用药频次与 MOH 红线监控
            </h3>
            <div className="mt-2.5 grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-lg bg-slate-50 p-2">
                <div className="text-[10px] text-slate-500">曲普坦/复方</div>
                <div className="mt-0.5 text-base font-bold text-slate-900">
                  {moh.triptanComboDays} / 10天
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 p-2">
                <div className="text-[10px] text-slate-500">单纯 NSAIDs</div>
                <div className="mt-0.5 text-base font-bold text-slate-900">
                  {moh.nsaidSimpleDays} / 15天
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 p-2">
                <div className="text-[10px] text-slate-500">吉泮类(CGRP)</div>
                <div className="mt-0.5 text-base font-bold text-slate-900">{moh.gepantDays} 天</div>
              </div>
            </div>
            <p className="mt-2 text-[11px] text-slate-600">{moh.warningText}</p>
          </div>
        </section>

        {/* 3. 3D 立体痛点分布 + 诱因/保护因子总结 */}
        <section className="print-break-avoid mt-5 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
              三、3D 头颅解剖痛点分布与深度结构
            </h3>
            <p className="mt-1.5 text-[11px] text-slate-600">
              深度构成：表层头皮 <strong>{zoneStats.surfacePct}%</strong> · 眼眶/鼻窦中深层{' '}
              <strong>{zoneStats.midPct}%</strong> · 颅内深部{' '}
              <strong>{zoneStats.deepPct}%</strong>
            </p>
            <div className="mt-2 space-y-1.5 text-xs">
              {zoneStats.zones.slice(0, 5).map((z) => (
                <div key={z.zoneId} className="flex items-center justify-between">
                  <span>{z.zoneLabel}</span>
                  <span className="tabular-nums text-slate-600">
                    {z.count} 次 ({z.pct}%) · 均痛 {z.avgIntensity} · 均深 {z.avgDepth}%
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
              四、主要疑似诱因与保护因子（N1 交叉统计）
            </h3>
            <div className="mt-2 text-xs">
              <div className="font-semibold text-rose-700">Top 疑似诱因：</div>
              <p className="mt-0.5 text-slate-700">
                {factors.triggers.length > 0
                  ? factors.triggers
                      .slice(0, 5)
                      .map((t) => `${t.name}(${t.headacheDayCount}次)`)
                      .join('、')
                  : '暂无明显记录'}
              </p>

              <div className="mt-2.5 font-semibold text-emerald-700">有效保护因子（无痛日高频）：</div>
              <p className="mt-0.5 text-slate-700">
                {factors.protectors.length > 0
                  ? factors.protectors
                      .slice(0, 4)
                      .map((p) => `${p.name}(无痛率${100 - p.headacheRatePct}%)`)
                      .join('、')
                  : '暂无无痛基线打卡'}
              </p>
            </div>
          </div>
        </section>

        {/* 4. 急性药物 2 小时疗效对比表 & 预防方案调药前后对比 */}
        <section className="print-break-avoid mt-5 rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
            五、急性止痛药 2 小时疗效与预防方案追踪
          </h3>
          {medStats.length > 0 && (
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-1.5 pr-3">药物名称</th>
                    <th className="py-1.5 pr-3">临床分类</th>
                    <th className="py-1.5 pr-3">使用次数</th>
                    <th className="py-1.5 pr-3">2h 有效缓解率</th>
                    <th className="py-1.5">2h 完全无痛率</th>
                  </tr>
                </thead>
                <tbody>
                  {medStats.map((m) => (
                    <tr key={m.name} className="border-b border-slate-100">
                      <td className="py-1.5 pr-3 font-medium">{m.name}</td>
                      <td className="py-1.5 pr-3 text-slate-600">
                        {MEDICATION_CATEGORY_LABEL[m.category]}
                      </td>
                      <td className="py-1.5 pr-3">{m.uses} 次</td>
                      <td className="py-1.5 pr-3 font-semibold text-emerald-700">
                        {m.evaluatedUses > 0 ? `${m.reliefRate2hPct}%` : '待评估'}
                      </td>
                      <td className="py-1.5">
                        {m.evaluatedUses > 0 ? `${m.painFreeRate2hPct}%` : '待评估'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {regimens.length > 0 && (
            <div className="mt-3 border-t border-slate-200 pt-2.5 text-xs">
              <div className="font-semibold text-slate-700">预防性治疗调整节点与前后对比：</div>
              {regimens.map((r) => (
                <div key={r.event.id} className="mt-1 text-slate-700">
                  • <strong>{r.event.date}</strong> {r.event.medicationName}（{r.event.dose}）：调药前{' '}
                  <strong>{r.beforeMhdPer30d} 天/月</strong> → 调药后{' '}
                  <strong>{r.afterMhdPer30d} 天/月</strong>（变化 {r.deltaPct > 0 ? '+' : ''}
                  {r.deltaPct}%）
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 5. 结构化发作明细表（供医生快速扫描逐次细节） */}
        <section className="mt-5 rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-700">
            六、结构化偏头痛发作日志明细（近 {periodDays} 天，共 {scopedEpisodes.length} 条）
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead>
                <tr className="border-b border-slate-300 text-slate-600">
                  <th className="py-1.5 pr-2">日期 / 时长</th>
                  <th className="py-1.5 pr-2">VAS</th>
                  <th className="py-1.5 pr-2">3D 部位与深度</th>
                  <th className="py-1.5 pr-2">伴随症状 / 先兆</th>
                  <th className="py-1.5 pr-2">诱因 / 气象</th>
                  <th className="py-1.5">用药及 2h 药效</th>
                </tr>
              </thead>
              <tbody>
                {scopedEpisodes.map((ep) => (
                  <tr key={ep.id} className="border-b border-slate-100 align-top">
                    <td className="whitespace-nowrap py-2 pr-2 font-medium">
                      {ep.date}
                      <div className="text-[10px] font-normal text-slate-500">
                        {getEpisodeDurationHours(ep) ? `${getEpisodeDurationHours(ep)}h` : '进行中'}
                        {ep.duringPeriod ? ' · 经期' : ''}
                      </div>
                    </td>
                    <td className="py-2 pr-2 font-bold">{ep.painLevel}/10</td>
                    <td className="py-2 pr-2">
                      {ep.painPoints.length > 0
                        ? ep.painPoints
                            .map(
                              (p) =>
                                `${p.zoneLabel}(${DEPTH_LAYER_META[p.depthLayer].short}${p.depth}%)`
                            )
                            .join('→')
                        : '—'}
                    </td>
                    <td className="py-2 pr-2 text-slate-700">
                      {ep.symptoms.length > 0 ? ep.symptoms.join('、') : '—'}
                    </td>
                    <td className="py-2 pr-2 text-slate-700">
                      {ep.triggers.join('、') || '—'}
                      {ep.weather && (
                        <div className="text-[10px] text-slate-500">
                          {ep.weather.pressureHpa}hPa
                          {ep.weather.pressureDelta24h
                            ? `(${ep.weather.pressureDelta24h > 0 ? '+' : ''}${ep.weather.pressureDelta24h})`
                            : ''}
                        </div>
                      )}
                    </td>
                    <td className="py-2">
                      {ep.medications.length > 0
                        ? ep.medications
                            .map(
                              (m) =>
                                `${m.name} ${m.dose} [${efficacyLabelMap[m.efficacy2h] ?? m.efficacy2h}]`
                            )
                            .join('；')
                        : '未服药'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <footer className="mt-4 text-center text-[10px] text-slate-400">
          本报告由「偏头痛日历 · REYNO Lab (reyno@live.cn)」基于患者个人日常记录整理生成，仅作就诊记录参考，不构成任何医学诊断或治疗建议，具体诊疗请遵神经内科专科医嘱。
        </footer>
      </article>

      <ClinicalScalesModal
        mode={scaleModal}
        onSaveMidas={addMidas}
        onSaveHit6={addHit6}
        onClose={() => setScaleModal(null)}
      />
    </div>
  );
}
