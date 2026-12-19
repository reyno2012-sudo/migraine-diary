'use client';

/**
 * [INPUT]: 依赖 ThemeModeProvider、SupabaseSyncCard、src/lib/constants.ts 与 src/lib/storage.ts
 * [OUTPUT]: 导出北欧实验室风格个性化配置与数据主权中心 SettingsView（个人药箱、自定义诱因/保护因子、大模型 API、经期与 525nm 护眼开关、Supabase 同步及 JSON/CSV 备份）
 * [POS]: 个人化配置与隐私数据管理入口，所有配置即时持久化至本地仓库
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import React, { useRef, useState } from 'react';
import {
  Bot,
  Database,
  Download,
  Droplets,
  Eye,
  Pill,
  Plus,
  RotateCcw,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import SupabaseSyncCard from '@/components/auth/SupabaseSyncCard';
import { useMigraineStore } from '@/components/ThemeModeProvider';
import { MEDICATION_CATEGORY_LABEL } from '@/lib/constants';
import { exportEpisodesAsCsv, exportStoreAsJson, parseImportedJson } from '@/lib/storage';
import type { AISettings, MedicationCategory } from '@/types/migraine';

export default function SettingsView() {
  const {
    store,
    visualMode,
    toggleVisualMode,
    updateSettings,
    addCustomTag,
    replaceEntireStore,
    resetToSeedData,
    clearAllData,
  } = useMigraineStore();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [medName, setMedName] = useState('');
  const [medDose, setMedDose] = useState('');
  const [medCategory, setMedCategory] = useState<MedicationCategory>('nsaid_simple');
  const [triggerInput, setTriggerInput] = useState('');
  const [protectorInput, setProtectorInput] = useState('');

  const handleAddMed = () => {
    if (!medName.trim()) return;
    const isAcute = medCategory !== 'preventive';
    updateSettings({
      medications: [
        ...store.settings.medications,
        {
          id: `med-custom-${Date.now()}`,
          name: medName.trim(),
          defaultDose: medDose.trim() || '1片',
          category: medCategory,
          isAcute,
        },
      ],
    });
    setMedName('');
    setMedDose('');
  };

  const handleRemoveMed = (id: string) => {
    updateSettings({
      medications: store.settings.medications.filter((m) => m.id !== id),
    });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseImportedJson(text);
    if (!parsed) {
      setFeedback('导入失败：JSON 格式不符合偏头痛图谱备份结构');
      return;
    }
    replaceEntireStore(parsed);
    setFeedback(`导入成功：已恢复 ${parsed.episodes.length} 条发作记录`);
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-semibold text-ink-primary">药箱配置与隐私数据</h1>
        <p className="text-xs text-ink-muted">
          定制你的专属药箱、自定义诱因与保护因子、大模型语音解析接口及本地数据备份
        </p>
      </div>

      {feedback && (
        <div className="rounded-2xl bg-accent px-4 py-2.5 text-xs font-semibold text-accent-ink">
          {feedback}
        </div>
      )}

      {/* 1. 档案称呼、525nm 护眼与经期追踪开关 */}
      <section className="space-y-3 rounded-[26px] border border-borderc bg-surface-card p-5 shadow-card">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-muted">
              复诊报告患者称呼（仅显示在报告页）
            </label>
            <input
              type="text"
              value={store.settings.displayName}
              onChange={(e) => updateSettings({ displayName: e.target.value })}
              className="w-full rounded-full border border-borderc bg-surface-subtle px-4 py-2 text-xs text-ink-primary"
            />
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-borderc bg-surface-subtle px-4 py-2.5">
            <div className="flex items-center gap-2.5">
              <Eye className="h-4 w-4 text-sage-ink" />
              <div>
                <div className="text-xs font-semibold text-ink-primary">525nm 窄带绿光护眼</div>
                <div className="text-[11px] text-ink-muted">发作畏光时一键切换柔和暗绿</div>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleVisualMode}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                visualMode === 'green525'
                  ? 'bg-accent text-accent-ink'
                  : 'bg-surface-card text-ink-primary shadow-sm'
              }`}
            >
              {visualMode === 'green525' ? '已开启' : '开启'}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-borderc bg-surface-subtle px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <Droplets className="h-4 w-4 text-coral-ink" />
            <div>
              <div className="text-xs font-semibold text-ink-primary">经期联动追踪</div>
              <div className="text-[11px] text-ink-muted">
                在日历与复诊报告中标记经期并自动统计激素相关性偏头痛重叠比例
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              updateSettings({
                enableMenstrualTracking: !store.settings.enableMenstrualTracking,
              })
            }
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
              store.settings.enableMenstrualTracking
                ? 'bg-coral-bg text-coral-ink'
                : 'bg-surface-card text-ink-muted'
            }`}
          >
            {store.settings.enableMenstrualTracking ? '已开启' : '已关闭'}
          </button>
        </div>
      </section>

      {/* 2. 个人药箱管理 */}
      <section className="space-y-3 rounded-[26px] border border-borderc bg-surface-card p-5 shadow-card">
        <div className="flex items-center gap-1.5 text-sm font-semibold text-ink-primary">
          <Pill className="h-4 w-4 text-ink-secondary" />
          个人药箱管理（发作期一键勾选 · 自动按临床大类监测 MOH）
        </div>

        <div className="flex flex-wrap gap-2">
          {store.settings.medications.map((m) => (
            <div
              key={m.id}
              className="inline-flex items-center gap-2 rounded-full border border-borderc bg-surface-subtle py-1.5 pl-3 pr-2.5 text-xs"
            >
              <span className="font-semibold text-ink-primary">{m.name}</span>
              <span className="text-ink-muted">{m.defaultDose}</span>
              <span className="rounded-full bg-surface-card px-2 py-0.5 text-[10px] font-medium text-ink-secondary">
                {MEDICATION_CATEGORY_LABEL[m.category].split(' ')[0]}
              </span>
              <button
                type="button"
                onClick={() => handleRemoveMed(m.id)}
                className="text-ink-muted hover:text-coral-ink"
                aria-label={`删除 ${m.name}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        <div className="grid gap-2 pt-1 sm:grid-cols-12">
          <input
            type="text"
            value={medName}
            onChange={(e) => setMedName(e.target.value)}
            placeholder="药名（如：乐泰可、舒马普坦...）"
            className="rounded-full border border-borderc bg-surface-subtle px-4 py-2 text-xs text-ink-primary sm:col-span-4"
          />
          <input
            type="text"
            value={medDose}
            onChange={(e) => setMedDose(e.target.value)}
            placeholder="默认剂量（如：75mg）"
            className="rounded-full border border-borderc bg-surface-subtle px-4 py-2 text-xs text-ink-primary sm:col-span-3"
          />
          <select
            value={medCategory}
            onChange={(e) => setMedCategory(e.target.value as MedicationCategory)}
            className="rounded-full border border-borderc bg-surface-subtle px-3 py-2 text-xs text-ink-primary sm:col-span-3"
          >
            {Object.entries(MEDICATION_CATEGORY_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleAddMed}
            className="inline-flex items-center justify-center gap-1 rounded-full bg-cta px-4 py-2 text-xs font-semibold text-cta-ink sm:col-span-2"
          >
            <Plus className="h-3.5 w-3.5" />
            添加
          </button>
        </div>
      </section>

      {/* 3. 自定义诱因与保护因子库 */}
      <section className="grid gap-5 rounded-[26px] border border-borderc bg-surface-card p-5 shadow-card md:grid-cols-2">
        <div className="space-y-2.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-primary">
            <Tag className="h-3.5 w-3.5 text-coral-ink" />
            我的自定义诱因
          </div>
          <div className="flex flex-wrap gap-1.5">
            {store.settings.customTriggers.length === 0 ? (
              <span className="text-xs text-ink-muted">暂未添加，可随时在此或记录页添加</span>
            ) : (
              store.settings.customTriggers.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1 rounded-full bg-coral-bg px-3 py-1 text-xs font-medium text-coral-ink"
                >
                  {t}
                  <button
                    type="button"
                    onClick={() =>
                      updateSettings({
                        customTriggers: store.settings.customTriggers.filter((x) => x !== t),
                      })
                    }
                    className="ml-0.5 hover:opacity-70"
                  >
                    ×
                  </button>
                </span>
              ))
            )}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={triggerInput}
              onChange={(e) => setTriggerInput(e.target.value)}
              placeholder="新增自定义诱因..."
              className="flex-1 rounded-full border border-borderc bg-surface-subtle px-4 py-1.5 text-xs text-ink-primary"
            />
            <button
              type="button"
              onClick={() => {
                if (!triggerInput.trim()) return;
                addCustomTag('customTriggers', triggerInput);
                setTriggerInput('');
              }}
              className="rounded-full bg-cta px-4 py-1.5 text-xs font-semibold text-cta-ink"
            >
              添加
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-primary">
            <Tag className="h-3.5 w-3.5 text-sage-ink" />
            我的自定义保护因子
          </div>
          <div className="flex flex-wrap gap-1.5">
            {store.settings.customProtectors.length === 0 ? (
              <span className="text-xs text-ink-muted">如：补充镁剂、维生素B2、泡脚...</span>
            ) : (
              store.settings.customProtectors.map((p) => (
                <span
                  key={p}
                  className="inline-flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-ink"
                >
                  {p}
                  <button
                    type="button"
                    onClick={() =>
                      updateSettings({
                        customProtectors: store.settings.customProtectors.filter((x) => x !== p),
                      })
                    }
                    className="ml-0.5 hover:opacity-70"
                  >
                    ×
                  </button>
                </span>
              ))
            )}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={protectorInput}
              onChange={(e) => setProtectorInput(e.target.value)}
              placeholder="新增自定义保护因子..."
              className="flex-1 rounded-full border border-borderc bg-surface-subtle px-4 py-1.5 text-xs text-ink-primary"
            />
            <button
              type="button"
              onClick={() => {
                if (!protectorInput.trim()) return;
                addCustomTag('customProtectors', protectorInput);
                setProtectorInput('');
              }}
              className="rounded-full bg-cta px-4 py-1.5 text-xs font-semibold text-cta-ink"
            >
              添加
            </button>
          </div>
        </div>
      </section>

      {/* 4. AI 语音口述解析大模型配置 */}
      <section className="space-y-3 rounded-[26px] border border-borderc bg-surface-card p-5 shadow-card">
        <div className="flex items-center gap-1.5 text-sm font-semibold text-ink-primary">
          <Bot className="h-4 w-4 text-ink-secondary" />
          AI 语音口述解析引擎配置
        </div>
        <p className="text-xs text-ink-muted">
          默认使用内置离线中文偏头痛语义引擎（零配置、不外传任何文本）。如需深度理解复杂长句，可自填 API Key（仅保存在本机浏览器）。
        </p>

        <div className="grid gap-2.5 sm:grid-cols-3">
          <select
            value={store.settings.ai.provider}
            onChange={(e) =>
              updateSettings({
                ai: {
                  ...store.settings.ai,
                  provider: e.target.value as AISettings['provider'],
                },
              })
            }
            className="rounded-full border border-borderc bg-surface-subtle px-4 py-2 text-xs text-ink-primary"
          >
            <option value="builtin">内置离线中文语义引擎（推荐）</option>
            <option value="openai_compatible">DeepSeek / OpenAI 兼容接口</option>
            <option value="gemini">Google Gemini API</option>
          </select>

          {store.settings.ai.provider !== 'builtin' && (
            <>
              <input
                type="password"
                value={store.settings.ai.apiKey}
                onChange={(e) =>
                  updateSettings({
                    ai: { ...store.settings.ai, apiKey: e.target.value },
                  })
                }
                placeholder="输入 API Key（仅存本机）"
                className="rounded-full border border-borderc bg-surface-subtle px-4 py-2 text-xs text-ink-primary"
              />
              <input
                type="text"
                value={store.settings.ai.model}
                onChange={(e) =>
                  updateSettings({
                    ai: { ...store.settings.ai, model: e.target.value },
                  })
                }
                placeholder={
                  store.settings.ai.provider === 'gemini' ? 'gemini-2.0-flash' : 'deepseek-chat'
                }
                className="rounded-full border border-borderc bg-surface-subtle px-4 py-2 text-xs text-ink-primary"
              />
            </>
          )}
        </div>

        {store.settings.ai.provider === 'openai_compatible' && (
          <input
            type="text"
            value={store.settings.ai.baseUrl}
            onChange={(e) =>
              updateSettings({
                ai: { ...store.settings.ai, baseUrl: e.target.value },
              })
            }
            placeholder="Base URL，如 https://api.deepseek.com/v1"
            className="w-full rounded-full border border-borderc bg-surface-subtle px-4 py-2 text-xs text-ink-primary"
          />
        )}
      </section>

      {/* 5. Supabase 云同步 */}
      <SupabaseSyncCard />

      {/* 6. 本地数据备份与演示切换 */}
      <section className="space-y-3 rounded-[26px] border border-borderc bg-surface-card p-5 shadow-card">
        <div className="flex items-center gap-1.5 text-sm font-semibold text-ink-primary">
          <Database className="h-4 w-4 text-ink-secondary" />
          本地数据主权（备份 / 恢复 / 演示重置）
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => exportStoreAsJson(store)}
            className="inline-flex items-center gap-1.5 rounded-full bg-cta px-4 py-2 text-xs font-semibold text-cta-ink"
          >
            <Download className="h-3.5 w-3.5" />
            导出 JSON 备份
          </button>

          <button
            type="button"
            onClick={() => exportEpisodesAsCsv(store)}
            className="inline-flex items-center gap-1.5 rounded-full border border-borderc bg-surface-subtle px-4 py-2 text-xs font-medium text-ink-primary hover:bg-surface-base"
          >
            <Download className="h-3.5 w-3.5" />
            导出 CSV 表格
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-full border border-borderc bg-surface-subtle px-4 py-2 text-xs font-medium text-ink-primary hover:bg-surface-base"
          >
            <Upload className="h-3.5 w-3.5" />
            导入 JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleImportFile(e)}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => {
              resetToSeedData();
              setFeedback('已载入临床演示数据集（含 3D 深层痛点、调药对比与经期样本）');
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-borderc bg-surface-subtle px-4 py-2 text-xs font-medium text-ink-secondary hover:text-ink-primary"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            恢复示例数据
          </button>

          <button
            type="button"
            onClick={() => {
              if (
                window.confirm('确定清空本地全部记录并从空白日记重新开始吗？建议先导出 JSON 备份。')
              ) {
                clearAllData();
                setFeedback('已清空全部本地数据，你可以开始记录自己的真实偏头痛日记');
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-coral-border bg-coral-bg px-4 py-2 text-xs font-semibold text-coral-ink"
          >
            <Trash2 className="h-3.5 w-3.5" />
            清空开始真实记录
          </button>
        </div>
      </section>
    </div>
  );
}
