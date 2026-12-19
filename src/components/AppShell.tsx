'use client';

/**
 * [INPUT]: 依赖 ThemeModeProvider、HomeView、AnalyticsView、DoctorReportView、SettingsView、AttackLoggerModal 与 BreathingCalmModal
 * [OUTPUT]: 导出北欧实验室风格主外壳 AppShell（含标志性橄榄炭灰弧形顶栏、胶囊导航、酸橙护眼切换徽章、圆角暖石画布框架与移动端底栏）
 * [POS]: 顶层布局与导航调度壳，串联四大业务视图并兼容 525nm 暗绿护眼态与打印隐藏
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import React, { useState } from 'react';
import {
  BarChart3,
  CalendarDays,
  Eye,
  FileText,
  Plus,
  Settings,
  Sun,
  Wind,
} from 'lucide-react';
import AnalyticsView from '@/components/AnalyticsView';
import AttackLoggerModal from '@/components/AttackLoggerModal';
import BreathingCalmModal from '@/components/BreathingCalmModal';
import DoctorReportView from '@/components/DoctorReportView';
import HomeView from '@/components/HomeView';
import SettingsView from '@/components/SettingsView';
import { useMigraineStore } from '@/components/ThemeModeProvider';
import { formatDateKey } from '@/lib/clinical-engine';
import type { MigraineEpisode } from '@/types/migraine';

type NavTab = 'home' | 'analytics' | 'report' | 'settings';

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: '日历动态', icon: CalendarDays },
  { id: 'analytics', label: '3D 洞察', icon: BarChart3 },
  { id: 'report', label: '复诊报告', icon: FileText },
  { id: 'settings', label: '药箱设置', icon: Settings },
];

export default function AppShell() {
  const { store, hydrated, visualMode, toggleVisualMode, upsertEpisode, addCustomTag } =
    useMigraineStore();

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [loggerOpen, setLoggerOpen] = useState(false);
  const [loggerKey, setLoggerKey] = useState(0);
  const [loggerInitialDate, setLoggerInitialDate] = useState<string | undefined>(undefined);
  const [editingEpisode, setEditingEpisode] = useState<MigraineEpisode | null>(null);
  const [breathingOpen, setBreathingOpen] = useState(false);
  const [sootheToast, setSootheToast] = useState<string | null>(null);

  const openNewAttack = (date?: string) => {
    setEditingEpisode(null);
    setLoggerInitialDate(date);
    setLoggerKey((k) => k + 1);
    setLoggerOpen(true);
  };

  const openEditAttack = (ep: MigraineEpisode) => {
    setEditingEpisode(ep);
    setLoggerInitialDate(ep.date);
    setLoggerKey((k) => k + 1);
    setLoggerOpen(true);
  };

  const handleCloneEpisode = (ep: MigraineEpisode) => {
    const now = new Date();
    const cloned: MigraineEpisode = {
      ...ep,
      id: `ep-${Date.now()}`,
      date: formatDateKey(now),
      startTime: now.toISOString(),
      endTime: undefined,
      status: 'ongoing',
      medications: ep.medications.map((m, i) => ({
        ...m,
        id: `mi-cl-${Date.now()}-${i}`,
        takenAt: now.toISOString(),
        efficacy2h: 'pending',
      })),
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    setEditingEpisode(cloned);
    setLoggerInitialDate(cloned.date);
    setLoggerKey((k) => k + 1);
    setLoggerOpen(true);
  };

  const handleSaveEpisode = (episode: MigraineEpisode, openBreathingAfter?: boolean) => {
    upsertEpisode(episode);
    setLoggerOpen(false);
    setEditingEpisode(null);
    if (openBreathingAfter) {
      setBreathingOpen(true);
    } else {
      setSootheToast('已温柔记下本次发作。建议调低光线休息，2 小时后可一键标记药效。');
      setTimeout(() => setSootheToast(null), 5500);
    }
  };

  const isGreen = visualMode === 'green525';

  return (
    <div className="min-h-screen bg-surface-outer pb-24 text-ink-primary sm:px-5 sm:py-6 md:pb-10">
      {/* 居中圆角暖石灰石主框架（完全还原参考图浮雕大画布） */}
      <div className="mx-auto min-h-[calc(100vh-3rem)] max-w-[1160px] overflow-hidden bg-surface-base sm:rounded-[30px] sm:border sm:border-borderc sm:shadow-shell">
        {/* 标志性弧形橄榄炭灰顶栏 */}
        <header className="no-print relative flex h-[68px] w-full items-center bg-surface-header">
          {/* 左侧暖石品牌耳区 + 有机 S 弧过渡 */}
          <div className="relative z-10 flex h-full shrink-0 items-center bg-surface-base pl-5 pr-3 sm:pl-7 sm:pr-4">
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className="flex items-center gap-2.5 text-left"
            >
              <span
                className="h-3 w-3 rounded-full bg-accent shadow-[0_0_0_3px_var(--accent-soft)]"
                aria-hidden="true"
              />
              <span className="text-lg font-semibold tracking-tight text-ink-primary">
                偏头痛日历
              </span>
            </button>

            {/* 顶部 5px 深橄榄连桥（与参考图左上角平滑圆弧一致） */}
            <div className="pointer-events-none absolute left-0 right-0 top-0 h-[5px] bg-surface-header" />
          </div>

          {/* S 型平滑弧线衔接 SVG */}
          <svg
            viewBox="0 0 68 68"
            preserveAspectRatio="none"
            className="pointer-events-none -ml-[1px] h-full w-11 shrink-0 sm:w-16"
            aria-hidden="true"
          >
            <path
              d="M0,5 L14,5 C36,5 40,68 68,68 L0,68 Z"
              fill="var(--bg-base)"
            />
          </svg>

          {/* 中央胶囊导航条（桌面端） */}
          <nav className="hidden flex-1 items-center justify-center gap-2 px-2 md:flex">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium transition ${
                    active
                      ? 'bg-surface-card text-ink-primary shadow-sm'
                      : isGreen
                        ? 'bg-surface-navpill text-ink-secondary hover:text-ink-primary'
                        : 'bg-surface-navpill text-[#2a2b26] hover:bg-white/85'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 opacity-80" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* 右侧胶囊：525nm 护眼一键切换（复刻 AL 酸橙圆标用户胶囊） */}
          <div className="ml-auto flex items-center gap-2 pr-4 sm:pr-6">
            <button
              type="button"
              onClick={toggleVisualMode}
              title="切换 525nm 窄带绿光发作护眼模式"
              className="inline-flex items-center gap-2 rounded-full bg-white/12 py-1 pl-1.5 pr-3 text-xs font-medium text-white/95 transition hover:bg-white/20"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-accent-ink">
                {isGreen ? <Sun className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </span>
              <span className="hidden sm:inline">{isGreen ? '切回暖石' : '525nm 护眼'}</span>
              <span className="sm:hidden">{isGreen ? '暖石' : '护眼'}</span>
            </button>
          </div>
        </header>

        {/* 温柔安抚提示条 */}
        {sootheToast && (
          <div className="no-print px-4 pt-4 sm:px-7">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-accent-border bg-accent px-4 py-3 text-xs font-medium text-accent-ink">
              <span>{sootheToast}</span>
              <button
                type="button"
                onClick={() => setBreathingOpen(true)}
                className="inline-flex items-center gap-1 rounded-full bg-cta px-3 py-1 text-[11px] font-medium text-cta-ink"
              >
                <Wind className="h-3.5 w-3.5" />
                开启暗室 4-7-8 呼吸
              </button>
            </div>
          </div>
        )}

        {/* 主内容区域 */}
        <main className="px-4 py-5 sm:px-7 sm:py-6">
          {!hydrated ? (
            <div className="flex h-64 items-center justify-center text-xs text-ink-muted">
              正在加载本地偏头痛日历...
            </div>
          ) : (
            <>
              {activeTab === 'home' && (
                <HomeView
                  onOpenNewAttack={openNewAttack}
                  onEditEpisode={openEditAttack}
                  onCloneEpisode={handleCloneEpisode}
                  onOpenBreathing={() => setBreathingOpen(true)}
                  onNavigateTab={setActiveTab}
                />
              )}
              {activeTab === 'analytics' && <AnalyticsView />}
              {activeTab === 'report' && <DoctorReportView />}
              {activeTab === 'settings' && <SettingsView />}
            </>
          )}
        </main>

        {/* 页面底部：医学免责声明与 REYNO Lab 署名 */}
        <footer className="no-print border-t border-borderc bg-surface-subtle px-5 py-4 sm:px-7">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <p className="max-w-3xl text-[11px] leading-relaxed text-ink-muted">
              <strong className="font-semibold text-ink-secondary">医学免责声明：</strong>
              本应用仅用于偏头痛患者日常发作情况、用药与诱因的个人记录与整理，不构成任何医学诊断、处方或治疗建议，亦不能替代专业神经内科医生的面对面诊疗。若出现突发剧烈“雷击样”头痛，或伴随高热、意识障碍、肢体无力/麻木、言语不清等异常警示症状，请立即前往医院急诊就医。
            </p>
            <div className="flex shrink-0 items-center gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-borderc bg-surface-card px-3 py-1 font-semibold text-ink-primary">
                <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
                REYNO Lab
              </span>
              <a
                href="mailto:reyno@live.cn"
                className="font-medium text-ink-secondary underline decoration-dotted underline-offset-2 transition hover:text-ink-primary"
              >
                reyno@live.cn
              </a>
            </div>
          </div>
        </footer>
      </div>

      {/* 移动端固定底部胶囊导航栏 */}
      <nav className="no-print fixed bottom-0 left-0 right-0 z-30 border-t border-borderc bg-surface-card px-2 pb-[env(safe-area-inset-bottom)] pt-1.5 backdrop-blur-md md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-5 items-center">
          {NAV_ITEMS.slice(0, 2).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center gap-1 py-1.5 text-[11px] ${
                  active ? 'font-semibold text-ink-primary' : 'text-ink-muted'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => openNewAttack()}
              className="-mt-5 flex h-14 w-14 items-center justify-center rounded-full bg-cta text-cta-ink shadow-card ring-4 ring-surface-base active:scale-95"
              aria-label="极速记录偏头痛"
            >
              <Plus className="h-6 w-6 stroke-[2.4]" />
            </button>
          </div>

          {NAV_ITEMS.slice(2).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center gap-1 py-1.5 text-[11px] ${
                  active ? 'font-semibold text-ink-primary' : 'text-ink-muted'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* 两段式 3D 发作记录弹窗 */}
      {loggerOpen && (
        <AttackLoggerModal
          key={loggerKey}
          open={loggerOpen}
          initialDate={loggerInitialDate}
          editingEpisode={editingEpisode}
          lastEpisode={store.episodes[0] ?? null}
          cabinet={store.settings.medications}
          customTriggers={store.settings.customTriggers}
          customSymptoms={store.settings.customSymptoms}
          customReliefs={store.settings.customReliefs}
          enableMenstrualTracking={store.settings.enableMenstrualTracking}
          visualMode={visualMode}
          aiSettings={store.settings.ai}
          onAddCustomTag={addCustomTag}
          onSave={handleSaveEpisode}
          onClose={() => {
            setLoggerOpen(false);
            setEditingEpisode(null);
          }}
        />
      )}

      {/* 525nm 暗室呼吸放松弹窗 */}
      <BreathingCalmModal open={breathingOpen} onClose={() => setBreathingOpen(false)} />
    </div>
  );
}
