'use client';

/**
 * [INPUT]: 依赖 next/dynamic 懒加载 Head3DScene，依赖 atlas-loader、geometry.ts、src/lib/constants.ts 与 src/types/migraine.ts
 * [OUTPUT]: 导出真实 Z-Anatomy 3D 交互选点器 Head3DPainPicker（含 7 大解剖系统显隐、写实/透视/瓷白/线框、明亮/暗夜影棚、爆炸拆解、三轴剖切、颅内深度滑块、痛质多点管理与手抖快捷锚点）
 * [POS]: 发作记录器的核心空间交互组件，让患者直观由表及里定位头皮表层、眼眶后、神经血管与颅内深部痛点
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import React, { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Expand,
  Layers,
  Plus,
  RotateCw,
  Scissors,
  Sun,
  Trash2,
} from 'lucide-react';
import { ANATOMY_SYSTEMS, type AnatomySystemId } from '@/components/head3d/atlas-loader';
import { classifyAnatomicalZone } from '@/components/head3d/geometry';
import type {
  ClipAxis,
  HeadRenderStyle,
  HeadTapHit,
  StageBackdrop,
} from '@/components/head3d/Head3DScene';
import {
  ANATOMICAL_PRESETS,
  DEPTH_LAYER_META,
  PAIN_QUALITY_OPTIONS,
  getDepthLayer,
  getPainMeta,
} from '@/lib/constants';
import type { PainPoint3D, PainQuality, VisualMode } from '@/types/migraine';

const Head3DScene = dynamic(() => import('@/components/head3d/Head3DScene'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center text-xs text-ink-muted">
      正在初始化 Z-Anatomy 3D 解剖视口...
    </div>
  ),
});

const CAMERA_VIEWS: Array<{ label: string; pos: [number, number, number] }> = [
  { label: '3/4', pos: [1.15, 0.28, 4.25] },
  { label: '正面', pos: [0, 0.22, 4.45] },
  { label: '左侧', pos: [4.35, 0.22, 0.55] },
  { label: '右侧', pos: [-4.35, 0.22, 0.55] },
  { label: '后枕', pos: [0, 0.18, -4.45] },
  { label: '顶视', pos: [0, 4.45, 0.95] },
];

const RENDER_STYLES: Array<{ id: HeadRenderStyle; label: string }> = [
  { id: 'anatomical', label: '解剖写实' },
  { id: 'xray', label: '透视' },
  { id: 'porcelain', label: '瓷白' },
  { id: 'wireframe', label: '线框' },
];

const CLIP_OPTIONS: Array<{ id: ClipAxis; label: string }> = [
  { id: 'none', label: '关闭' },
  { id: 'sagittal', label: '左右剖(矢状)' },
  { id: 'axial', label: '上下剖(水平)' },
  { id: 'coronal', label: '前后剖(冠状)' },
];

const DEFAULT_VISIBLE: Record<AnatomySystemId, boolean> = {
  muscle: true,
  skull: true,
  eye: true,
  vessel: true,
  nerve: true,
  membrane: true,
  brain: true,
};

interface Head3DPainPickerProps {
  painPoints: PainPoint3D[];
  overallPainLevel: number;
  visualMode: VisualMode;
  onChange: (nextPoints: PainPoint3D[]) => void;
}

export default function Head3DPainPicker({
  painPoints,
  overallPainLevel,
  visualMode,
  onChange,
}: Head3DPainPickerProps) {
  const [selectedId, setSelectedId] = useState<string | null>(painPoints[0]?.id ?? null);
  const [renderStyle, setRenderStyle] = useState<HeadRenderStyle>('anatomical');
  const [backdrop, setBackdrop] = useState<StageBackdrop>('studio_light');
  const [visibleSystems, setVisibleSystems] =
    useState<Record<AnatomySystemId, boolean>>(DEFAULT_VISIBLE);
  const [explodePct, setExplodePct] = useState(0);
  const [clipAxis, setClipAxis] = useState<ClipAxis>('none');
  const [clipOffset, setClipOffset] = useState(0.15);
  const [autoRotate, setAutoRotate] = useState(false);
  const [addMode, setAddMode] = useState(false);
  const [showAdvancedTools, setShowAdvancedTools] = useState(false);
  const [hoveredStructure, setHoveredStructure] = useState<string | null>(null);
  const [cameraTarget, setCameraTarget] = useState<[number, number, number] | null>(null);

  const activePoint = useMemo(
    () => painPoints.find((p) => p.id === selectedId) ?? painPoints[0] ?? null,
    [painPoints, selectedId]
  );

  // 深度滑块联动外层肌肉与颅骨透明剥离，让你直接看清痛核潜入眼眶/大脑
  const outerPeel = useMemo(() => {
    if (!activePoint) return 0;
    return Math.max(0, Math.min(1, activePoint.depth / 100));
  }, [activePoint]);

  const handleSurfaceTap = (hit: HeadTapHit) => {
    // 若直接点击到了内部大脑、神经、血管或眼球，自动赋对应的合理深度
    const autoDepth =
      hit.system === 'brain'
        ? 82
        : hit.system === 'nerve' || hit.system === 'vessel'
          ? 62
          : hit.system === 'eye'
            ? 52
            : hit.system === 'skull'
              ? 34
              : activePoint
                ? Math.min(30, activePoint.depth)
                : 18;

    const classified = classifyAnatomicalZone(hit.surfacePos, autoDepth, hit.structureLabel);

    if (painPoints.length === 0 || addMode) {
      const created: PainPoint3D = {
        id: `pt-${Date.now()}`,
        surfacePos: hit.surfacePos,
        normal: hit.normal,
        depth: autoDepth,
        depthLayer: classified.depthLayer,
        zoneId: classified.zoneId,
        zoneLabel: classified.zoneLabel,
        intensity: overallPainLevel,
        quality: activePoint?.quality ?? 'throbbing',
        isPrimary: painPoints.length === 0,
      };
      onChange([...painPoints, created]);
      setSelectedId(created.id);
      setAddMode(false);
      return;
    }

    const targetId = activePoint?.id ?? painPoints[0].id;
    onChange(
      painPoints.map((pt) =>
        pt.id === targetId
          ? {
              ...pt,
              surfacePos: hit.surfacePos,
              normal: hit.normal,
              depth: autoDepth,
              depthLayer: classified.depthLayer,
              zoneId: classified.zoneId,
              zoneLabel: classified.zoneLabel,
            }
          : pt
      )
    );
  };

  const handlePresetTap = (preset: (typeof ANATOMICAL_PRESETS)[number]) => {
    setCameraTarget([...preset.cameraPos]);
    setAutoRotate(false);

    const existing = painPoints.find((p) => p.zoneId === preset.zoneId);
    if (existing && !addMode) {
      setSelectedId(existing.id);
      return;
    }

    const created: PainPoint3D = {
      id: `pt-${Date.now()}`,
      surfacePos: [...preset.surfacePos],
      normal: [...preset.normal],
      depth: preset.defaultDepth,
      depthLayer: getDepthLayer(preset.defaultDepth),
      zoneId: preset.zoneId,
      zoneLabel: preset.label,
      intensity: overallPainLevel,
      quality: activePoint?.quality ?? 'throbbing',
      isPrimary: painPoints.length === 0,
    };

    if (painPoints.length === 0 || addMode) {
      onChange([...painPoints, created]);
      setSelectedId(created.id);
      setAddMode(false);
    } else {
      const targetId = activePoint?.id ?? painPoints[0].id;
      onChange(
        painPoints.map((pt) =>
          pt.id === targetId
            ? {
                ...created,
                id: pt.id,
                isPrimary: pt.isPrimary,
                intensity: pt.intensity,
                quality: pt.quality,
              }
            : pt
        )
      );
    }
  };

  const updateActivePoint = (patch: Partial<PainPoint3D>) => {
    if (!activePoint) return;
    onChange(
      painPoints.map((pt) => {
        if (pt.id !== activePoint.id) return pt;
        const nextDepth = patch.depth ?? pt.depth;
        const classified =
          patch.depth !== undefined
            ? classifyAnatomicalZone(pt.surfacePos, nextDepth)
            : { zoneId: pt.zoneId, zoneLabel: pt.zoneLabel, depthLayer: pt.depthLayer };
        return {
          ...pt,
          ...patch,
          depth: nextDepth,
          depthLayer: getDepthLayer(nextDepth),
          zoneLabel:
            pt.zoneId === 'left_retro_orbital' || pt.zoneId === 'right_retro_orbital'
              ? classified.zoneLabel
              : pt.zoneLabel,
        };
      })
    );
  };

  const removePoint = (id: string) => {
    const next = painPoints.filter((p) => p.id !== id);
    if (next.length > 0 && !next.some((p) => p.isPrimary)) {
      next[0] = { ...next[0], isPrimary: true };
    }
    onChange(next);
    setSelectedId(next[0]?.id ?? null);
  };

  const toggleSystem = (id: AnatomySystemId) => {
    setVisibleSystems((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const applyExposeBrainPreset = () => {
    const brainExposed = !visibleSystems.muscle && !visibleSystems.skull;
    if (brainExposed) {
      setVisibleSystems(DEFAULT_VISIBLE);
    } else {
      setVisibleSystems({
        muscle: false,
        skull: false,
        eye: true,
        vessel: true,
        nerve: true,
        membrane: false,
        brain: true,
      });
    }
  };

  const activeLayerMeta = activePoint ? DEPTH_LAYER_META[activePoint.depthLayer] : null;
  const activePainMeta = activePoint
    ? getPainMeta(activePoint.intensity)
    : getPainMeta(overallPainLevel);

  return (
    <div className="space-y-3">
      {/* 顶部视角 + 渲染质感 + 影棚切换栏 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1">
          {CAMERA_VIEWS.map((view) => (
            <button
              key={view.label}
              type="button"
              onClick={() => {
                setCameraTarget([...view.pos]);
                setAutoRotate(false);
              }}
              className="rounded-full border border-borderc bg-surface-card px-2.5 py-1 text-[11px] font-medium text-ink-secondary transition hover:border-borderc-strong hover:text-ink-primary"
            >
              {view.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {RENDER_STYLES.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setRenderStyle(st.id)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                renderStyle === st.id
                  ? 'bg-cta text-cta-ink'
                  : 'border border-borderc bg-surface-card text-ink-secondary hover:text-ink-primary'
              }`}
            >
              {st.label}
            </button>
          ))}

          {visualMode !== 'green525' && (
            <button
              type="button"
              onClick={() =>
                setBackdrop((b) => (b === 'studio_light' ? 'studio_dark' : 'studio_light'))
              }
              className="inline-flex items-center gap-1 rounded-full border border-borderc bg-surface-card px-2.5 py-1 text-[11px] font-medium text-ink-secondary hover:text-ink-primary"
              title="切换明亮医学影棚 / 暗夜背景"
            >
              <Sun className="h-3 w-3" />
              {backdrop === 'studio_light' ? '明亮影棚' : '暗夜背景'}
            </button>
          )}

          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className={`inline-flex items-center rounded-full border p-1.5 text-xs transition ${
              autoRotate
                ? 'border-accent-border bg-accent text-accent-ink'
                : 'border-borderc bg-surface-card text-ink-secondary'
            }`}
            title="自动缓慢旋转"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 真实 Z-Anatomy 3D 主视口 */}
      <div className="relative h-[350px] w-full overflow-hidden rounded-2xl border border-borderc sm:h-[400px]">
        <Head3DScene
          mode="interactive"
          painPoints={painPoints}
          activePointId={activePoint?.id ?? null}
          visualMode={visualMode}
          renderStyle={renderStyle}
          backdrop={backdrop}
          visibleSystems={visibleSystems}
          outerPeel={outerPeel}
          explodeAmount={explodePct / 100}
          clipAxis={clipAxis}
          clipOffset={clipOffset}
          targetCameraPos={cameraTarget}
          autoRotate={autoRotate}
          onSurfaceTap={handleSurfaceTap}
          onHoverStructure={setHoveredStructure}
          onSelectPoint={(id) => setSelectedId(id)}
        />

        {/* 左上角交互提示与实时解剖悬停识别 */}
        <div className="pointer-events-none absolute left-3 top-3 flex flex-col gap-1.5">
          <div className="rounded-xl border border-black/10 bg-black/60 px-2.5 py-1 text-[11px] text-white/90 backdrop-blur-md">
            {addMode
              ? '点击头颅任意结构以添加放射痛点'
              : '单指旋转 · 轻点肌肉/颅骨/大脑定位痛处'}
          </div>
          {hoveredStructure && (
            <div className="w-fit rounded-lg border border-accent-border bg-black/75 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-md">
              解剖结构：{hoveredStructure}
            </div>
          )}
        </div>

        {/* 右下角 CC BY-SA 4.0 数据来源署名 */}
        <div className="pointer-events-none absolute bottom-2.5 right-3 rounded-md bg-black/45 px-2 py-0.5 text-[10px] text-white/70 backdrop-blur-sm">
          Z-Anatomy / BodyParts3D · CC BY-SA 4.0
        </div>

        {/* 左下角当前选中痛点状态徽章 */}
        {activePoint && (
          <div className="pointer-events-none absolute bottom-2.5 left-3 flex items-center gap-2 rounded-xl border border-white/15 bg-black/70 px-3 py-1.5 backdrop-blur-md">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: activePainMeta.hex }}
            />
            <div className="text-xs text-white">
              <span className="font-medium">{activePoint.zoneLabel}</span>
              <span className="ml-2 text-white/70">
                {activeLayerMeta?.short} · 深度 {activePoint.depth}%
              </span>
            </div>
          </div>
        )}
      </div>

      {/* 7 大真实解剖系统一键显隐剥离条 */}
      <div className="rounded-[22px] border border-borderc bg-surface-card p-3.5 shadow-card">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-ink-primary">解剖分层开关（可剥离表层直点颅内）</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={applyExposeBrainPreset}
              className="rounded-full bg-accent px-3 py-1 text-[11px] font-semibold text-accent-ink"
            >
              {!visibleSystems.muscle && !visibleSystems.skull ? '恢复完整头颅' : '一键掀开露大脑/神经'}
            </button>
            <button
              type="button"
              onClick={() => setShowAdvancedTools((v) => !v)}
              className="inline-flex items-center gap-1 rounded-full border border-borderc bg-surface-subtle px-3 py-1 text-[11px] font-medium text-ink-secondary hover:text-ink-primary"
            >
              <Scissors className="h-3 w-3" />
              {showAdvancedTools ? '收起爆炸/剖切' : '爆炸拆解 & 剖切'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {ANATOMY_SYSTEMS.map((sys) => {
            const on = visibleSystems[sys.id];
            return (
              <button
                key={sys.id}
                type="button"
                onClick={() => toggleSystem(sys.id)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                  on
                    ? 'border-borderc-strong bg-surface-subtle text-ink-primary'
                    : 'border-borderc bg-surface-base/40 text-ink-muted line-through opacity-55'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: sys.dotColor }}
                />
                {sys.short}
              </button>
            );
          })}
        </div>

        {showAdvancedTools && (
          <div className="mt-3 space-y-3 border-t border-borderc pt-3">
            <div>
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1 font-medium text-ink-secondary">
                  <Expand className="h-3.5 w-3.5 text-ink-primary" />
                  爆炸拆解解剖层（Explode Anatomy）
                </span>
                <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold tabular-nums text-accent-ink">
                  {explodePct}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={2}
                value={explodePct}
                onChange={(e) => setExplodePct(Number(e.target.value))}
                className="h-1.5 w-full cursor-pointer accent-ink-primary"
              />
            </div>

            <div>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1 font-medium text-ink-secondary">
                  <Scissors className="h-3.5 w-3.5 text-ink-primary" />
                  医学剖切平面（剖开颅骨直视内部）
                </span>
                <div className="flex gap-1">
                  {CLIP_OPTIONS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setClipAxis(c.id)}
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium ${
                        clipAxis === c.id
                          ? 'bg-cta text-cta-ink'
                          : 'bg-surface-subtle text-ink-secondary'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>
              {clipAxis !== 'none' && (
                <input
                  type="range"
                  min={-0.95}
                  max={0.95}
                  step={0.03}
                  value={clipOffset}
                  onChange={(e) => setClipOffset(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-ink-primary"
                />
              )}
            </div>
          </div>
        )}
      </div>

      {/* 核心穿透深度滑块 */}
      <div className="rounded-[22px] border border-borderc bg-surface-card p-3.5 shadow-card">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-ink-primary">
            <Layers className="h-4 w-4 text-ink-secondary" />
            疼痛穿透深度（超过 55% 自动剥离外层潜入颅内）
          </span>
          <span className="rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-bold text-accent-ink">
            {activePoint
              ? `${DEPTH_LAYER_META[activePoint.depthLayer].short} · ${activePoint.depth}%`
              : '请轻点头部或选下方部位'}
          </span>
        </div>

        <input
          type="range"
          min={0}
          max={100}
          step={2}
          disabled={!activePoint}
          value={activePoint?.depth ?? 25}
          onChange={(e) => updateActivePoint({ depth: Number(e.target.value) })}
          className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-surface-base accent-ink-primary disabled:opacity-40"
        />

        <div className="mt-1.5 flex justify-between text-[11px] text-ink-muted">
          <span>0% 表层肌肉/头皮</span>
          <span>50% 眼眶后/鼻窦/血管</span>
          <span>100% 颅内大脑/脑干深部</span>
        </div>

        {activePoint && (
          <div className="mt-3 space-y-2.5 border-t border-borderc pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-ink-secondary">痛感性质（3D 搏动动效）</span>
              <div className="flex flex-wrap gap-1.5">
                {PAIN_QUALITY_OPTIONS.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => updateActivePoint({ quality: q.id as PainQuality })}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                      activePoint.quality === q.id
                        ? 'bg-cta text-cta-ink'
                        : 'bg-surface-subtle text-ink-secondary hover:text-ink-primary'
                    }`}
                  >
                    {q.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {painPoints.map((pt, i) => {
                const selected = pt.id === activePoint.id;
                const pMeta = getPainMeta(pt.intensity);
                return (
                  <div
                    key={pt.id}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                      selected
                        ? 'border-accent-border bg-accent text-accent-ink'
                        : 'border-borderc bg-surface-subtle text-ink-secondary'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(pt.id)}
                      className="inline-flex items-center gap-1.5"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: pMeta.hex }}
                      />
                      <span>
                        {i === 0 ? '首发:' : `放射${i}:`} {pt.zoneLabel}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removePoint(pt.id)}
                      className="ml-0.5 opacity-70 hover:text-coral-ink hover:opacity-100"
                      aria-label="删除此痛点"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() => setAddMode((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-full border border-dashed px-2.5 py-1 text-xs font-medium transition ${
                  addMode
                    ? 'border-ink-primary bg-accent text-accent-ink'
                    : 'border-borderc-strong text-ink-secondary hover:border-ink-primary hover:text-ink-primary'
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                {addMode ? '请点选新位置...' : '叠加放射痛点'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 手抖兜底快捷定位 */}
      <div>
        <div className="mb-1.5 text-xs text-ink-muted">手抖/剧痛快捷定位（一键旋转并锁定解剖部位）：</div>
        <div className="flex flex-wrap gap-1.5">
          {ANATOMICAL_PRESETS.map((preset) => {
            const isPicked = painPoints.some((p) => p.zoneId === preset.zoneId);
            return (
              <button
                key={preset.zoneId}
                type="button"
                onClick={() => handlePresetTap(preset)}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                  isPicked
                    ? 'border-accent-border bg-accent text-accent-ink'
                    : 'border-borderc bg-surface-card text-ink-secondary hover:border-borderc-strong hover:text-ink-primary'
                }`}
              >
                {preset.shortLabel}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
