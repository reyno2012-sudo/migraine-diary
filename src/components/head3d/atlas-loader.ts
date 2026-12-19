/**
 * [INPUT]: 依赖 three 与 public/models/head-anatomy.json + head-anatomy.pack（CC BY-SA 4.0 Z-Anatomy 资产）
 * [OUTPUT]: 导出单例缓存解码器 loadHeadAnatomyAtlas 及解剖系统元信息 ANATOMY_SYSTEMS
 * [POS]: head3d 模块的二进制 3D 资产加载与内存缓存层，保证同一会话仅下载解码一次并复用几何体
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import * as THREE from 'three';

export type AnatomySystemId =
  | 'muscle'
  | 'skull'
  | 'eye'
  | 'vessel'
  | 'nerve'
  | 'membrane'
  | 'brain';

export interface AnatomyGroupMeta {
  id: string;
  label: string;
  system: AnatomySystemId;
  systemLabel: string;
  tissue: string;
  side: 'Left' | 'Right' | 'Midline';
  color: string;
  layerOrder: number;
  partCount: number;
  vertCount: number;
  triCount: number;
  min: [number, number, number];
  span: [number, number, number];
  center: [number, number, number];
  explodeVec: [number, number, number];
  posOffset: number;
  posLength: number;
  idxOffset: number;
  idxLength: number;
  indexBytes: 2 | 4;
}

export interface AnatomyManifest {
  version: number;
  license: string;
  attribution: string;
  sourceParts: number;
  groupCount: number;
  totalVerts: number;
  totalTris: number;
  groups: AnatomyGroupMeta[];
}

export interface LoadedAnatomyGroup extends AnatomyGroupMeta {
  geometry: THREE.BufferGeometry;
}

export interface LoadedAnatomyAtlas {
  manifest: AnatomyManifest;
  groups: LoadedAnatomyGroup[];
}

export const ANATOMY_SYSTEMS: Array<{
  id: AnatomySystemId;
  label: string;
  short: string;
  dotColor: string;
}> = [
  { id: 'muscle', label: '面部与头皮肌肉', short: '肌肉', dotColor: '#bd6b60' },
  { id: 'skull', label: '颅骨与牙齿', short: '颅骨', dotColor: '#ddd2b9' },
  { id: 'eye', label: '眼球与视路', short: '眼球', dotColor: '#7eb7c4' },
  { id: 'vessel', label: '动静脉血管', short: '血管', dotColor: '#d95748' },
  { id: 'nerve', label: '三叉与颅神经', short: '神经', dotColor: '#e2bd64' },
  { id: 'membrane', label: '硬脑膜组织', short: '脑膜', dotColor: '#95bcb5' },
  { id: 'brain', label: '大脑与脑干', short: '大脑', dotColor: '#c9a098' },
];

let cachedPromise: Promise<LoadedAnatomyAtlas> | null = null;

async function decompressGzip(buffer: ArrayBuffer): Promise<ArrayBuffer> {
  if (typeof DecompressionStream !== 'undefined') {
    const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).arrayBuffer();
  }
  throw new Error('当前浏览器不支持 DecompressionStream 解压 3D 模型');
}

export function loadHeadAnatomyAtlas(): Promise<LoadedAnatomyAtlas> {
  if (cachedPromise) return cachedPromise;

  cachedPromise = (async () => {
    const [manifestRes, packRes] = await Promise.all([
      fetch('/models/head-anatomy.json'),
      fetch('/models/head-anatomy.pack'),
    ]);

    if (!manifestRes.ok || !packRes.ok) {
      throw new Error('加载 3D 解剖资产失败');
    }

    const manifest = (await manifestRes.json()) as AnatomyManifest;
    const compressed = await packRes.arrayBuffer();
    const rawBuffer = await decompressGzip(compressed);

    const groups: LoadedAnatomyGroup[] = manifest.groups.map((meta) => {
      const qPos = new Uint16Array(rawBuffer, meta.posOffset, meta.posLength / 2);
      const positions = new Float32Array(qPos.length);
      const [minX, minY, minZ] = meta.min;
      const [spanX, spanY, spanZ] = meta.span;
      const inv65535 = 1 / 65535;

      for (let i = 0; i < qPos.length; i += 3) {
        positions[i] = minX + qPos[i] * inv65535 * spanX;
        positions[i + 1] = minY + qPos[i + 1] * inv65535 * spanY;
        positions[i + 2] = minZ + qPos[i + 2] * inv65535 * spanZ;
      }

      const indices =
        meta.indexBytes === 2
          ? new Uint16Array(rawBuffer, meta.idxOffset, meta.idxLength / 2)
          : new Uint32Array(rawBuffer, meta.idxOffset, meta.idxLength / 4);

      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geometry.setIndex(new THREE.BufferAttribute(indices, 1));
      geometry.computeVertexNormals();
      geometry.computeBoundingSphere();

      return { ...meta, geometry };
    });

    return { manifest, groups };
  })().catch((err) => {
    cachedPromise = null;
    throw err;
  });

  return cachedPromise;
}
