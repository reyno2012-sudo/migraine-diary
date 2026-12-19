'use client';

/**
 * [INPUT]: 依赖 ThemeModeProvider、MigraineCalendar、src/lib/clinical-engine.ts 与 src/lib/constants.ts
 * [OUTPUT]: 导出北欧实验室风格首页 HomeView（顶部档案徽章 + 大号 KPI 数据条 + 2h 药效回访胶囊 + 色彩日历 + Soil-Labs 风格 MOH 目标区间轨 + 酸橙高亮近期发作列表）
 * [POS]: 患者打开应用后的主控台，把高频操作、日历热力与临床红线收纳于干净克制的暖石白卡片层级中
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import React, { useMemo } from 'react';
import {
  Clock,
  Copy,
  Edit3,
  FileText,
  Plus,
  Wind,
} from 'lucide-react';
import MigraineCalendar from '@/components/MigraineCalendar';
import { useMigraineStore } from '@/components/ThemeModeProvider';
import {
  computeMohRisk,
  computePeriodSummary,
  getEpisodeDurationHours,
} from '@/lib/clinical-engine';
import { DEPTH_LAYER_META, EFFICACY_OPTIONS, getPainMeta } from '@/lib/constants';
import type { MedEfficacy, MigraineEpisode } from '@/types/migraine';

interface HomeViewProps {
  onOpenNewAttack: (date?: string) => void;
  onEditEpisode: (ep: MigraineEpisode) => void;
  onCloneEpisode: (ep: MigraineEpisode) => void;
  onOpenBreathing: () => void;
  onNavigateTab: (tab: 'home' | 'analytics' | 'report' | 'settings') => void;
}

/* ==================== 参考图 04 Soil Labs 风格临床目标区间轨 ==================== */

function TargetBandRow({
  label,
  subLabel,
  valueText,
  current,
  max,
  safeMax,
  statusText,
  statusTone,
}: {
  label: string;
  subLabel: string;
  valueText: string;
  current: number;
  max: number;
  safeMax: number;
  statusText: string;
  statusTone: 'neutral' | 'lime' | 'coral';
}) {
  const safePct = Math.min(100, (safeMax / max) * 100);
  const dotPct = Math.min(98, Math.max(2, (current / max) * 100));

  const pillCls =
    statusTone === 'coral'
      ? 'bg-coral-bg text-coral-ink'
      : statusTone === 'lime'
        ? 'bg-accent text-accent-ink'
        : 'bg-surface-subtle text-ink-secondary';

  return (
    <div className="grid grid-cols-12 items-center gap-2 border-b border-borderc py-3 last:border-b-0">
      <div className="col-span-4">
        <div className="text-xs font-semibold text-ink-primary">{label}</div>
        <div className="text-[10px] text-ink-muted">{subLabel}</div>
      </div>

      <div className="col-span-2 text-right text-xs font-semibold tabular-nums text-ink-primary">
        {valueText}
      </div>

      <div className="col-span-4 px-1.5">
        <div className="relative h-1.5 w-full rounded-full bg-surface-base">
          {/* 安全目标区间灰带 */}
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-ink-muted opacity-30"
            style={{ width: `${safePct}%` }}
          />
          {/* 当前值圆点指示器 */}
          <span
            className={`absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink-primary ${
              statusTone === 'coral'
                ? 'bg-coral-ink'
                : statusTone === 'lime'
                  ? 'bg-accent'
                  : 'bg-ink-primary'
            }`}
            style={{ left: `${dotPct}%` }}
          />
        </div>
        <div className="mt-1 flex justify-between text-[9px] tabular-nums text-ink-muted">
          <span>0</span>
          <span>安全 &lt;{safeMax}</span>
          <span>{max}</span>
        </div>
      </div>

      <div className="col-span-2 flex justify-end">
        <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold ${pillCls}`}>
          {statusText}
        </span>
      </div>
    </div>
  );
}

export default function HomeView({
  onOpenNewAttack,
  onEditEpisode,
  onCloneEpisode,
  onOpenBreathing,
  onNavigateTab,
}: HomeViewProps) {
  const { store, deleteEpisode, updateMedEfficacy, upsertCheckin } = useMigraineStore();

  const summary30 = useMemo(
    () => computePeriodSummary(store.episodes, store.checkins, 30),
    [store.episodes, store.checkins]
  );

  const moh = useMemo(() => computeMohRisk(store.episodes), [store.episodes]);

  const pendingMedItem = useMemo(() => {
    for (const ep of store.episodes.slice(0, 6)) {
      for (const m of ep.medications) {
        if (m.category !== 'preventive' && m.efficacy2h === 'pending') {
          return { episode: ep, intake: m };
        }
      }
    }
    return null;
  }, [store.episodes]);

  const daysSinceLast = useMemo(() => {
    if (store.episodes.length === 0) return null;
    const latest = new Date(store.episodes[0].startTime).getTime();
    return Math.max(0, Math.floor((Date.now() - latest) / 86400000));
  }, [store.episodes]);

  return (
    <div className="space-y-5">
      {/* 1. 顶部北欧实验室信息条（左：圆标档案卡 · 中：大号指标读数 · 右：黑色主按钮） */}
      <section className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        {/* 左侧档案徽章卡（复刻 B2 Nordic Basil 卡） */}
        <div className="flex items-center gap-3.5 rounded-[22px] border border-borderc bg-surface-subtle px-4 py-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-header text-sm font-bold text-accent">
            3D
          </div>
          <div>
            <div className="text-[11px] text-ink-muted">
              {store.settings.displayName} · 个人临床档案
            </div>
            <div className="text-sm font-semibold text-ink-primary">
              {daysSinceLast === null
                ? '开始你的无负担记录'
                : daysSinceLast === 0
                  ? '今日有发作 · 记得休息'
                  : `已连续无痛 ${daysSinceLast} 天`}
            </div>
          </div>
        </div>

        {/* 中央大号数字读数与快捷胶囊 */}
        <div className="flex-1 space-y-2.5 lg:px-3">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <div className="text-[11px] text-ink-muted">近 30 天头痛日</div>
              <div className="mt-0.5 text-2xl font-medium tracking-tight tabular-nums text-ink-primary">
                {summary30.headacheDays}
                <span className="ml-1 text-xs font-normal text-ink-muted">天</span>
              </div>
            </div>
            <div>
              <div className="text-[11px] text-ink-muted">典型偏头痛日</div>
              <div className="mt-0.5 text-2xl font-medium tracking-tight tabular-nums text-ink-primary">
                {summary30.migraineDays}
                <span className="ml-1 text-xs font-normal text-ink-muted">天</span>
              </div>
            </div>
            <div>
              <div className="text-[11px] text-ink-muted">平均 VAS 痛级</div>
              <div className="mt-0.5 text-2xl font-medium tracking-tight tabular-nums text-ink-primary">
                {summary30.avgPain || '—'}
                <span className="ml-1 text-xs font-normal text-ink-muted">/10</span>
              </div>
            </div>
            <div>
              <div className="text-[11px] text-ink-muted">平均单次时长</div>
              <div className="mt-0.5 text-2xl font-medium tracking-tight tabular-nums text-ink-primary">
                {summary30.avgDurationHours || '—'}
                <span className="ml-1 text-xs font-normal text-ink-muted">h</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenNewAttack()}
              className="inline-flex items-center gap-1.5 rounded-full bg-cta px-4 py-2 text-xs font-semibold text-cta-ink transition hover:opacity-90 active:scale-[0.98]"
            >
              <Plus className="h-3.5 w-3.5" />
              正在头痛 · 极速 3D 记录
            </button>
            <button
              type="button"
              onClick={onOpenBreathing}
              className="inline-flex items-center gap-1.5 rounded-full bg-surface-card px-3.5 py-2 text-xs font-medium text-ink-primary shadow-sm transition hover:bg-surface-subtle"
            >
              <Wind className="h-3.5 w-3.5 text-ink-secondary" />
              暗室 4-7-8 放松
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('report')}
              className="inline-flex items-center gap-1.5 rounded-full bg-surface-subtle px-3.5 py-2 text-xs font-medium text-ink-secondary transition hover:bg-surface-card hover:text-ink-primary"
            >
              <FileText className="h-3.5 w-3.5" />
              复诊 A4 报告
            </button>
          </div>
        </div>
      </section>

      {/* 2. 温柔 2 小时药效回访条（复刻图 03 顶部 Balanced EC 状态条） */}
      {pendingMedItem && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-borderc bg-surface-subtle px-4 py-3">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-[11px] font-semibold text-accent-ink">
              <Clock className="h-3 w-3" />
              2h 药效回访
            </span>
            <span className="text-ink-primary">
              {pendingMedItem.episode.date} 服用 <strong>{pendingMedItem.intake.name}</strong> 后 2 小时感觉如何？
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {EFFICACY_OPTIONS.filter((o) => o.id !== 'pending').map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  updateMedEfficacy(
                    pendingMedItem.episode.id,
                    pendingMedItem.intake.id,
                    opt.id as MedEfficacy
                  )
                }
                className="rounded-full border border-borderc bg-surface-card px-3 py-1.5 text-xs font-medium text-ink-primary transition hover:border-ink-primary hover:bg-cta hover:text-cta-ink"
              >
                {opt.label}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 3. 主工作区双栏网格（左：纯白浮雕色彩月历 · 右：MOH 目标区间监测 + 酸橙高亮近期发作列表） */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <MigraineCalendar
            episodes={store.episodes}
            checkins={store.checkins}
            customProtectors={store.settings.customProtectors}
            enableMenstrualTracking={store.settings.enableMenstrualTracking}
            onCreateForDate={(d) => onOpenNewAttack(d)}
            onEditEpisode={onEditEpisode}
            onCloneEpisode={onCloneEpisode}
            onDeleteEpisode={deleteEpisode}
            onUpsertCheckin={upsertCheckin}
          />
        </div>

        <div className="space-y-5 lg:col-span-5">
          {/* 右上：MOH 与临床指标目标区间监控（复刻图 04 TARGET BAND POSITION） */}
          <section className="rounded-[26px] border border-borderc bg-surface-card p-5 shadow-card">
            <div className="mb-2 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-ink-primary">
                  临床红线与 MOH 监控
                </h2>
                <p className="text-[11px] text-ink-muted">
                  {moh.monthKey} · 药物过度使用性头痛安全区间
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  moh.status === 'danger'
                    ? 'bg-coral-bg text-coral-ink'
                    : moh.status === 'caution'
                      ? 'bg-accent text-accent-ink'
                      : 'bg-accent text-accent-ink'
                }`}
              >
                {moh.status === 'danger'
                  ? '高风险'
                  : moh.status === 'caution'
                    ? '接近警戒'
                    : 'On Track'}
              </span>
            </div>

            <div className="mt-1">
              <TargetBandRow
                label="曲普坦 / 复方"
                subLabel="如散利痛 · 红线 ≥10天"
                valueText={`${moh.triptanComboDays} 天`}
                current={moh.triptanComboDays}
                max={14}
                safeMax={10}
                statusText={
                  moh.triptanComboDays >= 10
                    ? '超红线'
                    : moh.triptanComboDays >= 7
                      ? '留意'
                      : '安全'
                }
                statusTone={
                  moh.triptanComboDays >= 10
                    ? 'coral'
                    : moh.triptanComboDays >= 7
                      ? 'lime'
                      : 'neutral'
                }
              />
              <TargetBandRow
                label="单纯 NSAIDs"
                subLabel="如布洛芬 · 红线 ≥15天"
                valueText={`${moh.nsaidSimpleDays} 天`}
                current={moh.nsaidSimpleDays}
                max={20}
                safeMax={15}
                statusText={
                  moh.nsaidSimpleDays >= 15
                    ? '超红线'
                    : moh.nsaidSimpleDays >= 11
                      ? '留意'
                      : '安全'
                }
                statusTone={
                  moh.nsaidSimpleDays >= 15
                    ? 'coral'
                    : moh.nsaidSimpleDays >= 11
                      ? 'lime'
                      : 'neutral'
                }
              />
              <TargetBandRow
                label="吉泮类 (CGRP)"
                subLabel="如瑞美吉泮 · 低 MOH 风险"
                valueText={`${moh.gepantDays} 天`}
                current={moh.gepantDays}
                max={16}
                safeMax={15}
                statusText="低风险"
                statusTone="neutral"
              />
              <TargetBandRow
                label="月头痛日 MHD"
                subLabel="慢性偏头痛界值 15天/月"
                valueText={`${summary30.headacheDays} 天`}
                current={summary30.headacheDays}
                max={22}
                safeMax={15}
                statusText={
                  summary30.headacheDays >= 15
                    ? '高频'
                    : summary30.headacheDays >= 8
                      ? '中频'
                      : '平稳'
                }
                statusTone={
                  summary30.headacheDays >= 15
                    ? 'coral'
                    : summary30.headacheDays >= 8
                      ? 'lime'
                      : 'neutral'
                }
              />
            </div>

            <p className="mt-3 rounded-2xl bg-surface-subtle px-3 py-2 text-[11px] text-ink-secondary">
              {moh.warningText}
            </p>
          </section>

          {/* 右下：近期发作记录流（复刻图 02 Harvest Batches 酸橙首条高亮列） */}
          <section className="rounded-[26px] border border-borderc bg-surface-subtle p-4">
            <div className="mb-3 flex items-center justify-between px-1">
              <span className="text-sm font-semibold text-ink-primary">近期发作记录</span>
              <span className="text-[11px] text-ink-muted">共 {store.episodes.length} 条</span>
            </div>

            <div className="space-y-2.5">
              {store.episodes.length === 0 ? (
                <div className="rounded-2xl bg-surface-card p-6 text-center text-xs text-ink-muted">
                  暂无发作记录，点击上方黑色按钮即可开始 3D 极速记录
                </div>
              ) : (
                store.episodes.slice(0, 4).map((ep, idx) => {
                  const isHero = idx === 0;
                  const meta = getPainMeta(ep.painLevel);
                  const dur = getEpisodeDurationHours(ep);
                  const mainZone = ep.painPoints[0];

                  return (
                    <div
                      key={ep.id}
                      className={`rounded-[20px] p-3.5 transition ${
                        isHero
                          ? 'bg-accent text-accent-ink shadow-sm'
                          : 'border border-borderc bg-surface-card text-ink-primary'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div
                            className={`text-[11px] ${
                              isHero ? 'text-accent-ink opacity-75' : 'text-ink-muted'
                            }`}
                          >
                            {ep.date} ·{' '}
                            {new Date(ep.startTime).toLocaleTimeString('zh-CN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                            {dur > 0 ? ` · ${dur}h` : ''}
                          </div>
                          <div className="mt-0.5 text-sm font-semibold">
                            {mainZone
                              ? `${mainZone.zoneLabel}（${DEPTH_LAYER_META[mainZone.depthLayer].short}${mainZone.depth}%）`
                              : '未标 3D 部位'}
                          </div>
                          <div
                            className={`mt-1 text-[11px] ${
                              isHero ? 'text-accent-ink opacity-80' : 'text-ink-secondary'
                            }`}
                          >
                            {ep.triggers.slice(0, 2).join(' · ') || '未标诱因'}
                            {ep.medications[0] ? ` · 💊 ${ep.medications[0].name}` : ''}
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1.5">
                          <span
                            className="rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-white"
                            style={{ backgroundColor: meta.hex }}
                          >
                            VAS {ep.painLevel}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onCloneEpisode(ep)}
                              className={`rounded-full p-1 transition ${
                                isHero
                                  ? 'hover:bg-black/10'
                                  : 'text-ink-muted hover:bg-surface-subtle hover:text-ink-primary'
                              }`}
                              title="复刻此记录"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditEpisode(ep)}
                              className={`rounded-full p-1 transition ${
                                isHero
                                  ? 'hover:bg-black/10'
                                  : 'text-ink-muted hover:bg-surface-subtle hover:text-ink-primary'
                              }`}
                              title="编辑补全"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>
      </div>

      {/* 底部精简状态条（复刻图 01 底部三联轻盈遥测胶囊） */}
      <section className="grid gap-3 sm:grid-cols-3">
        <div className="flex items-center justify-between rounded-[20px] border border-borderc bg-surface-subtle px-4 py-3">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-ink-muted">
              MENSTRUAL CORRELATION
            </div>
            <div className="mt-0.5 text-xs font-semibold text-ink-primary">
              经期重叠 {summary30.menstrualOverlapCount} 次 ({summary30.menstrualOverlapPct}%)
            </div>
          </div>
          <span className="rounded-full bg-accent px-2.5 py-0.5 text-[10px] font-semibold text-accent-ink">
            追踪中
          </span>
        </div>

        <div className="flex items-center justify-between rounded-[20px] border border-borderc bg-surface-subtle px-4 py-3">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-ink-muted">
              3D ANATOMY ENGINE
            </div>
            <div className="mt-0.5 text-xs font-semibold text-ink-primary">
              Z-Anatomy 708 块解剖结构 · 本地秒开
            </div>
          </div>
          <span className="text-[11px] font-medium text-ink-secondary">Live</span>
        </div>

        <div className="flex items-center justify-between rounded-[20px] border border-borderc bg-surface-subtle px-4 py-3">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-ink-muted">
              DATA SOVEREIGNTY
            </div>
            <div className="mt-0.5 text-xs font-semibold text-ink-primary">
              纯本地隐私存储 · 可选 RLS 云同步
            </div>
          </div>
          <span className="text-[11px] font-medium text-ink-secondary">Private</span>
        </div>
      </section>
    </div>
  );
}
