/**
 * [INPUT]: 依赖 three、src/lib/constants.ts 的解剖锚点与 src/types/migraine.ts
 * [OUTPUT]: 导出基于 Z-Anatomy 真实坐标系校准的颅内深层潜入算法（computeInternalPainPosition）与 3D 坐标反推临床解剖分区函数（classifyAnatomicalZone）
 * [POS]: head3d 模块的空间数学与临床映射核心，把三维点击坐标与真实解剖结构名映射为结构化偏头痛部位
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import * as THREE from 'three';
import { ANATOMICAL_PRESETS, getDepthLayer } from '@/lib/constants';
import type { AnatomicalZoneId, DepthLayer } from '@/types/migraine';

/* ==================== 痛点沿法线向颅内深部潜入计算（对齐 Z-Anatomy 归一化坐标） ==================== */

const CRANIAL_CORE = new THREE.Vector3(0, 0.3, -0.02);
const NECK_CORE = new THREE.Vector3(0, -0.78, -0.22);

/**
 * 将点击落点 + 深度百分比（0-100）映射到真实头颅内部三维坐标：
 * - 当用户直接穿透/剥离表层并点击颅内脑叶/血管/神经时，0% 即停留在点击的真实内部结构处；
 * - 当用户点击外层肌肉/颅骨后拖动深度滑块，0% 在表层，50% 在眼眶后/鼻窦/深层血管，100% 收敛至颅内核心。
 */
export function computeInternalPainPosition(
  surfacePos: [number, number, number],
  normal: [number, number, number],
  depthPct: number
): [number, number, number] {
  const t = Math.max(0, Math.min(100, depthPct)) / 100;
  const p = new THREE.Vector3(...surfacePos);
  const n = new THREE.Vector3(...normal);
  if (n.lengthSq() < 1e-6) n.set(0, 0, 1);
  else n.normalize();

  const core = p.y < -0.52 ? NECK_CORE : CRANIAL_CORE;
  const distToCore = p.distanceTo(core);

  // 如果点本身已经位于颅内深处（如剖切后直接点到大脑深部），缩减继续向内偏移幅度
  const innerDamp = Math.min(1, distToCore / 0.85);
  const inwardAlongNormal = p.clone().addScaledVector(n, -0.45 * t * innerDamp);
  const towardCore = p.clone().lerp(core, Math.min(0.88, t * 0.85));
  const blended = inwardAlongNormal.lerp(towardCore, Math.pow(t, 0.85));

  return [
    Math.round(blended.x * 1000) / 1000,
    Math.round(blended.y * 1000) / 1000,
    Math.round(blended.z * 1000) / 1000,
  ];
}

/* ==================== 3D 点击坐标 + 解剖结构名反推临床偏头痛分区 ==================== */

export function classifyAnatomicalZone(
  surfacePos: [number, number, number],
  depth: number,
  hitStructureLabel?: string
): { zoneId: AnatomicalZoneId; zoneLabel: string; depthLayer: DepthLayer } {
  const [x, y, z] = surfacePos;
  const depthLayer = getDepthLayer(depth);

  // 若直接命中真实内部大脑/神经/眼球结构，优先按解剖语义精细标注
  if (hitStructureLabel) {
    if (hitStructureLabel.includes('眼球') || hitStructureLabel.includes('眼轮匝肌')) {
      return {
        zoneId: x >= 0 ? 'left_retro_orbital' : 'right_retro_orbital',
        zoneLabel: x >= 0 ? '左眼眶 / 球后深处' : '右眼眶 / 球后深处',
        depthLayer,
      };
    }
    if (hitStructureLabel.includes('颞肌') || hitStructureLabel.includes('颞骨')) {
      return {
        zoneId: x >= 0 ? 'left_temple' : 'right_temple',
        zoneLabel: x >= 0 ? '左侧太阳穴（颞区）' : '右侧太阳穴（颞区）',
        depthLayer,
      };
    }
    if (hitStructureLabel.includes('额肌') || hitStructureLabel.includes('额骨')) {
      return { zoneId: 'forehead', zoneLabel: '前额 / 眉弓区', depthLayer };
    }
    if (
      hitStructureLabel.includes('大脑') ||
      hitStructureLabel.includes('脑干') ||
      hitStructureLabel.includes('小脑') ||
      hitStructureLabel.includes('边缘叶') ||
      hitStructureLabel.includes('脑岛')
    ) {
      return {
        zoneId: 'deep_intracranial',
        zoneLabel: `颅内深部 · ${hitStructureLabel}`,
        depthLayer: 'deep',
      };
    }
  }

  // 后颈与枕下区
  if (y < -0.52 && z < 0.05) {
    return { zoneId: 'cervical_neck', zoneLabel: '后颈 / 枕颈交界', depthLayer };
  }

  // 头顶区
  if (y > 0.78) {
    return { zoneId: 'vertex', zoneLabel: '头顶（顶骨区）', depthLayer };
  }

  // 颅内深部核心
  if (depth >= 76 && Math.abs(x) < 0.42 && y > -0.1) {
    return {
      zoneId: 'deep_intracranial',
      zoneLabel: hitStructureLabel ? `颅内深部 · ${hitStructureLabel}` : '颅内深部 / 核心区',
      depthLayer,
    };
  }

  // 后枕区
  if (z < -0.45) {
    if (x >= 0) return { zoneId: 'left_occipital', zoneLabel: '左后枕 / 风池区', depthLayer };
    return { zoneId: 'right_occipital', zoneLabel: '右后枕 / 风池区', depthLayer };
  }

  // 太阳穴（双侧颞部）
  if (Math.abs(x) > 0.48 && z >= -0.45 && z < 0.56) {
    if (x >= 0) return { zoneId: 'left_temple', zoneLabel: '左侧太阳穴（颞区）', depthLayer };
    return { zoneId: 'right_temple', zoneLabel: '右侧太阳穴（颞区）', depthLayer };
  }

  // 正面：前额 / 眼眶 / 鼻窦面颊
  if (y > 0.25) {
    return { zoneId: 'forehead', zoneLabel: '前额 / 眉弓区', depthLayer };
  }
  if (y >= -0.22) {
    if (x >= 0) {
      return {
        zoneId: 'left_retro_orbital',
        zoneLabel: depth >= 34 ? '左眼眶后深处' : '左眉弓 / 眼周',
        depthLayer,
      };
    }
    return {
      zoneId: 'right_retro_orbital',
      zoneLabel: depth >= 34 ? '右眼眶后深处' : '右眉弓 / 眼周',
      depthLayer,
    };
  }

  // 兜底匹配最近临床预设锚点
  let best = ANATOMICAL_PRESETS[5];
  let bestDist = Infinity;
  const tap = new THREE.Vector3(x, y, z);
  for (const preset of ANATOMICAL_PRESETS) {
    const d = tap.distanceTo(new THREE.Vector3(...preset.surfacePos));
    if (d < bestDist) {
      bestDist = d;
      best = preset;
    }
  }
  return { zoneId: best.zoneId, zoneLabel: best.label, depthLayer };
}
