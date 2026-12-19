# src/components/head3d/
> L2 | Parent: ../GEMINI.md

Member list
atlas-loader.ts: 单例缓存解码器，加载 public/models/head-anatomy.json 与 gzip 压缩二进制包 head-anatomy.pack（源自 CC BY-SA 4.0 Z-Anatomy 708 块真实人体头脑网格，分组为 71 组 7 大系统）。
geometry.ts: 对齐 Z-Anatomy 归一化坐标系的颅内安全潜入算法（computeInternalPainPosition）与 3D 坐标/结构名反推临床偏头痛分区函数（classifyAnatomicalZone）。
Head3DScene.tsx: React Three Fiber 写实医学图谱渲染内核，实现四点摄影棚布光、解剖写实/瓷白/透视/线框模式、7 大解剖系统显隐与剥离、爆炸拆解动画、三轴 WebGL 剖切平面、穿透拾取、发光痛核与累积热力图。
Head3DPainPicker.tsx: 移动端 3D 交互封装容器，提供视角胶囊、渲染模式与明亮/暗夜影棚切换、7 大系统开关、一键露大脑、爆炸与剖切控件、颅内深度滑块、痛质多点管理及手抖快捷解剖锚点。

[PROTOCOL]: Update this header on change, then check GEMINI.md
