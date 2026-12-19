/**
 * [INPUT]: 依赖 src/types/migraine.ts、src/lib/constants.ts、src/lib/seed-data.ts 与 src/lib/supabase/client.ts
 * [OUTPUT]: 导出 Local-First 本地持久化仓库、JSON 备份导出/导入、CSV 表格导出与可选 Supabase 云同步接口
 * [POS]: 数据访问抽象层（Repository），将 UI 与存储实现彻底解耦，默认零配置纯本地隐私运行，配好 Supabase 后无缝升级云同步
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import { DEFAULT_SETTINGS } from '@/lib/constants';
import { createSeedStoreData } from '@/lib/seed-data';
import { createSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase/client';
import type { MigraineStoreData } from '@/types/migraine';

const STORAGE_KEY = 'migraine_atlas_v2_store';

export function createEmptyStoreData(): MigraineStoreData {
  return {
    version: 2,
    episodes: [],
    checkins: [],
    regimens: [],
    midasHistory: [],
    hit6History: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function loadLocalStore(): MigraineStoreData {
  if (typeof window === 'undefined') {
    return createSeedStoreData();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedStoreData();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<MigraineStoreData>;
    const rawMode = (parsed.settings?.visualMode as string | undefined) ?? 'stone';
    const migratedVisualMode = rawMode === 'green525' ? 'green525' : 'stone';
    return {
      version: 2,
      episodes: Array.isArray(parsed.episodes) ? parsed.episodes : [],
      checkins: Array.isArray(parsed.checkins) ? parsed.checkins : [],
      regimens: Array.isArray(parsed.regimens) ? parsed.regimens : [],
      midasHistory: Array.isArray(parsed.midasHistory) ? parsed.midasHistory : [],
      hit6History: Array.isArray(parsed.hit6History) ? parsed.hit6History : [],
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
        visualMode: migratedVisualMode,
        ai: {
          ...DEFAULT_SETTINGS.ai,
          ...(parsed.settings?.ai ?? {}),
        },
        medications:
          Array.isArray(parsed.settings?.medications) && parsed.settings.medications.length > 0
            ? parsed.settings.medications
            : DEFAULT_SETTINGS.medications,
      },
    };
  } catch {
    return createSeedStoreData();
  }
}

export function saveLocalStore(data: MigraineStoreData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // 本地配额异常时静默保护，不阻塞发作期体验
  }
}

/* ==================== JSON 备份导出与导入 ==================== */

export function exportStoreAsJson(data: MigraineStoreData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `migraine-atlas-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportEpisodesAsCsv(data: MigraineStoreData): void {
  const header = [
    '日期',
    '开始时间',
    '结束时间',
    '最高VAS痛级',
    '典型偏头痛日',
    '3D痛点及深度',
    '疑似诱因',
    '伴随症状',
    '急性用药与2h药效',
    '经期重叠',
    '天气气压',
    '备注',
  ];

  const rows = data.episodes.map((ep) => {
    const pts = ep.painPoints
      .map((p) => `${p.zoneLabel}(深度${p.depth}%/VAS${p.intensity})`)
      .join('；');
    const meds = ep.medications
      .map((m) => `${m.name} ${m.dose}[${m.efficacy2h}]`)
      .join('；');
    const wx = ep.weather
      ? `${ep.weather.condition} ${ep.weather.temperatureC}℃ ${ep.weather.pressureHpa}hPa`
      : '';
    return [
      ep.date,
      ep.startTime,
      ep.endTime ?? '',
      String(ep.painLevel),
      ep.isMigraineDay ? '是' : '否',
      pts,
      ep.triggers.join('、'),
      ep.symptoms.join('、'),
      meds,
      ep.duringPeriod ? '是' : '否',
      wx,
      ep.notes ?? '',
    ]
      .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
      .join(',');
  });

  const csv = '\uFEFF' + [header.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `migraine-episodes-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseImportedJson(rawText: string): MigraineStoreData | null {
  try {
    const parsed = JSON.parse(rawText) as Partial<MigraineStoreData>;
    if (!parsed || !Array.isArray(parsed.episodes)) return null;
    return {
      version: 2,
      episodes: parsed.episodes,
      checkins: Array.isArray(parsed.checkins) ? parsed.checkins : [],
      regimens: Array.isArray(parsed.regimens) ? parsed.regimens : [],
      midasHistory: Array.isArray(parsed.midasHistory) ? parsed.midasHistory : [],
      hit6History: Array.isArray(parsed.hit6History) ? parsed.hit6History : [],
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return null;
  }
}

/* ==================== 可选 Supabase 云端同步层（RLS 隔离） ==================== */

export async function pushSnapshotToSupabase(
  data: MigraineStoreData
): Promise<{ ok: boolean; message: string }> {
  if (!isSupabaseConfigured()) {
    return { ok: false, message: '未配置 Supabase 环境变量，当前运行在纯本地隐私模式' };
  }
  const supabase = createSupabaseBrowserClient();
  if (!supabase) return { ok: false, message: 'Supabase 客户端初始化失败' };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: '请先通过 OAuth 登录后再同步云端' };

  const { error } = await supabase.from('migraine_snapshots').upsert(
    {
      user_id: user.id,
      payload: data,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );

  if (error) {
    return { ok: false, message: `同步失败：${error.message}` };
  }
  return { ok: true, message: '已加密同步至您的 Supabase 私有空间' };
}

export async function pullSnapshotFromSupabase(): Promise<{
  ok: boolean;
  data?: MigraineStoreData;
  message: string;
}> {
  if (!isSupabaseConfigured()) {
    return { ok: false, message: '未配置 Supabase 环境变量' };
  }
  const supabase = createSupabaseBrowserClient();
  if (!supabase) return { ok: false, message: 'Supabase 客户端初始化失败' };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: '请先通过 OAuth 登录' };

  const { data, error } = await supabase
    .from('migraine_snapshots')
    .select('payload')
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) return { ok: false, message: `拉取失败：${error.message}` };
  if (!data?.payload) return { ok: false, message: '云端暂无历史备份' };
  return { ok: true, data: data.payload as MigraineStoreData, message: '已从云端恢复最新数据' };
}
