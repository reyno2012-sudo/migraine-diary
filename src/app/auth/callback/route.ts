/**
 * [INPUT]: 依赖 next/server 与 src/lib/supabase/server.ts 的 createSupabaseServerClient
 * [OUTPUT]: 导出 GET 路由处理函数，完成 Supabase Google / GitHub OAuth 授权码换取会话
 * [POS]: Next.js App Router 认证回调终点 /auth/callback
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = searchParams.get('next') ?? '/';

  if (code) {
    const supabase = createSupabaseServerClient();
    if (supabase) {
      await supabase.auth.exchangeCodeForSession(code);
    }
  }

  return NextResponse.redirect(`${origin}${next}`);
}
