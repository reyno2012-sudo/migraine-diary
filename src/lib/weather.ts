/**
 * [INPUT]: 浏览器 Geolocation API 与免密钥 Open-Meteo 气象服务；依赖 src/types/migraine.ts 的 WeatherSnapshot
 * [OUTPUT]: 导出自动抓取当前位置实时温度、湿度、气压及 24 小时气压变化幅（hPa Δ）的工具函数
 * [POS]: 发作期零摩擦环境感知模块，免去患者手动查天气填温度气压的认知负担
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import type { WeatherSnapshot } from '@/types/migraine';

const WEATHER_CODE_LABELS: Record<number, string> = {
  0: '晴朗',
  1: '大部晴朗',
  2: '局部多云',
  3: '阴天',
  45: '有雾',
  48: '冻雾',
  51: '毛毛雨',
  53: '小雨',
  55: '中雨',
  61: '小雨',
  63: '中雨',
  65: '大雨',
  71: '小雪',
  73: '中雪',
  75: '大雪',
  80: '阵雨',
  95: '雷阵雨',
};

function getCurrentCoords(): Promise<{ lat: number; lon: number }> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('当前浏览器不支持定位'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      (err) => reject(new Error(err.message || '定位权限未授予')),
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 600000 }
    );
  });
}

/**
 * 抓取实时气象 + 24 小时气压变化（默认定位当前城市；拒绝定位时回退北京坐标演示）
 */
export async function fetchWeatherSnapshot(useFallbackCoords = false): Promise<WeatherSnapshot> {
  let coords = { lat: 39.9042, lon: 116.4074 };
  let cityLabel = '北京（默认）';

  if (!useFallbackCoords) {
    try {
      coords = await getCurrentCoords();
      cityLabel = '当前位置';
    } catch {
      cityLabel = '默认参考位置';
    }
  }

  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat.toFixed(3)}&longitude=${coords.lon.toFixed(3)}` +
    `&current=temperature_2m,relative_humidity_2m,surface_pressure,weather_code` +
    `&hourly=surface_pressure&past_days=1&forecast_days=1&timezone=auto`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);

  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const cur = json.current ?? {};
    const hourlyPressures: number[] = json.hourly?.surface_pressure ?? [];
    const currentPressure = Math.round(Number(cur.surface_pressure ?? 1013));

    // 计算与约 24 小时前的气压差值
    let delta24h: number | undefined;
    if (hourlyPressures.length >= 25) {
      const prev24 = Number(hourlyPressures[hourlyPressures.length - 25]);
      if (!Number.isNaN(prev24)) {
        delta24h = Math.round((currentPressure - prev24) * 10) / 10;
      }
    }

    const code = Number(cur.weather_code ?? 0);
    return {
      temperatureC: Math.round(Number(cur.temperature_2m ?? 20) * 10) / 10,
      humidityPct: Math.round(Number(cur.relative_humidity_2m ?? 50)),
      pressureHpa: currentPressure,
      pressureDelta24h: delta24h,
      condition: WEATHER_CODE_LABELS[code] ?? '多云',
      city: cityLabel,
      capturedAt: new Date().toISOString(),
    };
  } finally {
    clearTimeout(timer);
  }
}
