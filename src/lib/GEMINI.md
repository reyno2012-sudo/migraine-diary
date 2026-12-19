# src/lib/
> L2 | Parent: ../../GEMINI.md

Member list
constants.ts: 医学静态词典，定义 11 个 3D 解剖预设锚点、VAS 1-10 低眩光色阶、分类诱因/保护因子/先兆/缓解库、国内神经内科高频药库及 MIDAS/HIT-6 标准题库。
clinical-engine.ts: 循证统计大脑，计算跨天 MHD/MMD、分大类 MOH 红线预警（曲普坦/复方 ≥10 天、NSAIDs ≥15 天、吉泮独立统计）、2 小时药效、N1 诱因与保护因子关联、3D 热点深度统计、预防药调药前后对比与 MIDAS/HIT-6 自动计分。
ai-parser.ts: 中文偏头痛口述结构化引擎，内置离线零配置语义解析，并支持用户自填 Gemini/DeepSeek/OpenAI 兼容 API Key 增强解析与生成周期临床洞察。
weather.ts: 接入免密钥 Open-Meteo API，自动捕获实时温湿度、当前气压与 24 小时气压变化幅（hPa Δ）。
seed-data.ts: 生成相对当前日期的真实感临床演示数据，包含 3D 深层眼眶/太阳穴痛点、瑞美吉泮/散利痛/布洛芬、预防调药对比与经期重叠样本。
storage.ts: Local-First 数据仓库与可选 Supabase 快照双向同步接口，提供 JSON 完整备份导入导出与 CSV 表格导出。
supabase/: 浏览器与服务端 Supabase 客户端工厂子目录（见 supabase/GEMINI.md）。

[PROTOCOL]: Update this header on change, then check GEMINI.md
