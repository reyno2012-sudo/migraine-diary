'use client';

/**
 * [INPUT]: 依赖 src/types/migraine.ts、src/lib/constants.ts 与 src/lib/clinical-engine.ts
 * [OUTPUT]: 导出北欧实验室风格色彩深浅偏头痛日历 MigraineCalendar（纯白浮雕大卡 + 暖石灰石网格 + 温和痛感色深 + 酸橙无痛打卡点 + 柔和珊瑚经期带）
 * [POS]: 首页左侧主时间视图，直观呈现每日痛级深浅、无痛基线与经期重叠
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Droplets,
  Edit3,
  Pill,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { DEFAULT_PROTECTORS, DEPTH_LAYER_META, getPainMeta } from '@/lib/constants';
import { expandEpisodeDates, formatDateKey, getEpisodeDurationHours } from '@/lib/clinical-engine';
import type { DailyCheckin, MigraineEpisode } from '@/types/migraine';

interface MigraineCalendarProps {
  episodes: MigraineEpisode[];
  checkins: DailyCheckin[];
  customProtectors: string[];
  enableMenstrualTracking: boolean;
  onCreateForDate: (date: string) => void;
  onEditEpisode: (ep: MigraineEpisode) => void;
  onCloneEpisode: (ep: MigraineEpisode) => void;
  onDeleteEpisode: (id: string) => void;
  onUpsertCheckin: (checkin: DailyCheckin) => void;
}

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];

export default function MigraineCalendar({
  episodes,
  checkins,
  customProtectors,
  enableMenstrualTracking,
  onCreateForDate,
  onEditEpisode,
  onCloneEpisode,
  onDeleteEpisode,
  onUpsertCheckin,
}: MigraineCalendarProps) {
  const todayKey = formatDateKey(new Date());
  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);

  const episodesByDate = useMemo(() => {
    const map = new Map<string, MigraineEpisode[]>();
    for (const ep of episodes) {
      for (const d of expandEpisodeDates(ep)) {
        const list = map.get(d) ?? [];
        list.push(ep);
        map.set(d, list);
      }
    }
    return map;
  }, [episodes]);

  const checkinByDate = useMemo(() => {
    const map = new Map<string, DailyCheckin>();
    for (const c of checkins) map.set(c.date, c);
    return map;
  }, [checkins]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    const startOffset = (firstDay.getDay() + 6) % 7;

    const cells: Array<{ dateKey: string | null; dayNum?: number }> = [];
    for (let i = 0; i < startOffset; i += 1) cells.push({ dateKey: null });
    for (let d = 1; d <= totalDays; d += 1) {
      const key = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ dateKey: key, dayNum: d });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const selectedEpisodes = episodesByDate.get(selectedDate) ?? [];
  const selectedCheckin = checkinByDate.get(selectedDate);
  const allProtectors = useMemo(
    () => Array.from(new Set([...DEFAULT_PROTECTORS, ...customProtectors])),
    [customProtectors]
  );

  const togglePainFree = () => {
    const cur = selectedCheckin ?? {
      date: selectedDate,
      painFree: false,
      isPeriodDay: false,
      protectors: [],
      exposedTriggers: [],
    };
    onUpsertCheckin({ ...cur, painFree: !cur.painFree });
  };

  const togglePeriodDay = () => {
    const cur = selectedCheckin ?? {
      date: selectedDate,
      painFree: selectedEpisodes.length === 0,
      isPeriodDay: false,
      protectors: [],
      exposedTriggers: [],
    };
    onUpsertCheckin({ ...cur, isPeriodDay: !cur.isPeriodDay });
  };

  const toggleProtector = (tag: string) => {
    const cur = selectedCheckin ?? {
      date: selectedDate,
      painFree: selectedEpisodes.length === 0,
      isPeriodDay: false,
      protectors: [],
      exposedTriggers: [],
    };
    const exists = cur.protectors.includes(tag);
    onUpsertCheckin({
      ...cur,
      painFree: selectedEpisodes.length === 0 ? true : cur.painFree,
      protectors: exists ? cur.protectors.filter((t) => t !== tag) : [...cur.protectors, tag],
    });
  };

  return (
    <section className="rounded-[26px] border border-borderc bg-surface-card p-5 shadow-card">
      {/* 头部月份导航 */}
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-ink-primary">
            {viewYear} 年 {viewMonth + 1} 月 · 偏头痛色彩月历
          </h2>
          <p className="text-[11px] text-ink-muted">
            色块越深代表痛级越高 · 酸橙圆点代表无痛基线日
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            className="rounded-full border border-borderc bg-surface-subtle p-2 text-ink-secondary transition hover:bg-surface-base hover:text-ink-primary"
            aria-label="上一月"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setViewYear(now.getFullYear());
              setViewMonth(now.getMonth());
              setSelectedDate(todayKey);
            }}
            className="rounded-full border border-borderc bg-surface-subtle px-3 py-1.5 text-xs font-medium text-ink-secondary hover:bg-surface-base hover:text-ink-primary"
          >
            今天
          </button>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            className="rounded-full border border-borderc bg-surface-subtle p-2 text-ink-secondary transition hover:bg-surface-base hover:text-ink-primary"
            aria-label="下一月"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 星期表头 */}
      <div className="mb-2 grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium text-ink-muted">
        {WEEKDAYS.map((w) => (
          <div key={w}>{w}</div>
        ))}
      </div>

      {/* 日期色块网格 */}
      <div className="grid grid-cols-7 gap-1.5">
        {calendarCells.map((cell, idx) => {
          if (!cell.dateKey) return <div key={`empty-${idx}`} className="h-12 sm:h-14" />;

          const dayEps = episodesByDate.get(cell.dateKey) ?? [];
          const checkin = checkinByDate.get(cell.dateKey);
          const maxPain = dayEps.reduce((m, e) => Math.max(m, e.painLevel), 0);
          const hasAcuteMed = dayEps.some((e) => e.medications.length > 0);
          const isPeriod =
            enableMenstrualTracking &&
            Boolean(checkin?.isPeriodDay || dayEps.some((e) => e.duringPeriod));
          const isPainFreeChecked = dayEps.length === 0 && Boolean(checkin?.painFree);
          const isSelected = cell.dateKey === selectedDate;
          const isToday = cell.dateKey === todayKey;
          const painMeta = maxPain > 0 ? getPainMeta(maxPain) : null;

          return (
            <button
              key={cell.dateKey}
              type="button"
              onClick={() => setSelectedDate(cell.dateKey!)}
              style={
                painMeta
                  ? {
                      backgroundColor: painMeta.softBg,
                      borderColor: isSelected ? 'var(--ink-primary)' : painMeta.border,
                    }
                  : undefined
              }
              className={`relative flex h-12 flex-col items-center justify-between rounded-2xl border p-1.5 transition sm:h-14 ${
                !painMeta
                  ? isSelected
                    ? 'border-ink-primary bg-accent-soft'
                    : isPeriod
                      ? 'border-coral-border bg-coral-bg'
                      : 'border-borderc bg-surface-subtle hover:border-borderc-strong'
                  : ''
              } ${isSelected ? 'ring-1 ring-ink-primary' : ''}`}
            >
              <div className="flex w-full items-center justify-between">
                <span
                  className={`text-xs font-medium tabular-nums ${
                    isToday
                      ? 'rounded-full bg-cta px-1.5 py-0.5 text-[10px] font-bold leading-none text-cta-ink'
                      : 'text-ink-primary'
                  }`}
                >
                  {cell.dayNum}
                </span>
                {hasAcuteMed && (
                  <Pill className="h-2.5 w-2.5 text-ink-secondary" aria-label="当日有急性用药" />
                )}
              </div>

              <div className="flex w-full items-center justify-between gap-1">
                {painMeta ? (
                  <span
                    className="rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums text-white"
                    style={{ backgroundColor: painMeta.hex }}
                  >
                    {maxPain}
                  </span>
                ) : isPainFreeChecked ? (
                  <span
                    className="h-2.5 w-2.5 rounded-full bg-accent ring-1 ring-ink-primary/20"
                    title="无痛打卡日"
                  />
                ) : (
                  <span className="h-2 w-2" />
                )}

                {isPeriod && (
                  <span className="h-1.5 w-3 rounded-full bg-coral-ink opacity-70" title="经期" />
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* 颜色深浅图例 */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-borderc pt-3 text-[11px] text-ink-muted">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-accent ring-1 ring-ink-primary/20" />
            无痛基线
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: getPainMeta(2).hex }} />
            轻 1-3
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: getPainMeta(5).hex }} />
            中 4-6
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: getPainMeta(8).hex }} />
            重 7-8
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: getPainMeta(10).hex }} />
            极重 9-10
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          {enableMenstrualTracking && (
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-3 rounded-full border border-coral-border bg-coral-bg" />
              经期
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <Pill className="h-3 w-3 text-ink-secondary" />
            用药
          </span>
        </div>
      </div>

      {/* 选中日期检查面板（暖石内凹槽 + 纯白卡片） */}
      <div className="mt-4 rounded-[22px] border border-borderc bg-surface-subtle p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-sm font-semibold tabular-nums text-ink-primary">
              {selectedDate}
            </span>
            <span className="ml-2 text-xs text-ink-muted">
              {selectedEpisodes.length > 0
                ? `${selectedEpisodes.length} 条发作记录`
                : selectedCheckin?.painFree
                  ? '已打卡无痛日'
                  : '暂无头痛记录'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {selectedEpisodes.length === 0 && (
              <button
                type="button"
                onClick={togglePainFree}
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                  selectedCheckin?.painFree
                    ? 'border-accent-border bg-accent text-accent-ink'
                    : 'border-borderc bg-surface-card text-ink-secondary hover:text-ink-primary'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {selectedCheckin?.painFree ? '无痛打卡 ✓' : '无痛打卡'}
              </button>
            )}

            {enableMenstrualTracking && (
              <button
                type="button"
                onClick={togglePeriodDay}
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                  selectedCheckin?.isPeriodDay
                    ? 'border-coral-border bg-coral-bg text-coral-ink'
                    : 'border-borderc bg-surface-card text-ink-secondary hover:text-ink-primary'
                }`}
              >
                <Droplets className="h-3.5 w-3.5" />
                经期
              </button>
            )}

            <button
              type="button"
              onClick={() => onCreateForDate(selectedDate)}
              className="inline-flex items-center gap-1 rounded-full bg-cta px-3.5 py-1.5 text-xs font-semibold text-cta-ink"
            >
              <Plus className="h-3.5 w-3.5" />
              记一次发作
            </button>
          </div>
        </div>

        {/* 当日发作详情列表 */}
        {selectedEpisodes.length > 0 && (
          <div className="mb-3 space-y-2">
            {selectedEpisodes.map((ep) => {
              const meta = getPainMeta(ep.painLevel);
              const duration = getEpisodeDurationHours(ep);
              return (
                <div
                  key={ep.id}
                  className="rounded-2xl border border-borderc bg-surface-card p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold tabular-nums text-white"
                        style={{ backgroundColor: meta.hex }}
                      >
                        {ep.painLevel}
                      </span>
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-ink-primary">
                          <span>
                            {new Date(ep.startTime).toLocaleTimeString('zh-CN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          {duration > 0 && (
                            <span className="font-normal text-ink-muted">· 持续 {duration}h</span>
                          )}
                          {ep.status === 'ongoing' && (
                            <span className="rounded-full bg-coral-bg px-2 py-0.5 text-[10px] text-coral-ink">
                              发作中
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-[11px] text-ink-secondary">
                          {ep.painPoints.length > 0
                            ? ep.painPoints
                                .map(
                                  (p) =>
                                    `${p.zoneLabel}(${DEPTH_LAYER_META[p.depthLayer].short}${p.depth}%)`
                                )
                                .join(' → ')
                            : '未标 3D 部位'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onCloneEpisode(ep)}
                        className="rounded-full p-1.5 text-ink-muted hover:bg-surface-subtle hover:text-ink-primary"
                        title="复刻此记录到今天"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditEpisode(ep)}
                        className="rounded-full p-1.5 text-ink-muted hover:bg-surface-subtle hover:text-ink-primary"
                        title="编辑补全"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteEpisode(ep.id)}
                        className="rounded-full p-1.5 text-ink-muted hover:bg-coral-bg hover:text-coral-ink"
                        title="删除记录"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px]">
                    {ep.medications.map((m) => (
                      <span
                        key={m.id}
                        className="inline-flex items-center gap-1 rounded-full bg-olive px-2.5 py-0.5 text-olive-ink"
                      >
                        💊 {m.name} {m.dose}
                      </span>
                    ))}
                    {ep.triggers.map((t) => (
                      <span
                        key={t}
                        className="rounded-full bg-surface-subtle px-2.5 py-0.5 text-ink-secondary"
                      >
                        #{t}
                      </span>
                    ))}
                    {ep.symptoms.slice(0, 4).map((s) => (
                      <span
                        key={s}
                        className="rounded-full bg-coral-bg px-2.5 py-0.5 text-coral-ink"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* 保护因子勾选（N1-Headache 科学交叉验证） */}
        <div className="border-t border-borderc pt-3">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] text-ink-muted">
            <ShieldCheck className="h-3.5 w-3.5 text-sage-ink" />
            <span>当日保护因子打卡（帮助系统对比哪些习惯真正防住了偏头痛）：</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {allProtectors.map((tag) => {
              const active = selectedCheckin?.protectors.includes(tag) ?? false;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleProtector(tag)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                    active
                      ? 'border-accent-border bg-accent text-accent-ink'
                      : 'border-borderc bg-surface-card text-ink-secondary hover:border-borderc-strong hover:text-ink-primary'
                  }`}
                >
                  {active ? '✓ ' : '+ '}
                  {tag}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
