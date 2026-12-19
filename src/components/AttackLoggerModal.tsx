'use client';

/**
 * [INPUT]: 依赖 Head3DPainPicker、VoiceAIBar、AttackDetailStage、src/lib/weather.ts、src/lib/constants.ts 与 src/lib/clinical-engine.ts
 * [OUTPUT]: 导出两段式偏头痛发作记录主弹窗 AttackLoggerModal（Stage 1 极速 3D 定位+痛级色阶+药箱+语音录入，Stage 2 委托 AttackDetailStage 补全）
 * [POS]: 核心发作采集容器，解决剧痛期录入负担并输出结构化神经内科临床数据
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import React, { useMemo, useState } from 'react';
import { Check, Copy, Pill, Sparkles, Wind, X } from 'lucide-react';
import AttackDetailStage from '@/components/AttackDetailStage';
import Head3DPainPicker from '@/components/head3d/Head3DPainPicker';
import VoiceAIBar from '@/components/VoiceAIBar';
import type { ParsedVoiceAttack } from '@/lib/ai-parser';
import { ANATOMICAL_PRESETS, getDepthLayer, getPainMeta } from '@/lib/constants';
import { formatDateKey, inferMigraineDay } from '@/lib/clinical-engine';
import { fetchWeatherSnapshot } from '@/lib/weather';
import type {
  AISettings,
  EpisodeStatus,
  MedEfficacy,
  MedicationIntake,
  MedicationItem,
  MigraineEpisode,
  PainPoint3D,
  VisualMode,
  WeatherSnapshot,
} from '@/types/migraine';

interface AttackLoggerModalProps {
  open: boolean;
  initialDate?: string;
  editingEpisode?: MigraineEpisode | null;
  lastEpisode?: MigraineEpisode | null;
  cabinet: MedicationItem[];
  customTriggers: string[];
  customSymptoms: string[];
  customReliefs: string[];
  enableMenstrualTracking: boolean;
  visualMode: VisualMode;
  aiSettings: AISettings;
  onAddCustomTag: (
    kind: 'customTriggers' | 'customSymptoms' | 'customReliefs',
    tag: string
  ) => void;
  onSave: (episode: MigraineEpisode, openBreathingAfter?: boolean) => void;
  onClose: () => void;
}

function defaultStartForDate(dateKey?: string): string {
  const now = new Date();
  if (!dateKey || dateKey === formatDateKey(now)) return now.toISOString();
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1, now.getHours(), now.getMinutes());
  return dt.toISOString();
}

export default function AttackLoggerModal({
  open,
  initialDate,
  editingEpisode,
  lastEpisode,
  cabinet,
  customTriggers,
  customSymptoms,
  customReliefs,
  enableMenstrualTracking,
  visualMode,
  aiSettings,
  onAddCustomTag,
  onSave,
  onClose,
}: AttackLoggerModalProps) {
  const [stage, setStage] = useState<'quick' | 'detail'>('quick');
  const [startTime, setStartTime] = useState<string>(() =>
    editingEpisode ? editingEpisode.startTime : defaultStartForDate(initialDate)
  );
  const [endTime, setEndTime] = useState<string>(() => editingEpisode?.endTime ?? '');
  const [status, setStatus] = useState<EpisodeStatus>(() =>
    editingEpisode ? editingEpisode.status : 'ongoing'
  );
  const [painLevel, setPainLevel] = useState<number>(() => editingEpisode?.painLevel ?? 6);
  const [painPoints, setPainPoints] = useState<PainPoint3D[]>(() => {
    if (editingEpisode) return editingEpisode.painPoints;
    const preset = ANATOMICAL_PRESETS[0];
    return [
      {
        id: `pt-init-${Date.now()}`,
        surfacePos: [...preset.surfacePos],
        normal: [...preset.normal],
        depth: preset.defaultDepth,
        depthLayer: getDepthLayer(preset.defaultDepth),
        zoneId: preset.zoneId,
        zoneLabel: preset.label,
        intensity: 6,
        quality: 'throbbing',
        isPrimary: true,
      },
    ];
  });
  const [triggers, setTriggers] = useState<string[]>(() => editingEpisode?.triggers ?? []);
  const [symptoms, setSymptoms] = useState<string[]>(() => editingEpisode?.symptoms ?? []);
  const [reliefMethods, setReliefMethods] = useState<string[]>(
    () => editingEpisode?.reliefMethods ?? []
  );
  const [medications, setMedications] = useState<MedicationIntake[]>(
    () => editingEpisode?.medications ?? []
  );
  const [weather, setWeather] = useState<WeatherSnapshot | undefined>(
    () => editingEpisode?.weather
  );
  const [loadingWeather, setLoadingWeather] = useState(false);
  const [duringPeriod, setDuringPeriod] = useState<boolean>(
    () => editingEpisode?.duringPeriod ?? false
  );
  const [dietNotes, setDietNotes] = useState<string>(() => editingEpisode?.dietNotes ?? '');
  const [notes, setNotes] = useState<string>(() => editingEpisode?.notes ?? '');

  const acuteCabinet = useMemo(() => cabinet.filter((m) => m.isAcute), [cabinet]);
  const painMeta = getPainMeta(painLevel);

  if (!open) return null;

  const toggleItem = (list: string[], value: string, setter: (next: string[]) => void) => {
    setter(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
  };

  const handlePainLevelChange = (nextLevel: number) => {
    setPainLevel(nextLevel);
    setPainPoints((prev) => prev.map((p) => ({ ...p, intensity: nextLevel })));
  };

  const toggleCabinetMed = (med: MedicationItem) => {
    const exists = medications.some((m) => m.medicationId === med.id);
    if (exists) {
      setMedications((prev) => prev.filter((m) => m.medicationId !== med.id));
    } else {
      setMedications((prev) => [
        ...prev,
        {
          id: `mi-${Date.now()}-${med.id}`,
          medicationId: med.id,
          name: med.name,
          dose: med.defaultDose,
          category: med.category,
          takenAt: new Date().toISOString(),
          efficacy2h: 'pending',
        },
      ]);
    }
  };

  const updateIntakeEfficacy = (intakeId: string, eff: MedEfficacy) => {
    setMedications((prev) =>
      prev.map((m) => (m.id === intakeId ? { ...m, efficacy2h: eff } : m))
    );
  };

  const applyCloneLast = () => {
    if (!lastEpisode) return;
    setPainLevel(lastEpisode.painLevel);
    setPainPoints(
      lastEpisode.painPoints.map((p, idx) => ({ ...p, id: `pt-clone-${Date.now()}-${idx}` }))
    );
    setTriggers([...lastEpisode.triggers]);
    setSymptoms([...lastEpisode.symptoms]);
    setReliefMethods([...lastEpisode.reliefMethods]);
    setMedications(
      lastEpisode.medications.map((m, idx) => ({
        ...m,
        id: `mi-clone-${Date.now()}-${idx}`,
        takenAt: new Date().toISOString(),
        efficacy2h: 'pending',
      }))
    );
  };

  const applyVoiceParsed = (parsed: ParsedVoiceAttack) => {
    if (parsed.painLevel) handlePainLevelChange(parsed.painLevel);
    if (parsed.painPoints.length > 0) setPainPoints(parsed.painPoints);
    if (parsed.triggers.length > 0) {
      setTriggers((prev) => Array.from(new Set([...prev, ...parsed.triggers])));
    }
    if (parsed.symptoms.length > 0) {
      setSymptoms((prev) => Array.from(new Set([...prev, ...parsed.symptoms])));
    }
    if (parsed.reliefMethods.length > 0) {
      setReliefMethods((prev) => Array.from(new Set([...prev, ...parsed.reliefMethods])));
    }
    if (parsed.medications.length > 0) {
      setMedications((prev) => {
        const existingNames = new Set(prev.map((m) => m.name));
        return [...prev, ...parsed.medications.filter((m) => !existingNames.has(m.name))];
      });
    }
    if (parsed.duringPeriod) setDuringPeriod(true);
    if (typeof parsed.startHour === 'number') {
      const d = new Date(startTime);
      d.setHours(parsed.startHour, parsed.startMinute ?? 0, 0, 0);
      setStartTime(d.toISOString());
    }
    setNotes((prev) => (prev ? `${prev}\n${parsed.summaryNote}` : parsed.summaryNote));
  };

  const handleCaptureWeather = async () => {
    setLoadingWeather(true);
    try {
      const snap = await fetchWeatherSnapshot();
      setWeather(snap);
      if (snap.pressureDelta24h !== undefined && snap.pressureDelta24h <= -4) {
        setTriggers((prev) => (prev.includes('气压骤降') ? prev : [...prev, '气压骤降']));
      }
    } catch {
      setWeather({
        temperatureC: 16,
        humidityPct: 58,
        pressureHpa: 1009,
        pressureDelta24h: -3.2,
        condition: '阴转多云（手动参考）',
        capturedAt: new Date().toISOString(),
      });
    } finally {
      setLoadingWeather(false);
    }
  };

  const handleCommit = (openBreathingAfter = false) => {
    const startDt = new Date(startTime);
    const validStart = Number.isNaN(startDt.getTime()) ? new Date() : startDt;

    const nextEpisode: MigraineEpisode = {
      id: editingEpisode?.id ?? `ep-${Date.now()}`,
      date: formatDateKey(validStart),
      startTime: validStart.toISOString(),
      endTime: status === 'resolved' ? endTime || new Date().toISOString() : endTime || undefined,
      status,
      painLevel,
      isMigraineDay: inferMigraineDay({ painLevel, symptoms, painPoints }),
      painPoints,
      symptoms,
      triggers,
      medications,
      reliefMethods,
      weather,
      dietNotes: dietNotes.trim() || undefined,
      notes: notes.trim() || undefined,
      duringPeriod,
      createdAt: editingEpisode?.createdAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    onSave(nextEpisode, openBreathingAfter);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/55 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[28px] border border-borderc-strong bg-surface-base shadow-shell sm:rounded-[28px]">
        {/* 顶栏（复刻橄榄炭灰顶条风格） */}
        <div className="flex items-center justify-between bg-surface-header px-5 py-3.5 text-white">
          <div>
            <h2 className="text-sm font-semibold">
              {editingEpisode ? '编辑 / 补全发作记录' : '发作极速记录（3D 解剖定位）'}
            </h2>
            <p className="text-[11px] text-white/70">
              痛时只需点 3D 位置、选痛级与点药箱，其余细节缓解后再补
            </p>
          </div>

          <div className="flex items-center gap-2">
            {!editingEpisode && lastEpisode && (
              <button
                type="button"
                onClick={applyCloneLast}
                className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/25"
              >
                <Copy className="h-3.5 w-3.5" />
                复刻上次
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-white/10 p-1.5 text-white/85 hover:bg-white/20"
              aria-label="关闭弹窗"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 两段式切换胶囊 */}
        <div className="grid grid-cols-2 gap-2 border-b border-borderc bg-surface-subtle px-4 py-2.5 sm:px-5">
          <button
            type="button"
            onClick={() => setStage('quick')}
            className={`rounded-full py-2 text-xs font-semibold transition ${
              stage === 'quick'
                ? 'bg-surface-card text-ink-primary shadow-sm'
                : 'text-ink-secondary hover:text-ink-primary'
            }`}
          >
            ① 发作中极速定位（3D + 痛级 + 药箱）
          </button>
          <button
            type="button"
            onClick={() => setStage('detail')}
            className={`rounded-full py-2 text-xs font-semibold transition ${
              stage === 'detail'
                ? 'bg-surface-card text-ink-primary shadow-sm'
                : 'text-ink-secondary hover:text-ink-primary'
            }`}
          >
            ② 诱因 / 先兆 / 气压 / 2h药效补全
          </button>
        </div>

        {/* 主体滚动区 */}
        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-5">
          <VoiceAIBar
            cabinet={cabinet}
            aiSettings={aiSettings}
            customTriggers={customTriggers}
            onParsed={applyVoiceParsed}
          />

          {stage === 'quick' ? (
            <>
              {/* 1. 疼痛等级大号色阶选择条 */}
              <div className="rounded-[22px] border border-borderc bg-surface-card p-4 shadow-card">
                <div className="mb-2 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold text-ink-primary">
                      疼痛等级 (VAS 1–10 · 颜色越深越痛)
                    </div>
                    <div className="mt-0.5 text-[11px] text-ink-muted">{painMeta.clinicalDesc}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className="text-3xl font-semibold tabular-nums"
                      style={{ color: painMeta.hex }}
                    >
                      {painLevel}
                    </span>
                    <span
                      className="rounded-full px-2.5 py-0.5 text-xs font-semibold text-white"
                      style={{ backgroundColor: painMeta.hex }}
                    >
                      {painMeta.label}
                    </span>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-10 gap-1.5">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((lv) => {
                    const m = getPainMeta(lv);
                    const active = lv === painLevel;
                    return (
                      <button
                        key={lv}
                        type="button"
                        onClick={() => handlePainLevelChange(lv)}
                        style={{
                          backgroundColor: lv <= painLevel ? m.hex : 'var(--bg-subtle)',
                        }}
                        className={`flex h-10 items-center justify-center rounded-xl text-xs font-bold transition ${
                          active
                            ? 'scale-105 text-white ring-2 ring-ink-primary'
                            : lv <= painLevel
                              ? lv <= 3
                                ? 'text-[#1b1c18]'
                                : 'text-white'
                              : 'text-ink-muted'
                        }`}
                      >
                        {lv}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. 3D 交互头颅（表层 + 颅内深层） */}
              <Head3DPainPicker
                painPoints={painPoints}
                overallPainLevel={painLevel}
                visualMode={visualMode}
                onChange={setPainPoints}
              />

              {/* 3. 个人药箱一键勾选 */}
              <div className="rounded-[22px] border border-borderc bg-surface-card p-4 shadow-card">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-primary">
                    <Pill className="h-4 w-4 text-ink-secondary" />
                    急性期用药（点击药箱直接记录，免打字）
                  </span>
                  <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 text-[11px] text-ink-secondary">
                    已选 {medications.length} 种
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {acuteCabinet.map((med) => {
                    const picked = medications.some((m) => m.medicationId === med.id);
                    return (
                      <button
                        key={med.id}
                        type="button"
                        onClick={() => toggleCabinetMed(med)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition ${
                          picked
                            ? 'border-ink-primary bg-olive text-olive-ink'
                            : 'border-borderc bg-surface-subtle text-ink-secondary hover:border-borderc-strong hover:text-ink-primary'
                        }`}
                      >
                        {picked && <Check className="h-3.5 w-3.5" />}
                        <span>{med.name}</span>
                        <span className="text-[10px] opacity-80">{med.defaultDose}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. 高频诱因快捷勾选 */}
              <div className="rounded-[22px] border border-borderc bg-surface-card p-4 shadow-card">
                <div className="mb-2.5 flex items-center justify-between text-xs">
                  <span className="font-semibold text-ink-primary">
                    快速勾诱因（可跳至②添加自定义诱因）
                  </span>
                  <button
                    type="button"
                    onClick={() => setStage('detail')}
                    className="rounded-full bg-surface-subtle px-2.5 py-0.5 text-[11px] font-medium text-ink-secondary hover:text-ink-primary"
                  >
                    展开全部与自定义 →
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    '熬夜/睡眠不足',
                    '气压骤降',
                    '吹冷风',
                    '高压焦虑',
                    '经期相关',
                    '咖啡因波动',
                    '降温变天',
                    '麸质食物',
                    ...customTriggers,
                  ].map((tag) => {
                    const active = triggers.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleItem(triggers, tag, setTriggers)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                          active
                            ? 'border-accent-border bg-accent text-accent-ink'
                            : 'border-borderc bg-surface-subtle text-ink-secondary hover:text-ink-primary'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <AttackDetailStage
              startTime={startTime}
              endTime={endTime}
              status={status}
              triggers={triggers}
              symptoms={symptoms}
              reliefMethods={reliefMethods}
              medications={medications}
              weather={weather}
              loadingWeather={loadingWeather}
              duringPeriod={duringPeriod}
              enableMenstrualTracking={enableMenstrualTracking}
              dietNotes={dietNotes}
              notes={notes}
              customTriggers={customTriggers}
              customSymptoms={customSymptoms}
              customReliefs={customReliefs}
              onStartTimeChange={setStartTime}
              onEndTimeChange={setEndTime}
              onStatusChange={setStatus}
              onToggleTrigger={(t) => toggleItem(triggers, t, setTriggers)}
              onToggleSymptom={(s) => toggleItem(symptoms, s, setSymptoms)}
              onToggleRelief={(r) => toggleItem(reliefMethods, r, setReliefMethods)}
              onUpdateIntakeEfficacy={updateIntakeEfficacy}
              onCaptureWeather={() => void handleCaptureWeather()}
              onToggleDuringPeriod={() => setDuringPeriod((v) => !v)}
              onDietNotesChange={setDietNotes}
              onNotesChange={setNotes}
              onAddCustomTag={onAddCustomTag}
            />
          )}
        </div>

        {/* 底部固定操作栏 */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-borderc bg-surface-card px-4 py-3 sm:px-5">
          <button
            type="button"
            onClick={() => handleCommit(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-sage-border bg-sage-bg px-4 py-2.5 text-xs font-semibold text-sage-ink hover:opacity-90"
          >
            <Wind className="h-4 w-4" />
            保存并进暗室呼吸
          </button>

          <button
            type="button"
            onClick={() => handleCommit(false)}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-cta px-6 py-2.5 text-xs font-semibold text-cta-ink transition hover:opacity-90 sm:flex-none"
          >
            <Sparkles className="h-4 w-4" />
            {editingEpisode ? '保存修改' : '记好了，安心休息'}
          </button>
        </div>
      </div>
    </div>
  );
}
