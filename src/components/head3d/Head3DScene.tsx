'use client';

/**
 * [INPUT]: 依赖 @react-three/fiber、@react-three/drei、three、src/components/head3d/atlas-loader.ts、geometry.ts 与 src/lib/constants.ts
 * [OUTPUT]: 导出真实 Z-Anatomy 7 大解剖系统 3D 头脑渲染引擎 Head3DScene（支持写实解剖/瓷白/透视/线框模式、分层显隐、爆炸拆解动画、三轴医学剖切平面、真实结构点选、表层+颅内痛核及累积热力图）
 * [POS]: head3d 模块的 WebGL 渲染内核，被 Head3DPainPicker 与 AnalyticsView 复用
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Html, Line, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  type AnatomySystemId,
  type LoadedAnatomyAtlas,
  type LoadedAnatomyGroup,
  loadHeadAnatomyAtlas,
} from '@/components/head3d/atlas-loader';
import { computeInternalPainPosition } from '@/components/head3d/geometry';
import { getPainMeta } from '@/lib/constants';
import type { PainPoint3D, VisualMode } from '@/types/migraine';

export type HeadRenderStyle = 'anatomical' | 'porcelain' | 'xray' | 'wireframe';
export type ClipAxis = 'none' | 'sagittal' | 'axial' | 'coronal';
export type StageBackdrop = 'studio_light' | 'studio_dark';

export interface HeadTapHit {
  surfacePos: [number, number, number];
  normal: [number, number, number];
  structureLabel: string;
  system: AnatomySystemId;
}

export interface Head3DSceneProps {
  mode: 'interactive' | 'heatmap';
  painPoints: PainPoint3D[];
  activePointId?: string | null;
  visualMode: VisualMode;
  renderStyle: HeadRenderStyle;
  backdrop: StageBackdrop;
  visibleSystems: Record<AnatomySystemId, boolean>;
  /** 0~1 控制外层肌肉与颅骨的自动透明剥离程度（联动深度滑块） */
  outerPeel: number;
  /** 0~1 爆炸拆解比例 */
  explodeAmount: number;
  /** 三轴剖切平面 */
  clipAxis: ClipAxis;
  /** 剖切平面位置 -1.1 ~ 1.1 */
  clipOffset: number;
  targetCameraPos?: [number, number, number] | null;
  autoRotate?: boolean;
  onSurfaceTap?: (hit: HeadTapHit) => void;
  onHoverStructure?: (label: string | null) => void;
  onSelectPoint?: (id: string) => void;
  onAtlasReady?: (partCount: number) => void;
}

/* ==================== 平滑相机控制器 ==================== */

function CameraRig({
  targetCameraPos,
  autoRotate,
}: {
  targetCameraPos?: [number, number, number] | null;
  autoRotate?: boolean;
}) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();
  const desiredPosRef = useRef<THREE.Vector3 | null>(null);

  useEffect(() => {
    if (targetCameraPos) {
      desiredPosRef.current = new THREE.Vector3(...targetCameraPos);
    }
  }, [targetCameraPos]);

  useFrame((_, delta) => {
    if (desiredPosRef.current) {
      camera.position.lerp(desiredPosRef.current, Math.min(1, delta * 6.5));
      if (camera.position.distanceTo(desiredPosRef.current) < 0.025) {
        desiredPosRef.current = null;
      }
      controlsRef.current?.update();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enablePan={false}
      enableDamping
      dampingFactor={0.08}
      minDistance={2.2}
      maxDistance={7.6}
      autoRotate={Boolean(autoRotate)}
      autoRotateSpeed={0.85}
      onStart={() => {
        desiredPosRef.current = null;
      }}
    />
  );
}

/* ==================== 单个解剖系统网格（支持平滑爆炸位移与材质切换） ==================== */

function AnatomyGroupMesh({
  group,
  visible,
  opacity,
  renderStyle,
  visualMode,
  explodeAmount,
  clipPlane,
  interactive,
  onPointerDown,
  onPointerUp,
  onHover,
}: {
  group: LoadedAnatomyGroup;
  visible: boolean;
  opacity: number;
  renderStyle: HeadRenderStyle;
  visualMode: VisualMode;
  explodeAmount: number;
  clipPlane: THREE.Plane | null;
  interactive: boolean;
  onPointerDown: (e: ThreeEvent<PointerEvent>) => void;
  onPointerUp: (e: ThreeEvent<PointerEvent>) => void;
  onHover: (label: string | null) => void;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const curExplode = useRef(0);

  const colorHex = useMemo(() => {
    if (visualMode === 'green525') {
      // 525nm 护眼模式下将高饱和红白压低为柔和暗绿灰阶，同时保留层次反差
      if (group.system === 'muscle') return '#3b6b4a';
      if (group.system === 'skull') return '#5c8f6b';
      if (group.system === 'vessel') return '#4ba868';
      if (group.system === 'nerve') return '#76cf8f';
      if (group.system === 'brain') return '#4e855f';
      return '#62a376';
    }
    if (renderStyle === 'porcelain') {
      if (group.system === 'skull') return '#eceae3';
      if (group.system === 'muscle') return '#d7d4cd';
      if (group.system === 'vessel') return '#c5bec0';
      if (group.system === 'nerve') return '#dfd9c8';
      if (group.system === 'brain') return '#d4d8df';
      return '#e2e5ea';
    }
    return group.color;
  }, [group.color, group.system, renderStyle, visualMode]);

  const roughness = useMemo(() => {
    if (renderStyle === 'porcelain') return 0.34;
    if (group.tissue === 'glass') return 0.12;
    if (group.tissue === 'artery' || group.tissue === 'vein') return 0.3;
    if (group.tissue === 'bone' || group.tissue === 'tooth') return 0.44;
    return 0.54;
  }, [group.tissue, renderStyle]);

  const finalOpacity = group.tissue === 'glass' ? Math.min(opacity, 0.45) : opacity;
  const isTransparent = finalOpacity < 0.98 || group.tissue === 'glass';

  useFrame((_, delta) => {
    if (!meshRef.current) return;
    curExplode.current = THREE.MathUtils.lerp(
      curExplode.current,
      explodeAmount,
      Math.min(1, delta * 8)
    );
    const e = curExplode.current * 1.2;
    meshRef.current.position.set(
      group.explodeVec[0] * e,
      group.explodeVec[1] * e,
      group.explodeVec[2] * e
    );
  });

  if (!visible || finalOpacity <= 0.03) return null;

  return (
    <mesh
      ref={meshRef}
      geometry={group.geometry}
      castShadow={!isTransparent}
      receiveShadow
      userData={{
        anatomyLabel: group.label,
        anatomySystem: group.system,
        pickableOpacity: finalOpacity,
      }}
      onPointerDown={interactive ? onPointerDown : undefined}
      onPointerUp={interactive ? onPointerUp : undefined}
      onPointerOver={
        interactive
          ? (e) => {
              if (finalOpacity < 0.22) return;
              e.stopPropagation();
              onHover(group.label);
            }
          : undefined
      }
      onPointerOut={interactive ? () => onHover(null) : undefined}
    >
      <meshStandardMaterial
        color={colorHex}
        roughness={roughness}
        metalness={renderStyle === 'porcelain' ? 0.05 : 0.02}
        side={THREE.DoubleSide}
        transparent={isTransparent}
        opacity={finalOpacity}
        depthWrite={!isTransparent}
        wireframe={renderStyle === 'wireframe'}
        clippingPlanes={clipPlane ? [clipPlane] : []}
        clipShadows
      />
    </mesh>
  );
}

/* ==================== 3D 疼痛发光核心与痛质动效 ==================== */

function PainOrb({
  point,
  isSelected,
  heatmapMode,
  onSelect,
}: {
  point: PainPoint3D;
  isSelected: boolean;
  heatmapMode: boolean;
  onSelect?: (id: string) => void;
}) {
  const haloRef = useRef<THREE.Mesh>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  const meta = getPainMeta(point.intensity);
  const internalPos = useMemo(
    () => computeInternalPainPosition(point.surfacePos, point.normal, point.depth),
    [point.surfacePos, point.normal, point.depth]
  );

  const baseRadius = heatmapMode
    ? 0.09 + point.intensity * 0.011
    : 0.068 + point.intensity * 0.008;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    let pulse = 1;
    if (point.quality === 'throbbing') {
      const phase = (t * 1.45) % 1;
      pulse =
        1 +
        0.28 * Math.exp(-Math.pow((phase - 0.18) / 0.08, 2)) +
        0.16 * Math.exp(-Math.pow((phase - 0.38) / 0.09, 2));
    } else if (point.quality === 'stabbing') {
      pulse = 1 + 0.38 * Math.pow(Math.max(0, Math.sin(t * 4.6)), 8);
    } else if (point.quality === 'explosive') {
      pulse = 1 + 0.26 * Math.sin(t * 2.6);
    } else {
      pulse = 1 + 0.1 * Math.sin(t * 1.3);
    }

    if (haloRef.current) haloRef.current.scale.setScalar(pulse * (isSelected ? 1.18 : 1));
    if (coreRef.current) coreRef.current.scale.setScalar(1 + (pulse - 1) * 0.45);
    if (ringRef.current) {
      const wave = (t * 0.75) % 1;
      ringRef.current.scale.setScalar(0.85 + wave * 1.85);
      const mat = ringRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - wave) * (isSelected ? 0.72 : 0.38);
    }
  });

  const showTether = !heatmapMode && point.depth > 14;

  return (
    <group>
      {showTether && (
        <>
          <mesh position={point.surfacePos}>
            <sphereGeometry args={[0.024, 14, 14]} />
            <meshBasicMaterial color={meta.hex} transparent opacity={0.9} />
          </mesh>
          <Line
            points={[point.surfacePos, internalPos]}
            color={meta.hex}
            lineWidth={1.8}
            transparent
            opacity={0.78}
            dashed
            dashSize={0.04}
            gapSize={0.025}
          />
        </>
      )}

      <group
        position={internalPos}
        onClick={(e) => {
          if (heatmapMode) return;
          e.stopPropagation();
          onSelect?.(point.id);
        }}
      >
        <mesh ref={coreRef} renderOrder={20}>
          <sphereGeometry args={[baseRadius * 0.56, 20, 20]} />
          <meshBasicMaterial
            color={meta.hex}
            transparent
            opacity={heatmapMode ? 0.6 : 0.96}
            depthTest={false}
          />
        </mesh>
        <mesh ref={haloRef} renderOrder={19}>
          <sphereGeometry args={[baseRadius * 1.5, 24, 24]} />
          <meshBasicMaterial
            color={meta.hex}
            transparent
            opacity={heatmapMode ? 0.28 : 0.42}
            depthWrite={false}
            depthTest={false}
          />
        </mesh>
        {(isSelected || point.quality === 'explosive') && !heatmapMode && (
          <mesh ref={ringRef} renderOrder={21}>
            <sphereGeometry args={[baseRadius * 1.18, 18, 18]} />
            <meshBasicMaterial
              color="#ffffff"
              wireframe
              transparent
              opacity={0.45}
              depthWrite={false}
              depthTest={false}
            />
          </mesh>
        )}
      </group>
    </group>
  );
}

/* ==================== 放射路径曲线 ==================== */

function RadiationArcs({ points }: { points: PainPoint3D[] }) {
  const curves = useMemo(() => {
    if (points.length < 2) return [];
    const primary = points.find((p) => p.isPrimary) ?? points[0];
    const start = new THREE.Vector3(
      ...computeInternalPainPosition(primary.surfacePos, primary.normal, primary.depth)
    );
    return points
      .filter((p) => p.id !== primary.id)
      .map((target) => {
        const end = new THREE.Vector3(
          ...computeInternalPainPosition(target.surfacePos, target.normal, target.depth)
        );
        const mid = start.clone().add(end).multiplyScalar(0.5).multiplyScalar(1.14);
        const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
        return {
          id: `${primary.id}-${target.id}`,
          pts: curve.getPoints(24).map((v) => [v.x, v.y, v.z] as [number, number, number]),
          color: getPainMeta(primary.intensity).hex,
        };
      });
  }, [points]);

  return (
    <>
      {curves.map((c) => (
        <Line
          key={c.id}
          points={c.pts}
          color={c.color}
          lineWidth={2.2}
          transparent
          opacity={0.78}
          dashed
          dashSize={0.05}
          gapSize={0.03}
        />
      ))}
    </>
  );
}

/* ==================== 真实 Z-Anatomy 头脑集合主场景 ==================== */

function AnatomyStage({
  atlas,
  mode,
  painPoints,
  activePointId,
  visualMode,
  renderStyle,
  backdrop,
  visibleSystems,
  outerPeel,
  explodeAmount,
  clipAxis,
  clipOffset,
  onSurfaceTap,
  onHoverStructure,
  onSelectPoint,
}: {
  atlas: LoadedAnatomyAtlas;
  mode: 'interactive' | 'heatmap';
  painPoints: PainPoint3D[];
  activePointId?: string | null;
  visualMode: VisualMode;
  renderStyle: HeadRenderStyle;
  backdrop: StageBackdrop;
  visibleSystems: Record<AnatomySystemId, boolean>;
  outerPeel: number;
  explodeAmount: number;
  clipAxis: ClipAxis;
  clipOffset: number;
  onSurfaceTap?: (hit: HeadTapHit) => void;
  onHoverStructure?: (label: string | null) => void;
  onSelectPoint?: (id: string) => void;
}) {
  const pointerDownXY = useRef<{ x: number; y: number } | null>(null);

  // 实时计算三轴医学剖切平面
  const clipPlane = useMemo(() => {
    if (clipAxis === 'none') return null;
    if (clipAxis === 'sagittal') return new THREE.Plane(new THREE.Vector3(-1, 0, 0), clipOffset);
    if (clipAxis === 'axial') return new THREE.Plane(new THREE.Vector3(0, -1, 0), clipOffset);
    return new THREE.Plane(new THREE.Vector3(0, 0, -1), clipOffset);
  }, [clipAxis, clipOffset]);

  const computeSystemOpacity = (sys: AnatomySystemId): number => {
    if (!visibleSystems[sys]) return 0;

    // 透视 X-Ray 模式或热力图模式下，表层肌骨半透明，内部大脑/血管/神经清晰可见
    if (renderStyle === 'xray' || mode === 'heatmap') {
      if (sys === 'muscle') return Math.max(0.08, 0.26 - outerPeel * 0.22);
      if (sys === 'skull') return Math.max(0.14, 0.36 - outerPeel * 0.2);
      if (sys === 'membrane') return 0.22;
      return 0.92;
    }

    // 写实/瓷白模式下，中浅层保持 100% 锐利立体解剖质感；深度滑过 55% 潜入颅内时，外层肌骨平滑渐隐露大脑
    if (sys === 'muscle') {
      if (outerPeel < 0.56) return 1;
      return Math.max(0.1, 1 - (outerPeel - 0.56) * 2.1);
    }
    if (sys === 'skull') {
      if (outerPeel < 0.7) return 1;
      return Math.max(0.18, 1 - (outerPeel - 0.7) * 2.6);
    }
    if (sys === 'membrane') return outerPeel > 0.65 ? 0.35 : 0.9;
    return 1;
  };

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (mode !== 'interactive') return;
    pointerDownXY.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e: ThreeEvent<PointerEvent>) => {
    if (mode !== 'interactive' || !onSurfaceTap || !pointerDownXY.current) return;
    const dist = Math.hypot(
      e.clientX - pointerDownXY.current.x,
      e.clientY - pointerDownXY.current.y
    );
    pointerDownXY.current = null;
    if (dist > 7) return;

    // 从射线全部交点中，挑选第一个未被剖切且未完全透视隐藏的真实解剖表面！
    const validHit = e.intersections.find((hit) => {
      const op = Number(hit.object.userData?.pickableOpacity ?? 1);
      if (op < 0.22) return false;
      if (clipPlane && clipPlane.distanceToPoint(hit.point) < -0.005) return false;
      return Boolean(hit.object.userData?.anatomyLabel);
    });

    if (!validHit) return;
    e.stopPropagation();

    const p = validHit.point;
    const n = validHit.face?.normal
      ? validHit.face.normal.clone().transformDirection(validHit.object.matrixWorld).normalize()
      : p.clone().normalize();

    onSurfaceTap({
      surfacePos: [
        Math.round(p.x * 1000) / 1000,
        Math.round(p.y * 1000) / 1000,
        Math.round(p.z * 1000) / 1000,
      ],
      normal: [
        Math.round(n.x * 1000) / 1000,
        Math.round(n.y * 1000) / 1000,
        Math.round(n.z * 1000) / 1000,
      ],
      structureLabel: String(validHit.object.userData.anatomyLabel),
      system: validHit.object.userData.anatomySystem as AnatomySystemId,
    });
  };

  const isLightStage = backdrop === 'studio_light' && visualMode !== 'green525';
  const badgeCls = isLightStage
    ? 'border-slate-300/80 bg-white/85 text-slate-700'
    : 'border-white/15 bg-black/55 text-white/75';

  return (
    <group position={[0, 0.06, 0]}>
      {atlas.groups.map((g) => (
        <AnatomyGroupMesh
          key={g.id}
          group={g}
          visible={visibleSystems[g.system]}
          opacity={computeSystemOpacity(g.system)}
          renderStyle={renderStyle}
          visualMode={visualMode}
          explodeAmount={explodeAmount}
          clipPlane={clipPlane}
          interactive={mode === 'interactive'}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onHover={(label) => onHoverStructure?.(label)}
        />
      ))}

      {mode === 'interactive' && <RadiationArcs points={painPoints} />}

      {painPoints.map((pt) => (
        <PainOrb
          key={pt.id}
          point={pt}
          isSelected={pt.id === activePointId}
          heatmapMode={mode === 'heatmap'}
          onSelect={onSelectPoint}
        />
      ))}

      {/* 医学左右方位牌（患者左=+X，右=-X；固定屏幕尺寸避免缩放变形） */}
      <Html position={[1.06, 0.04, 0]} center style={{ pointerEvents: 'none' }}>
        <span
          className={`whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-semibold leading-none backdrop-blur-sm ${badgeCls}`}
        >
          左 L
        </span>
      </Html>
      <Html position={[-1.06, 0.04, 0]} center style={{ pointerEvents: 'none' }}>
        <span
          className={`whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-semibold leading-none backdrop-blur-sm ${badgeCls}`}
        >
          右 R
        </span>
      </Html>
    </group>
  );
}

/* ==================== 导出主 3D 画布组件 ==================== */

export default function Head3DScene(props: Head3DSceneProps) {
  const [atlas, setAtlas] = useState<LoadedAnatomyAtlas | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    loadHeadAnatomyAtlas()
      .then((loaded) => {
        if (!alive) return;
        setAtlas(loaded);
        props.onAtlasReady?.(loaded.manifest.sourceParts);
      })
      .catch((err: unknown) => {
        if (!alive) return;
        setError(err instanceof Error ? err.message : '加载 3D 解剖模型失败');
      });
    return () => {
      alive = false;
    };
  }, []);

  const isGreen = props.visualMode === 'green525';
  const isLightStage = props.backdrop === 'studio_light' && !isGreen;

  if (error) {
    return (
      <div className="flex h-full w-full items-center justify-center p-4 text-center text-xs text-rose-300">
        {error}
      </div>
    );
  }

  return (
    <div
      className="relative h-full w-full"
      style={{
        background: isGreen
          ? 'radial-gradient(circle at 50% 42%, #0d2115 0%, #050c08 100%)'
          : isLightStage
            ? 'radial-gradient(circle at 50% 42%, #f4f5f8 0%, #dfe3ec 100%)'
            : 'radial-gradient(circle at 50% 42%, #232838 0%, #0e1118 100%)',
      }}
    >
      {!atlas && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 text-xs text-ink-secondary">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-accent border-t-transparent" />
          <span>正在加载 Z-Anatomy 708 块真实人体头脑解剖图谱...</span>
        </div>
      )}

      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [1.15, 0.28, 4.25], fov: 35 }}
        gl={{
          antialias: true,
          alpha: true,
          localClippingEnabled: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: isGreen ? 0.85 : 1.06,
          powerPreference: 'high-performance',
        }}
        className="h-full w-full touch-none select-none"
      >
        {/* 医学摄影棚级四点柔光系统（还原 Tripo3D 清晰立体解剖层次） */}
        <hemisphereLight
          args={[
            isGreen ? '#6be090' : '#f8faff',
            isGreen ? '#0a1f12' : '#4a5368',
            isGreen ? 0.72 : isLightStage ? 1.15 : 0.95,
          ]}
        />
        <directionalLight
          position={[3.4, 4.6, 4.2]}
          intensity={isGreen ? 0.95 : 1.55}
          color={isGreen ? '#8ef0ab' : '#fff8f0'}
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />
        <directionalLight
          position={[-3.6, 1.5, 2.8]}
          intensity={isGreen ? 0.45 : 0.72}
          color={isGreen ? '#55c77a' : '#d6e4ff'}
        />
        <directionalLight
          position={[0.4, 2.2, -4.0]}
          intensity={isGreen ? 0.4 : 0.85}
          color={isGreen ? '#4ec977' : '#e6ecff'}
        />

        {atlas && (
          <AnatomyStage
            atlas={atlas}
            mode={props.mode}
            painPoints={props.painPoints}
            activePointId={props.activePointId}
            visualMode={props.visualMode}
            renderStyle={props.renderStyle}
            backdrop={props.backdrop}
            visibleSystems={props.visibleSystems}
            outerPeel={props.outerPeel}
            explodeAmount={props.explodeAmount}
            clipAxis={props.clipAxis}
            clipOffset={props.clipOffset}
            onSurfaceTap={props.onSurfaceTap}
            onHoverStructure={props.onHoverStructure}
            onSelectPoint={props.onSelectPoint}
          />
        )}

        {/* 柔影托底（还原 Tripo3D 悬浮医疗图谱质感） */}
        <ContactShadows
          position={[0, -1.22, 0]}
          opacity={isLightStage ? 0.34 : 0.45}
          scale={4.2}
          blur={2.4}
          far={2.4}
        />

        <CameraRig targetCameraPos={props.targetCameraPos} autoRotate={props.autoRotate} />
      </Canvas>
    </div>
  );
}
