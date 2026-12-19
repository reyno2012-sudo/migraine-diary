'use client';

/**
 * [INPUT]: 依赖 src/lib/supabase/client.ts、src/lib/storage.ts 与 ThemeModeProvider
 * [OUTPUT]: 导出北欧实验室风格 SupabaseSyncCard 认证与云同步组件（遵循 OAuth Google/GitHub 规范；未配置环境变量时明确展示纯本地隐私运行状态）
 * [POS]: components/auth 的唯一认证交互卡片，嵌入 SettingsView 的隐私与同步分区
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import React, { useEffect, useState } from 'react';
import { Cloud, CloudDownload, CloudUpload, Lock, LogOut } from 'lucide-react';
import { useMigraineStore } from '@/components/ThemeModeProvider';
import { pullSnapshotFromSupabase, pushSnapshotToSupabase } from '@/lib/storage';
import { createSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase/client';

export default function SupabaseSyncCard() {
  const { store, replaceEntireStore } = useMigraineStore();
  const [configured] = useState(() => isSupabaseConfigured());
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!configured) return;
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;

    supabase.auth.getUser().then(({ data }) => {
      setUserEmail(data.user?.email ?? null);
    });
  }, [configured]);

  const signInWithOAuth = async (provider: 'google' | 'github') => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    setBusy(true);
    setMessage(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) setMessage(`OAuth 登录失败：${error.message}`);
    setBusy(false);
  };

  const signOut = async () => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    setUserEmail(null);
    setMessage('已退出云端账户，数据仍完整保留在本地设备');
  };

  const handlePush = async () => {
    setBusy(true);
    const res = await pushSnapshotToSupabase(store);
    setMessage(res.message);
    setBusy(false);
  };

  const handlePull = async () => {
    setBusy(true);
    const res = await pullSnapshotFromSupabase();
    if (res.ok && res.data) {
      replaceEntireStore(res.data);
    }
    setMessage(res.message);
    setBusy(false);
  };

  return (
    <div className="rounded-[26px] border border-borderc bg-surface-card p-5 shadow-card">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-primary">
            <Cloud className="h-4 w-4 text-ink-secondary" />
            隐私存储与 Supabase 可选云同步
          </div>
          <p className="mt-1 text-xs text-ink-muted">
            默认 Local-First 纯本地存储（不上传任何健康数据）。配置 Supabase 环境变量后可启用 OAuth + 全表 RLS 私有云同步。
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent px-3 py-1 text-[11px] font-semibold text-accent-ink">
          <Lock className="h-3 w-3" />
          {configured ? '云同步就绪' : '纯本地隐私模式'}
        </span>
      </div>

      {!configured ? (
        <div className="mt-3 rounded-2xl border border-borderc bg-surface-subtle p-3.5 text-xs text-ink-secondary">
          当前未配置 <code className="font-semibold text-ink-primary">NEXT_PUBLIC_SUPABASE_URL</code>。如需开启多端云同步：
          <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-[11px] text-ink-muted">
            <li>在 Supabase 控制台执行项目内 <code className="text-ink-primary">supabase/schema.sql</code>（已全表开启 RLS）。</li>
            <li>在 <code className="text-ink-primary">.env.local</code> 填入 URL 与 ANON KEY，并在 Authentication 中启用 Google / GitHub OAuth。</li>
            <li>重启服务后即可在此使用一键上传与多设备拉取。</li>
          </ol>
        </div>
      ) : userEmail ? (
        <div className="mt-3 space-y-2.5">
          <div className="flex items-center justify-between rounded-2xl border border-borderc bg-surface-subtle px-3.5 py-2 text-xs">
            <span className="text-ink-secondary">已登录：{userEmail}</span>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center gap-1 text-ink-muted hover:text-coral-ink"
            >
              <LogOut className="h-3.5 w-3.5" />
              退出
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handlePush()}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-cta py-2.5 text-xs font-semibold text-cta-ink"
            >
              <CloudUpload className="h-4 w-4" />
              推送备份至云端
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handlePull()}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-borderc-strong bg-surface-subtle py-2.5 text-xs font-medium text-ink-primary"
            >
              <CloudDownload className="h-4 w-4" />
              从云端拉取恢复
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void signInWithOAuth('google')}
            className="rounded-full bg-cta px-4 py-2 text-xs font-semibold text-cta-ink"
          >
            使用 Google 登录云同步
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void signInWithOAuth('github')}
            className="rounded-full border border-borderc-strong bg-surface-subtle px-4 py-2 text-xs font-medium text-ink-primary"
          >
            使用 GitHub 登录云同步
          </button>
        </div>
      )}

      {message && (
        <p className="mt-2 rounded-xl bg-surface-subtle px-3 py-1.5 text-xs font-medium text-ink-primary">
          {message}
        </p>
      )}
    </div>
  );
}
