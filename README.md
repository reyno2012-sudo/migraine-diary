# 偏头痛日历 · Migraine Diary

> **光敏友好 × 3D 真实解剖立体痛点定位 × AI 口述极速录入 × 神经内科复诊 A4 临床报告**  
> 由 **REYNO Lab** (`reyno@live.cn`) 设计与开发，专为偏头痛患者打造的零负担发作记录与复诊整理工具。

[![Next.js 14](https://img.shields.io/badge/Next.js-14_App_Router-191A17?style=flat-square&logo=nextdotjs)](https://nextjs.org/)
[![Three.js](https://img.shields.io/badge/Three.js-Z--Anatomy_3D-4B4B46?style=flat-square&logo=threedotjs)](https://threejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Local-First](https://img.shields.io/badge/Privacy-Local--First_+_Optional_Supabase_RLS-E5FA4A?style=flat-square&labelColor=191A17)](./supabase/schema.sql)
[![License](https://img.shields.io/badge/Code-MIT_%7C_3D_Anatomy-CC_BY--SA_4.0-5A5C54?style=flat-square)](./LICENSE)

---

## 为什么做这款应用？

偏头痛发作时，患者往往同时面临**剧痛、畏光、恶心与脑雾**——此时打开备忘录打字描述痛处或填一张 20 行的表单几乎是反人性的；而等到 1–3 个月去神经内科复诊时，患者又不得不花数小时翻找零散记录，却依然难以说清**月头痛天数、急性药使用频次（MOH 红线）、2 小时药效与真实诱因**。

**偏头痛日历**围绕四个核心理念重构了整个体验：

1. **发作期 10 秒零负担录入**：无需打字，单指旋转真实 3D 解剖头颅点选痛处（支持由表及里潜入眼眶后、鼻窦、三叉神经与大脑深部），点选 1–10 疼痛色阶与药箱即可完成记录；也可以直接说一句话让 AI 自动填表。
2. **视觉克制与 525nm 光敏护眼双模**：日常采用柔和低眩光的**北欧暖石灰石实验室美学（Warm Stone + Acid Lime）**；发作畏光时右上角一键切入基于临床光敏研究的 **525nm 窄带暗绿护眼模式**，并附带暗室 4-7-8 呼吸安抚工具。
3. **不仅记“诱因”，也记“保护因子与无痛日”**：借鉴 N1-Headache 循证方法，支持 3 秒无痛日与保护因子（规律作息、无麸质饮食、午休、运动等）打卡，剔除幸存者偏差。
4. **医患视觉分离的神经内科复诊报告**：一键输出白底高信息密度 A4 临床摘要（含 MHD/MMD、分大类 MOH 红线、急性药 2h 有效率、预防药调药前后对比、3D 解剖区分布与 MIDAS / HIT-6 量表），3 分钟让医生看懂过去一季度的病程。

---

## 页面介绍与实机截图

### 1. 首页工作台：色彩深浅偏头痛日历 + MOH 目标区间红线

- **偏头痛色彩月历**：格子颜色深浅直接代表当日最高痛级（VAS 1–10 温和递进色阶）；酸橙圆点标记「无痛基线日」，柔和珊瑚底纹标记「经期区间」，药丸角标提示当日急性用药。
- **临床红线与 MOH 监控轨**：自动按临床大类分别监测药物过度使用性头痛（MOH）红线——曲普坦/复方止痛药（如散利痛）`≥10 天/月` 预警、单纯 NSAIDs（如布洛芬）`≥15 天/月` 预警、CGRP 拮抗剂吉泮类（如瑞美吉泮）独立统计不误报。
- **温柔 2 小时药效回访 & 酸橙高亮近期记录**：未评估药效的记录自动在顶部轻柔提醒，点一下即可完成闭环；右侧近期发作列表支持一键复刻或补充编辑。

![偏头痛日历首页工作台](./docs/screenshots/01-home-calendar.png)

---

### 2. 发作极速 3D 定位器：真实 708 块 Z-Anatomy 头脑解剖模型

- **真实人体头颈解剖网格**：基于开源 **Z-Anatomy / BodyParts3D（CC BY-SA 4.0）** 的 708 块头脑结构压缩优化为 5.53 MB 二进制本地包，毫秒级离线解码，完整还原面部与头皮肌纤维、颅骨与齿列、眼球视路、红蓝动静脉、三叉/颅神经与大脑皮层。
- **4 种渲染质感 & 视角直达**：支持 **解剖写实 / 透视 / 瓷白 / 线框** 切换与 **明亮影棚 / 暗夜背景** 切换，并提供 6 个快捷视角与手抖一键解剖锚点。
- **AI 语音一句话填表**：点击麦克风说出“*左眼眶深处跳痛 7 分，昨晚熬夜加吹冷风，吃了瑞美吉泮半小时缓解*”，系统自动拆解 3D 部位、深度、痛级、诱因、伴随症状与用药。

![3D 解剖头颅交互选点器](./docs/screenshots/02-3d-head-picker.png)

---

### 3. 由表及里定位“头部里面”的疼痛：分层剥离 + 深度穿透 + 爆炸与剖切

针对传统 2D 身体图和普通 3D 表面模型无法表达“眼眶后深痛 / 颅内胀痛”的痛点，提供三种由表及里的深部定位方式：

- **7 大解剖系统开关 &「一键掀开露大脑/神经」**：随时隐藏表层肌肉、颅骨与脑膜，直接点击暴露出的眼球、三叉神经、动脉网或大脑颞叶/额叶。
- **穿透深度滑块（0% 表层 ↔ 50% 眼眶/鼻窦/血管 ↔ 100% 颅内深部）**：向右拖动超过 55% 时表层肌骨自动透明剥离，发光 VAS 痛核沿法线潜入颅内，并支持搏动跳痛/针刺/沉闷/胀裂动效及多痛点放射弧线。
- **爆炸拆解（Explode Anatomy）& 三轴医学剖切（矢状 / 水平 / 冠状 Cutaway）**：实时拆解或剖开颅骨直视内部解剖结构，射线拾取自动穿透已剖切层精准落点。

![一键掀开表层暴露大脑与神经血管](./docs/screenshots/03-3d-brain-deep.png)

---

### 4. 3D 洞察与多维分析：累积痛点热力 + 双向因子 + 药效与调药对比

- **3D 真实解剖累积热力图**：将近 30/90/180 天全部痛点叠加到同一颗可旋转/可爆炸拆解的 3D 头颅上，直观统计表层 / 中深层 / 颅内深部占比及 Top 高频解剖区。
- **斜纹酸橙疼痛趋势图 & 诱因 vs 保护因子**：交叉对比发作日与无痛基线日，量化暴露发作率与保护因子无痛率。
- **急性药 2h 有效率 & 预防方案调药前后对比**：标记调整预防药（如丙戊酸钠减量、启动 CGRP 单抗、尝试无麸质饮食）的日期后，自动对比调药前后 30 天月发作频次与均痛变化。

![3D 累积痛点热力与临床分析洞察](./docs/screenshots/04-analytics-insights.png)

---

### 5. 神经内科复诊报告：内置 MIDAS / HIT-6 量表 + 一键导出白底 A4 PDF

- 内置国际标准 **MIDAS（近 3 个月失能分级 I–IV 级）** 与 **HIT-6（近 4 周头痛影响测试）** 自测向导。
- 一键汇总为白底清晰排版、专为神经内科医生 3 分钟审阅设计的 **A4 复诊临床摘要单**（支持点击「导出 PDF / 打印 A4」直接存为 PDF 或打印带进诊室，并支持导出 Excel/CSV 明细表）。

![神经内科复诊 A4 临床摘要报告](./docs/screenshots/05-doctor-report.png)

---

### 6. 光敏安全：一键切换 525nm 窄带绿光护眼模式

- 参考哈佛医学院关于偏头痛光敏机制的临床研究（约 525nm 窄带绿光对畏光患者刺激最小），点击右上角「**525nm 护眼**」瞬间将全站界面与 3D 光源切换为低亮度柔和暗绿单色系；记录完成后可一键启动 **525nm 暗室 4-7-8 呼吸引导**。

![525nm 窄带绿光发作护眼模式](./docs/screenshots/06-green525-calm-mode.png)

---

## 系统使用方法

### 场景 A：正在头痛发作（10 秒极速记录）
1. 点击右上角 **「525nm 护眼」** 降低屏幕视觉刺激，点击 **「+ 正在头痛 · 极速 3D 记录」**。
2. 方式 1（零打字）：在顶部语音条点麦克风，直接口述痛处、分值与用药，点击 **「解析」** 自动填完。
3. 方式 2（滑动点选）：点选 **1–10 疼痛等级** → 旋转 3D 头颅点选痛处（或点底部手抖快捷部位），拖动 **深度滑块** 定位表层或颅内深部 → 一键点选 **个人药箱** 已服药物。
4. 点击 **「记好了，安心休息」** 或 **「保存并进暗室呼吸」**，放下手机休息即可。

### 场景 B：疼痛缓解后补充细节 & 日常 3 秒打卡
1. 在首页日历点选对应日期，点击编辑图标切至 **「② 诱因 / 先兆 / 气压 / 2h药效补全」**。
2. 点击 **「自动抓取实时天气与 24h 气压变化」**（免 API Key 自动接入 Open-Meteo），勾选或自行添加专属诱因（如味精、吹冷风、洗头未吹干、麸质食物）、ICHD-3 先兆症状与 2 小时药效。
3. **没有头痛的日子**也建议在日历选中当天，点 **「无痛打卡」** 并勾选当日坚持的保护因子（及经期标记），让分析页的诱因/保护对比越用越准。

### 场景 C：去神经内科复诊前（1 分钟出报告）
1. 进入 **「药箱设置」** 确认你的预防药调药节点已在「3D 洞察」页登记。
2. 切换到 **「复诊报告」**，选择 **近 3 个月（90天）**，顺手完成 **MIDAS** 与 **HIT-6** 自测。
3. 点击 **「导出 PDF / 打印 A4」**，在浏览器打印对话框中选择「另存为 PDF」或直接打印带进诊室。

> **提示**：首次打开应用会自动载入一组贴近真实偏头痛病程的**临床演示数据**以便立刻体验 3D 热力图与复诊报告；准备记录自己的真实数据时，前往 **「药箱设置 → 清空开始真实记录」** 即可从空白日历开始。

---

## 本地安装与运行方法

### 环境要求
- **Node.js** `>= 18.17`（推荐 Node 20+ / 24 LTS）
- **npm** `>= 9`

### 1. 克隆项目并安装依赖

```bash
git clone https://github.com/reyno2012-sudo/migraine-diary.git
cd migraine-diary
npm install
```

### 2. 启动本地开发服务器

```bash
npm run dev
```

浏览器打开 [http://localhost:3000](http://localhost:3000) 即可零配置完整使用（数据默认纯本地存储在浏览器 `localStorage`，不上传任何医疗隐私数据）。

### 3. 类型检查与生产环境构建

```bash
npm run typecheck
npm run build
npm run start
```

> **手机端作为 App 使用（PWA）**：部署到 HTTPS 域名（如 Vercel）后，在 iPhone Safari 点击「分享 → 添加到主屏幕」或 Android Chrome 点击「安装应用」，即可像原生 App 一样全屏秒开。

---

## 进阶配置方法（全可选）

### 1. 配置 AI 大模型增强口述解析（可选）

应用默认内置**离线中文偏头痛语义解析引擎**，无需任何 API Key 即可解析常见部位、深浅、痛级、诱因、先兆与药名。若希望深度理解复杂长句：

1. 进入应用内的 **「药箱设置 → AI 语音口述解析引擎配置」**。
2. 选择 **DeepSeek / OpenAI 兼容接口** 或 **Google Gemini API**。
3. 填入你的 API Key、Base URL 与模型名称（如 `deepseek-chat`、`gemini-2.0-flash`）。Key 仅保存在你自己的本机浏览器，不经任何第三方中转。

### 2. 配置 Supabase 多端私有云同步（可选）

项目采用 **Local-First + 可选 Supabase RLS 双轨架构**，未配置环境变量时自动运行在纯本地隐私模式。如需开启多设备云同步：

1. 在 [Supabase](https://supabase.com/) 创建项目，打开 SQL Editor 执行本仓库内的 [supabase/schema.sql](./supabase/schema.sql)（已对全部数据表强制开启 **Row Level Security / RLS**，仅允许 `auth.uid()` 本人读写）。
2. 在 Supabase 控制台的 **Authentication → Providers** 中启用 Google 或 GitHub OAuth，并将重定向地址（Redirect URL）添加为：
   - 本地开发：`http://localhost:3000/auth/callback`
   - 线上域名：`https://你的域名/auth/callback`
3. 复制 `.env.example` 为 `.env.local` 并填入公开配置：
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key
   ```
   > **安全原则**：切勿在客户端代码或 `NEXT_PUBLIC_*` 变量中暴露 `SUPABASE_SERVICE_ROLE_KEY`。
4. 重启 `npm run dev`，进入 **「药箱设置 → 隐私存储与 Supabase 可选云同步」** 即可通过 OAuth 登录并一键推拉加密快照。

### 3. 一键部署至 Vercel

将本仓库导入 [Vercel](https://vercel.com/) 即可自动识别 Next.js 14 构建部署（不填环境变量即为纯本地隐私版 PWA；填入上述两个 `NEXT_PUBLIC_SUPABASE_*` 变量即开启云同步）。

---

## 技术栈与目录结构

- **前端框架**：Next.js 14 (App Router) + React 18 + TypeScript 5.6 + TailwindCSS 3.4
- **3D 渲染**：Three.js 0.169 + `@react-three/fiber` + `@react-three/drei` + 自研 Uint16/Gzip 二进制解剖流解码器
- **数据可视化**：Recharts + 原生 `@media print` A4 临床排版引擎
- **数据与认证**：Local-First `localStorage` + JSON/CSV 导入导出 + `@supabase/ssr` (OAuth + RLS)

```text
migraine-diary/
├── GEMINI.md                     # 项目架构总览（L1 文档）
├── ATTRIBUTION.md                # Z-Anatomy / BodyParts3D CC BY-SA 4.0 署名声明
├── supabase/schema.sql           # 全表启用 RLS 的数据库初始化脚本
├── public/
│   ├── manifest.json             # PWA 安装清单
│   └── models/
│       ├── head-anatomy.json     # 71 临床分组解剖元数据
│       └── head-anatomy.pack     # 5.53 MB Gzip 二进制 3D 头脑网格
└── src/
    ├── app/                      # Next.js 14 App Router、双模主题 CSS 与 /auth/callback
    ├── components/
    │   ├── head3d/               # 真实 Z-Anatomy 3D 加载器、渲染内核、剥离/剖切/爆炸与选点器
    │   ├── auth/                 # Supabase OAuth 同步卡片
    │   └── *.tsx                 # 首页日历、发作记录弹窗、AI 语音条、3D 洞察、A4 复诊报告、量表与设置
    ├── lib/                      # 临床统计引擎(MHD/MOH/N1/MIDAS/HIT-6)、AI 解析、气象抓取与数据仓库
    └── types/                    # 全局领域模型契约
```

---

## 医学免责声明

> **重要提示**：本系统仅作为偏头痛患者个人记录日常发作情况、疼痛位置、用药频次与疑似诱因的辅助工具，**不构成任何医学诊断、处方或治疗建议**，亦不能替代专业神经内科医生的面对面临床诊疗。  
> 若出现突发剧烈“雷击样”头痛，或伴随高热、意识障碍、肢体无力/麻木、视物骤变或言语不清等异常警示症状，请立即前往医院急诊就医。

---

## 致谢、许可与联系

- **应用源码**：基于 [MIT License](./LICENSE) 开源。
- **3D 解剖模型资产**：`public/models/head-anatomy.*` 改编自 **Z-Anatomy** 与 **BodyParts3D (DBCLS)** 开源解剖数据集，遵循 **CC BY-SA 4.0** 协议，完整署名详见 [ATTRIBUTION.md](./ATTRIBUTION.md)。
- **作者与维护**：**REYNO Lab** · 联系邮箱：[reyno@live.cn](mailto:reyno@live.cn)
