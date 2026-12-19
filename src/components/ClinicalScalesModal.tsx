'use client';

/**
 * [INPUT]: 依赖 src/lib/constants.ts 的 MIDAS/HIT-6 标准题库与 src/lib/clinical-engine.ts 的计分函数
 * [OUTPUT]: 导出北欧实验室风格临床失能量表自测弹窗 ClinicalScalesModal（支持 MIDAS 近 3 个月与 HIT-6 近 4 周评估）
 * [POS]: 复诊前量表补全向导，结果自动计分并嵌入神经内科 A4 复诊报告
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import React, { useState } from 'react';
import { ClipboardCheck, X } from 'lucide-react';
import { HIT6_CHOICES, HIT6_QUESTIONS, MIDAS_QUESTIONS } from '@/lib/constants';
import { scoreHit6, scoreMidas } from '@/lib/clinical-engine';
import type { Hit6Assessment, MidasAssessment } from '@/types/migraine';

interface ClinicalScalesModalProps {
  mode: 'midas' | 'hit6' | null;
  onSaveMidas: (res: MidasAssessment) => void;
  onSaveHit6: (res: Hit6Assessment) => void;
  onClose: () => void;
}

export default function ClinicalScalesModal({
  mode,
  onSaveMidas,
  onSaveHit6,
  onClose,
}: ClinicalScalesModalProps) {
  const [midasVals, setMidasVals] = useState<[number, number, number, number, number]>([
    1, 2, 1, 2, 1,
  ]);
  const [hit6Vals, setHit6Vals] = useState<[number, number, number, number, number, number]>([
    10, 10, 11, 8, 8, 10,
  ]);

  if (!mode) return null;

  const previewMidas = scoreMidas(midasVals);
  const previewHit6 = scoreHit6(hit6Vals);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-[28px] border border-borderc-strong bg-surface-base shadow-shell">
        <div className="flex items-center justify-between bg-surface-header px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-accent-ink">
              <ClipboardCheck className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-semibold">
                {mode === 'midas'
                  ? 'MIDAS 偏头痛失能评估量表（近 3 个月）'
                  : 'HIT-6 头痛影响测试（近 4 周）'}
              </h3>
              <p className="text-[11px] text-white/70">
                国际神经内科门诊标准量表，保存后自动嵌入复诊 PDF 报告
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-white/10 p-1.5 text-white/85 hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
          {mode === 'midas' ? (
            <>
              {MIDAS_QUESTIONS.map((q, idx) => (
                <div
                  key={idx}
                  className="rounded-[20px] border border-borderc bg-surface-card p-3.5 shadow-card"
                >
                  <label className="block text-xs font-medium leading-relaxed text-ink-primary">
                    {idx + 1}. {q}
                  </label>
                  <div className="mt-2.5 flex items-center gap-3">
                    <input
                      type="range"
                      min={0}
                      max={45}
                      value={midasVals[idx]}
                      onChange={(e) => {
                        const next = [...midasVals] as [number, number, number, number, number];
                        next[idx] = Number(e.target.value);
                        setMidasVals(next);
                      }}
                      className="flex-1 accent-ink-primary"
                    />
                    <input
                      type="number"
                      min={0}
                      max={90}
                      value={midasVals[idx]}
                      onChange={(e) => {
                        const next = [...midasVals] as [number, number, number, number, number];
                        next[idx] = Math.max(0, Number(e.target.value) || 0);
                        setMidasVals(next);
                      }}
                      className="w-16 rounded-xl border border-borderc bg-surface-subtle px-2 py-1 text-center text-sm font-semibold text-ink-primary"
                    />
                    <span className="text-xs text-ink-muted">天</span>
                  </div>
                </div>
              ))}
              <div className="rounded-[20px] bg-accent p-3.5 text-xs font-medium text-accent-ink">
                实时总分：<strong className="text-base">{previewMidas.totalScore}</strong> 分 ·{' '}
                {previewMidas.gradeLabel}
              </div>
            </>
          ) : (
            <>
              {HIT6_QUESTIONS.map((q, idx) => (
                <div
                  key={idx}
                  className="rounded-[20px] border border-borderc bg-surface-card p-3.5 shadow-card"
                >
                  <div className="text-xs font-medium leading-relaxed text-ink-primary">
                    {idx + 1}. {q}
                  </div>
                  <div className="mt-2.5 grid grid-cols-5 gap-1.5">
                    {HIT6_CHOICES.map((choice) => {
                      const active = hit6Vals[idx] === choice.score;
                      return (
                        <button
                          key={choice.label}
                          type="button"
                          onClick={() => {
                            const next = [...hit6Vals] as [
                              number,
                              number,
                              number,
                              number,
                              number,
                              number,
                            ];
                            next[idx] = choice.score;
                            setHit6Vals(next);
                          }}
                          className={`rounded-full border py-1.5 text-[11px] font-medium transition ${
                            active
                              ? 'border-ink-primary bg-cta text-cta-ink'
                              : 'border-borderc bg-surface-subtle text-ink-secondary hover:text-ink-primary'
                          }`}
                        >
                          {choice.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              <div className="rounded-[20px] bg-accent p-3.5 text-xs font-medium text-accent-ink">
                实时总分：<strong className="text-base">{previewHit6.totalScore}</strong> 分 ·{' '}
                {previewHit6.tierLabel}
              </div>
            </>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-borderc bg-surface-card px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-borderc bg-surface-subtle px-4 py-2 text-xs font-medium text-ink-secondary"
          >
            取消
          </button>
          <button
            type="button"
            onClick={() => {
              if (mode === 'midas') onSaveMidas(previewMidas);
              else onSaveHit6(previewHit6);
              onClose();
            }}
            className="rounded-full bg-cta px-5 py-2 text-xs font-semibold text-cta-ink"
          >
            保存至复诊报告
          </button>
        </div>
      </div>
    </div>
  );
}
