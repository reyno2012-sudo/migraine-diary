'use client';

/**
 * [INPUT]: 依赖 lucide-react 图标与前端定时器
 * [OUTPUT]: 导出发作期 525nm 暗室 4-7-8 呼吸安抚弹窗 BreathingCalmModal
 * [POS]: 发作完成记录后的情绪安抚与副交感神经放松伴随工具，体现“温柔神经内科助理”的产品温度
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import React, { useEffect, useState } from 'react';
import { Wind, X } from 'lucide-react';

interface BreathingCalmModalProps {
  open: boolean;
  onClose: () => void;
}

const PHASES = [
  { label: '轻缓吸气', seconds: 4, scale: 1.28, hint: '鼻腔慢慢吸气，放松眉间与下颌' },
  { label: '柔和屏息', seconds: 7, scale: 1.28, hint: '感受肩颈自然下沉' },
  { label: '绵长呼气', seconds: 8, scale: 0.86, hint: '把紧绷感随着呼气一起释放' },
] as const;

export default function BreathingCalmModal({ open, onClose }: BreathingCalmModalProps) {
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [remaining, setRemaining] = useState<number>(PHASES[0].seconds);

  useEffect(() => {
    if (!open) return;
    setPhaseIdx(0);
    setRemaining(PHASES[0].seconds);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const timer = setInterval(() => {
      setRemaining((prev) => {
        if (prev > 1) return prev - 1;
        setPhaseIdx((p) => {
          const next = (p + 1) % PHASES.length;
          setRemaining(PHASES[next].seconds);
          return next;
        });
        return prev;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [open]);

  if (!open) return null;
  const current = PHASES[phaseIdx];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#030705]/95 p-5 backdrop-blur-md">
      <div className="relative flex w-full max-w-sm flex-col items-center rounded-3xl border border-[#4cd476]/25 bg-[#07120b] px-6 py-8 text-center">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-2 text-[#6cb482] hover:bg-[#102517]"
          aria-label="关闭暗室呼吸"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-[#4cd476]/30 bg-[#0f2416] px-3 py-1 text-xs text-[#8fe0a7]">
          <Wind className="h-3.5 w-3.5" />
          525nm 窄带绿光 · 暗室 4-7-8 放松
        </div>

        <div className="my-10 flex h-44 w-44 items-center justify-center">
          <div
            className="flex h-32 w-32 flex-col items-center justify-center rounded-full border border-[#4cd476]/45 bg-[#4cd476]/12 transition-transform duration-1000 ease-in-out"
            style={{ transform: `scale(${current.scale})` }}
          >
            <span className="text-lg font-medium text-[#b3f0c4]">{current.label}</span>
            <span className="mt-1 text-2xl font-light tabular-nums text-[#7ee39b]">
              {remaining}s
            </span>
          </div>
        </div>

        <p className="text-sm text-[#7cb88f]">{current.hint}</p>
        <p className="mt-2 text-xs text-[#4b7d5b]">
          建议调低屏幕亮度，可把手机放在一旁闭眼听节奏休息
        </p>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full rounded-2xl border border-[#4cd476]/35 bg-[#102818] py-3 text-sm font-medium text-[#a9e8bc]"
        >
          我好一点了，返回记录
        </button>
      </div>
    </div>
  );
}
