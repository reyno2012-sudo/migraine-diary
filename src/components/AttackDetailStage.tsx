'use client';

/**
 * [INPUT]: 依赖 src/lib/constants.ts 与 src/types/migraine.ts
 * [OUTPUT]: 导出北欧实验室风格发作记录第二阶段补全表单 AttackDetailStage（起止时间、经期、实时天气气压、分类与自定义诱因、ICHD-3 先兆症状、2h 药效与 24h 饮食备注）
 * [POS]: AttackLoggerModal 的 Stage 2 职责拆分子组件，统一暖石白卡片与酸橙/珊瑚语义色块
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import React, { useState } from 'react';
import { CloudSun, Droplets, Loader2, Plus } from 'lucide-react';
import {
  DEFAULT_RELIEF_METHODS,
  DEFAULT_SYMPTOMS,
  EFFICACY_OPTIONS,
  TRIGGER_CATEGORIES,
} from '@/lib/constants';
import type {
  EpisodeStatus,
  MedEfficacy,
  MedicationIntake,
  WeatherSnapshot,
} from '@/types/migraine';

interface AttackDetailStageProps {
  startTime: string;
  endTime: string;
  status: EpisodeStatus;
  triggers: string[];
  symptoms: string[];
  reliefMethods: string[];
  medications: MedicationIntake[];
  weather?: WeatherSnapshot;
  loadingWeather: boolean;
  duringPeriod: boolean;
  enableMenstrualTracking: boolean;
  dietNotes: string;
  notes: string;
  customTriggers: string[];
  customSymptoms: string[];
  customReliefs: string[];
  onStartTimeChange: (iso: string) => void;
  onEndTimeChange: (iso: string) => void;
  onStatusChange: (status: EpisodeStatus) => void;
  onToggleTrigger: (tag: string) => void;
  onToggleSymptom: (tag: string) => void;
  onToggleRelief: (tag: string) => void;
  onUpdateIntakeEfficacy: (intakeId: string, eff: MedEfficacy) => void;
  onCaptureWeather: () => void;
  onToggleDuringPeriod: () => void;
  onDietNotesChange: (val: string) => void;
  onNotesChange: (val: string) => void;
  onAddCustomTag: (
    kind: 'customTriggers' | 'customSymptoms' | 'customReliefs',
    tag: string
  ) => void;
}

function toLocalDateTimeInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function AttackDetailStage({
  startTime,
  endTime,
  status,
  triggers,
  symptoms,
  reliefMethods,
  medications,
  weather,
  loadingWeather,
  duringPeriod,
  enableMenstrualTracking,
  dietNotes,
  notes,
  customTriggers,
  customSymptoms,
  customReliefs,
  onStartTimeChange,
  onEndTimeChange,
  onStatusChange,
  onToggleTrigger,
  onToggleSymptom,
  onToggleRelief,
  onUpdateIntakeEfficacy,
  onCaptureWeather,
  onToggleDuringPeriod,
  onDietNotesChange,
  onNotesChange,
  onAddCustomTag,
}: AttackDetailStageProps) {
  const [newTrigger, setNewTrigger] = useState('');
  const [newSymptom, setNewSymptom] = useState('');
  const [newRelief, setNewRelief] = useState('');

  return (
    <>
      {/* 时间与状态 + 经期 + 自动天气气压 */}
      <div className="grid gap-3 rounded-[22px] border border-borderc bg-surface-card p-4 shadow-card sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-ink-muted">开始时间</label>
          <input
            type="datetime-local"
            value={toLocalDateTimeInput(startTime)}
            onChange={(e) => {
              if (e.target.value) onStartTimeChange(new Date(e.target.value).toISOString());
            }}
            className="w-full rounded-xl border border-borderc bg-surface-subtle px-3 py-2 text-xs text-ink-primary"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-ink-muted">状态与结束时间</label>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => onStatusChange('ongoing')}
              className={`flex-1 rounded-full border py-2 text-xs font-semibold ${
                status === 'ongoing'
                  ? 'border-coral-border bg-coral-bg text-coral-ink'
                  : 'border-borderc bg-surface-subtle text-ink-secondary'
              }`}
            >
              发作中
            </button>
            <button
              type="button"
              onClick={() => {
                onStatusChange('resolved');
                if (!endTime) onEndTimeChange(new Date().toISOString());
              }}
              className={`flex-1 rounded-full border py-2 text-xs font-semibold ${
                status === 'resolved'
                  ? 'border-accent-border bg-accent text-accent-ink'
                  : 'border-borderc bg-surface-subtle text-ink-secondary'
              }`}
            >
              已缓解
            </button>
          </div>
        </div>

        {status === 'resolved' && (
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-ink-muted">缓解结束时间</label>
            <input
              type="datetime-local"
              value={endTime ? toLocalDateTimeInput(endTime) : ''}
              onChange={(e) => {
                if (e.target.value) onEndTimeChange(new Date(e.target.value).toISOString());
              }}
              className="w-full rounded-xl border border-borderc bg-surface-subtle px-3 py-2 text-xs text-ink-primary"
            />
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
          <button
            type="button"
            disabled={loadingWeather}
            onClick={onCaptureWeather}
            className="inline-flex items-center gap-1.5 rounded-full border border-borderc-strong bg-surface-subtle px-3.5 py-2 text-xs font-medium text-ink-primary hover:bg-surface-base"
          >
            {loadingWeather ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CloudSun className="h-3.5 w-3.5 text-ink-secondary" />
            )}
            {weather ? '刷新实时天气气压' : '自动抓取实时天气与 24h 气压变化'}
          </button>

          {enableMenstrualTracking && (
            <button
              type="button"
              onClick={onToggleDuringPeriod}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium ${
                duringPeriod
                  ? 'border-coral-border bg-coral-bg text-coral-ink'
                  : 'border-borderc bg-surface-subtle text-ink-secondary'
              }`}
            >
              <Droplets className="h-3.5 w-3.5" />
              {duringPeriod ? '处于经期 ✓' : '标记处于经期'}
            </button>
          )}
        </div>

        {weather && (
          <div className="rounded-2xl border border-borderc bg-surface-subtle px-3.5 py-2 text-xs text-ink-secondary sm:col-span-2">
            气象快照：{weather.condition} · {weather.temperatureC}℃ · 湿度 {weather.humidityPct}% ·
            气压 <strong className="text-ink-primary">{weather.pressureHpa} hPa</strong>
            {typeof weather.pressureDelta24h === 'number' && (
              <span
                className={
                  weather.pressureDelta24h <= -4
                    ? 'ml-1.5 rounded-full bg-coral-bg px-2 py-0.5 font-semibold text-coral-ink'
                    : 'ml-1.5'
                }
              >
                24h {weather.pressureDelta24h > 0 ? '+' : ''}
                {weather.pressureDelta24h} hPa
              </span>
            )}
          </div>
        )}
      </div>

      {/* 分类诱因库 + 自定义诱因 */}
      <div className="space-y-3 rounded-[22px] border border-borderc bg-surface-card p-4 shadow-card">
        <div className="text-xs font-semibold text-ink-primary">
          发病诱因（系统预置 + 随时添加您的专属诱因）
        </div>
        {TRIGGER_CATEGORIES.map((cat) => (
          <div key={cat.group}>
            <div className="mb-1.5 text-[11px] text-ink-muted">{cat.group}</div>
            <div className="flex flex-wrap gap-1.5">
              {cat.items.map((item) => {
                const active = triggers.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => onToggleTrigger(item)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      active
                        ? 'border-accent-border bg-accent text-accent-ink'
                        : 'border-borderc bg-surface-subtle text-ink-secondary hover:text-ink-primary'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        {customTriggers.length > 0 && (
          <div>
            <div className="mb-1.5 text-[11px] text-ink-muted">我的自定义诱因</div>
            <div className="flex flex-wrap gap-1.5">
              {customTriggers.map((item) => {
                const active = triggers.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => onToggleTrigger(item)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      active
                        ? 'border-accent-border bg-accent text-accent-ink'
                        : 'border-borderc bg-surface-subtle text-ink-secondary'
                    }`}
                  >
                    ★ {item}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex gap-2 pt-1">
          <input
            type="text"
            value={newTrigger}
            onChange={(e) => setNewTrigger(e.target.value)}
            placeholder="添加自定义诱因（如：味精、坐高铁、换季花粉...）"
            className="flex-1 rounded-full border border-borderc bg-surface-subtle px-4 py-2 text-xs text-ink-primary placeholder:text-ink-muted"
          />
          <button
            type="button"
            onClick={() => {
              const clean = newTrigger.trim();
              if (!clean) return;
              onAddCustomTag('customTriggers', clean);
              if (!triggers.includes(clean)) onToggleTrigger(clean);
              setNewTrigger('');
            }}
            className="inline-flex items-center gap-1 rounded-full bg-cta px-4 py-2 text-xs font-semibold text-cta-ink"
          >
            <Plus className="h-3.5 w-3.5" />
            添加并选中
          </button>
        </div>
      </div>

      {/* 先兆与伴随症状 */}
      <div className="space-y-2.5 rounded-[22px] border border-borderc bg-surface-card p-4 shadow-card">
        <div className="text-xs font-semibold text-ink-primary">先兆与伴随症状（ICHD-3 标准）</div>
        <div className="flex flex-wrap gap-1.5">
          {Array.from(new Set([...DEFAULT_SYMPTOMS, ...customSymptoms])).map((sym) => {
            const active = symptoms.includes(sym);
            return (
              <button
                key={sym}
                type="button"
                onClick={() => onToggleSymptom(sym)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                  active
                    ? 'border-coral-border bg-coral-bg text-coral-ink'
                    : 'border-borderc bg-surface-subtle text-ink-secondary hover:text-ink-primary'
                }`}
              >
                {sym}
              </button>
            );
          })}
        </div>
        <div className="flex gap-2 pt-1">
          <input
            type="text"
            value={newSymptom}
            onChange={(e) => setNewSymptom(e.target.value)}
            placeholder="自定义症状（如：眼皮跳、单侧鼻塞...）"
            className="flex-1 rounded-full border border-borderc bg-surface-subtle px-4 py-2 text-xs text-ink-primary placeholder:text-ink-muted"
          />
          <button
            type="button"
            onClick={() => {
              const clean = newSymptom.trim();
              if (!clean) return;
              onAddCustomTag('customSymptoms', clean);
              if (!symptoms.includes(clean)) onToggleSymptom(clean);
              setNewSymptom('');
            }}
            className="rounded-full border border-borderc-strong bg-surface-subtle px-4 py-2 text-xs font-medium text-ink-primary"
          >
            + 添加
          </button>
        </div>
      </div>

      {/* 已服药物 2 小时药效评估 */}
      {medications.length > 0 && (
        <div className="space-y-2.5 rounded-[22px] border border-borderc bg-surface-card p-4 shadow-card">
          <div className="text-xs font-semibold text-ink-primary">
            本次急性用药 · 2 小时药效评估
          </div>
          {medications.map((m) => (
            <div
              key={m.id}
              className="space-y-2 rounded-2xl border border-borderc bg-surface-subtle p-3"
            >
              <div className="text-xs font-semibold text-ink-primary">
                💊 {m.name}（{m.dose}）
              </div>
              <div className="flex flex-wrap gap-1.5">
                {EFFICACY_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateIntakeEfficacy(m.id, opt.id)}
                    className={`rounded-full border px-3 py-1 text-[11px] font-medium transition ${
                      m.efficacy2h === opt.id
                        ? 'border-ink-primary bg-cta text-cta-ink'
                        : 'border-borderc bg-surface-card text-ink-secondary'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 非药物缓解 + 24 小时饮食与备注 */}
      <div className="space-y-3 rounded-[22px] border border-borderc bg-surface-card p-4 shadow-card">
        <div className="text-xs font-semibold text-ink-primary">非药物缓解方式</div>
        <div className="flex flex-wrap gap-1.5">
          {Array.from(new Set([...DEFAULT_RELIEF_METHODS, ...customReliefs])).map((r) => {
            const active = reliefMethods.includes(r);
            return (
              <button
                key={r}
                type="button"
                onClick={() => onToggleRelief(r)}
                className={`rounded-full border px-3 py-1 text-xs font-medium ${
                  active
                    ? 'border-sage-border bg-sage-bg text-sage-ink'
                    : 'border-borderc bg-surface-subtle text-ink-secondary'
                }`}
              >
                {r}
              </button>
            );
          })}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={newRelief}
            onChange={(e) => setNewRelief(e.target.value)}
            placeholder="添加自定义缓解法..."
            className="flex-1 rounded-full border border-borderc bg-surface-subtle px-4 py-1.5 text-xs text-ink-primary placeholder:text-ink-muted"
          />
          <button
            type="button"
            onClick={() => {
              const clean = newRelief.trim();
              if (!clean) return;
              onAddCustomTag('customReliefs', clean);
              if (!reliefMethods.includes(clean)) onToggleRelief(clean);
              setNewRelief('');
            }}
            className="rounded-full border border-borderc-strong bg-surface-subtle px-4 py-1.5 text-xs font-medium text-ink-primary"
          >
            + 添加
          </button>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-ink-muted">
            发作前 24 小时可疑饮食（如含麸质面食、咖啡、红酒、漏餐）
          </label>
          <input
            type="text"
            value={dietNotes}
            onChange={(e) => onDietNotesChange(e.target.value)}
            placeholder="选填，便于排查食物敏感"
            className="w-full rounded-xl border border-borderc bg-surface-subtle px-3.5 py-2 text-xs text-ink-primary placeholder:text-ink-muted"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-ink-muted">补充病程备注</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            placeholder="记录任何特殊感受（如先兆持续时长、缓解后疲倦等）"
            className="w-full rounded-xl border border-borderc bg-surface-subtle px-3.5 py-2 text-xs text-ink-primary placeholder:text-ink-muted"
          />
        </div>
      </div>
    </>
  );
}
