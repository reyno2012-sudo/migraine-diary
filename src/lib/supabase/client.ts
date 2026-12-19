/**
 * [INPUT]: 依赖 @supabase/ssr 的 createBrowserClient 与公开环境变量 NEXT_PUBLIC_SUPABASE_URL / ANON_KEY
 * [OUTPUT]: 导出 isSupabaseConfigured 检测函数与浏览器端 createSupabaseBrowserClient 工厂
 * [POS]: 客户端 Supabase 入口，严格禁止引用任何 SERVICE_ROLE_KEY，未配置时安全降级为本地模式
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export function createSupabaseBrowserClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!cachedClient) {
    cachedClient = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
  }
  return cachedClient;
}
