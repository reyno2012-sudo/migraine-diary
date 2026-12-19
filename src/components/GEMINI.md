# src/components/
> L2 | Parent: ../../GEMINI.md

Member list
ThemeModeProvider.tsx: 全局唯一状态源与持久化调度上下文，同步维护北欧暖石实验室风与 525nm 窄带绿光视觉主题。
AppShell.tsx: 北欧暖石浮雕大画布外壳，承载「偏头痛日历」标志性橄榄炭灰弧形顶栏、胶囊导航、顶部 525nm 绿光护眼切换、移动端底栏与底部医学免责声明及 REYNO Lab 署名。
HomeView.tsx: 首页主控台，集成档案徽章、大号 KPI 数据条、2 小时药效回访、MOH 目标区间监控轨、酸橙高亮近期发作流与偏头痛色彩月历。
MigraineCalendar.tsx: 颜色深浅偏头痛月历，以 VAS 色阶呈现痛感强度，叠加无痛基线绿点、经期底纹、用药标记与选中日 3 秒打卡区。
AttackLoggerModal.tsx: 两段式发作记录主弹窗容器（① 极速 3D+痛级+药箱+语音+复刻；② 委托 AttackDetailStage 补全）。
AttackDetailStage.tsx: 发作记录 Stage 2 临床补全表单（起止时间、经期、实时气压抓取、分类/自定义诱因、ICHD-3 先兆、2h 药效与 24h 饮食）。
VoiceAIBar.tsx: Web Speech API 实时语音听写与中文口述一键解析条，自动回填 3D 痛点与表单字段。
BreathingCalmModal.tsx: 525nm 绿光暗室 4-7-8 呼吸安抚工具弹窗。
AnalyticsView.tsx: 多维洞察页，呈现 3D 累积痛点热力图、表层/深部占比、诱因 vs 保护因子排行、疼痛趋势、急性药效与预防调药前后对比。
ClinicalScalesModal.tsx: 标准 MIDAS（近 3 月）与 HIT-6（近 4 周）自测计分弹窗。
DoctorReportView.tsx: 神经内科复诊报告页，提供白底 A4 临床预览与一键浏览器打印导出 PDF。
SettingsView.tsx: 个性化与数据主权中心，管理个人药箱、自定义诱因/保护库、大模型 API、经期开关、Supabase 同步及 JSON/CSV 备份。
head3d/: 3D 解剖头颅引擎子目录（见 head3d/GEMINI.md）。
auth/: OAuth 云同步认证组件子目录（见 auth/GEMINI.md）。

[PROTOCOL]: Update this header on change, then check GEMINI.md
