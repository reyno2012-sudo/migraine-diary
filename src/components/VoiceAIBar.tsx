'use client';

/**
 * [INPUT]: 依赖 Web Speech API（SpeechRecognition）、src/lib/ai-parser.ts 与 src/types/migraine.ts
 * [OUTPUT]: 导出北欧实验室风格语音/口述一句话 AI 自动填表组件 VoiceAIBar
 * [POS]: 发作录入器的智能减负入口，一键语音解析并回填 3D 部位、深度、痛级、诱因、症状与用药
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import React, { useRef, useState } from 'react';
import { Loader2, Mic, MicOff, Sparkles } from 'lucide-react';
import { parseAttackSmart, type ParsedVoiceAttack } from '@/lib/ai-parser';
import type { AISettings, MedicationItem } from '@/types/migraine';

interface VoiceAIBarProps {
  cabinet: MedicationItem[];
  aiSettings: AISettings;
  customTriggers: string[];
  onParsed: (result: ParsedVoiceAttack) => void;
}

const SAMPLE_VOICE_PROMPTS = [
  '上午10点左眼眶里面跳痛7分，昨晚熬夜加今天降温吹冷风，吃了瑞美吉泮半小时缓解，有点恶心畏光',
  '右侧太阳穴刺痛6分，经期第3天加上气压低，吃了布洛芬，后颈发僵',
];

export default function VoiceAIBar({
  cabinet,
  aiSettings,
  customTriggers,
  onParsed,
}: VoiceAIBarProps) {
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [statusHint, setStatusHint] = useState<string | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  const toggleVoice = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        continuous: boolean;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        continuous: boolean;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };

    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setStatusHint('当前浏览器不支持原生语音听写，可直接输入或点右侧示例体验 AI 解析');
      return;
    }

    const rec = new SpeechRec();
    rec.lang = 'zh-CN';
    rec.continuous = false;
    rec.interimResults = true;
    rec.onresult = (event) => {
      let combined = '';
      for (let i = 0; i < event.results.length; i += 1) {
        combined += event.results[i][0].transcript;
      }
      setText(combined);
    };
    rec.onerror = () => {
      setListening(false);
      setStatusHint('语音捕获未成功，请检查麦克风权限或直接输入一句话');
    };
    rec.onend = () => {
      setListening(false);
    };

    recognitionRef.current = rec;
    setStatusHint('正在聆听... 请直接说出痛在哪里、几分、诱因和吃的药');
    setListening(true);
    rec.start();
  };

  const handleParse = async (inputOverride?: string) => {
    const content = (inputOverride ?? text).trim();
    if (!content) return;
    setParsing(true);
    setStatusHint(null);
    try {
      const result = await parseAttackSmart(content, cabinet, aiSettings, customTriggers);
      onParsed(result);
      const hitSummary = [
        result.painPoints.length > 0 ? `${result.painPoints.length}个3D痛点` : null,
        result.painLevel ? `VAS ${result.painLevel}分` : null,
        result.triggers.length > 0 ? `${result.triggers.length}个诱因` : null,
        result.symptoms.length > 0 ? `${result.symptoms.length}项症状` : null,
        result.medications.length > 0 ? `${result.medications.length}种用药` : null,
      ]
        .filter(Boolean)
        .join(' · ');

      setStatusHint(
        `${result.engineUsed === 'llm' ? '大模型' : '内置语义引擎'}已自动填充：${
          hitSummary || '备注已保存，可继续微调 3D 位置'
        }`
      );
    } finally {
      setParsing(false);
    }
  };

  return (
    <div className="rounded-[22px] border border-borderc bg-surface-card p-3.5 shadow-card">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-primary">
          <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold text-accent-ink">
            <Sparkles className="h-3 w-3" />
            AI 语音
          </span>
          不想填表？说一句话自动定位 3D 痛点并填表
        </span>
        <button
          type="button"
          onClick={() => {
            const sample =
              SAMPLE_VOICE_PROMPTS[Math.floor(Math.random() * SAMPLE_VOICE_PROMPTS.length)];
            setText(sample);
            void handleParse(sample);
          }}
          className="rounded-full bg-surface-subtle px-2.5 py-0.5 text-[11px] font-medium text-ink-secondary hover:bg-surface-base hover:text-ink-primary"
        >
          试试示例口述
        </button>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={toggleVoice}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition ${
            listening
              ? 'animate-pulse border-coral-border bg-coral-bg text-coral-ink'
              : 'border-borderc bg-surface-subtle text-ink-primary hover:bg-accent hover:text-accent-ink'
          }`}
          aria-label="语音输入"
          title="点击语音听写"
        >
          {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>

        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void handleParse();
            }
          }}
          placeholder="如：左眼眶深处跳痛7分，吹冷风，吃了瑞美吉泮..."
          className="h-11 min-w-0 flex-1 rounded-full border border-borderc bg-surface-subtle px-4 text-xs text-ink-primary placeholder:text-ink-muted focus:border-ink-primary focus:bg-surface-card focus:outline-none"
        />

        <button
          type="button"
          disabled={parsing || !text.trim()}
          onClick={() => void handleParse()}
          className="inline-flex h-11 shrink-0 items-center gap-1 rounded-full bg-cta px-4 text-xs font-semibold text-cta-ink transition hover:opacity-90 disabled:opacity-40"
        >
          {parsing ? <Loader2 className="h-4 w-4 animate-spin" /> : '解析'}
        </button>
      </div>

      {statusHint && (
        <p className="mt-2 rounded-xl bg-surface-subtle px-3 py-1.5 text-[11px] text-ink-secondary">
          {statusHint}
        </p>
      )}
    </div>
  );
}
