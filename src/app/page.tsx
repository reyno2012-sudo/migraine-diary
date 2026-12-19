/**
 * [INPUT]: 依赖 src/components/AppShell.tsx
 * [OUTPUT]: 导出应用首页入口组件 HomePage
 * [POS]: Next.js App Router 根路由 /，挂载移动端优先全功能 AppShell
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import AppShell from '@/components/AppShell';

export default function HomePage() {
  return <AppShell />;
}
