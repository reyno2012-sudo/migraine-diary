/**
 * [INPUT]: 依赖 next 的 Metadata/Viewport、globals.css 与 ThemeModeProvider
 * [OUTPUT]: 导出 Next.js 14 App Router 根布局 RootLayout，注入 PWA 清单与北欧暖石/525nm 双模主题上下文
 * [POS]: 应用最外层容器，默认呈现北欧暖石实验室风并支持一键切入 525nm 绿光护眼态
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import type { Metadata, Viewport } from 'next';
import './globals.css';
import { ThemeModeProvider } from '@/components/ThemeModeProvider';

export const metadata: Metadata = {
  title: '偏头痛日历 · REYNO Lab',
  description: '偏头痛日历：3D 立体解剖痛点记录、AI 口述极速录入与神经内科复诊报告工具（仅作个人记录，不构成医疗诊断）',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: '偏头痛日历',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: '#e7e7e1',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" data-visual-mode="stone">
      <body className="min-h-screen bg-surface-outer text-ink-primary antialiased">
        <ThemeModeProvider>{children}</ThemeModeProvider>
      </body>
    </html>
  );
}
