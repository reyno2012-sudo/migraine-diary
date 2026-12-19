# 偏头痛日历（Migraine Atlas · REYNO Lab） - 光敏友好 3D 立体痛点偏头痛日历与神经内科复诊报告工具
Next.js 14.2.28 (App Router) + React 18.3.1 + TypeScript 5.6 + TailwindCSS 3.4 + Three.js 0.169 / React Three Fiber 8 + Recharts 2.13 + Supabase SSR 0.5

<directory>
src/app/ - Next.js App Router 路由、根布局、双模光敏样式表与 OAuth 回调（1 个子目录：auth）
src/components/ - 业务交互界面与全局状态（2 个子目录：head3d、auth）
src/lib/ - 临床统计引擎、离线/大模型口述解析、气象抓取、本地优先与云同步仓库（1 个子目录：supabase）
src/types/ - 全局领域模型与临床分析输出类型契约
supabase/ - 全表启用 RLS 的 Postgres 初始化 SQL 脚本
public/ - PWA 清单、矢量应用图标与 CC BY-SA 4.0 Z-Anatomy 二进制头脑解剖资产（models/head-anatomy.json + .pack）
docs/ - GitHub README 展示用全页面实机高清截图（screenshots/）
</directory>

<config>
README.md - 项目功能全景、实机截图、使用指南、本地安装与 AI/Supabase 可选配置说明
LICENSE - 应用源码 MIT 许可与 Z-Anatomy CC BY-SA 4.0 资产声明
ATTRIBUTION.md - Z-Anatomy / BodyParts3D（CC BY-SA 4.0）解剖数据署名与许可声明
package.json - 依赖版本清单与开发/构建/类型检查脚本
next.config.mjs - Next.js 14 配置与 Three.js 模块转译设置
tailwind.config.ts - 暗夜 OLED 与 525nm 窄带绿光双模语义色变量映射
tsconfig.json - 严格模式 TypeScript 与 @/* 路径别名配置
.env.example - 可选 Supabase 环境变量声明模板（不填即纯本地运行）
</config>

[PROTOCOL]: Update this header on change, then check GEMINI.md
