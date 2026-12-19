/**
 * [INPUT]: 依赖 @supabase/ssr 的 createServerClient 与 next/headers 的 cookies
 * [OUTPUT]: 导出服务端 createSupabaseServerClient 工厂函数
 * [POS]: Next.js App Router 服务端路由（如 /auth/callback）专用 Supabase 会话读写层
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';

export function createSupabaseServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;

  const cookieStore = cookies();
  return createServerClient(url, anonKey, {
    cookies: {
      get(name: string) {
        return cookieStore.get(name)?.value;
      },
      set(name: string, value: string, options: CookieOptions) {
        try {
          cookieStore.set({ name, value, ...options });
        } catch {
          // 在只读 Server Component 上下文中忽略 cookie 写入
        }
      },
      remove(name: string, options: CookieOptions) {
        try {
          cookieStore.set({ name, value: '', ...options });
        } catch {
          // 在只读 Server Component 上下文中忽略 cookie 清理
        }
      },
    },
  });
}
