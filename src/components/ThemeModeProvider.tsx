'use client';

/**
 * [INPUT]: 依赖 src/lib/storage.ts、src/lib/seed-data.ts、src/lib/clinical-engine.ts 与 src/types/migraine.ts
 * [OUTPUT]: 导出 ThemeModeProvider 与 useMigraineStore Hook，统一管理全部发作记录、每日打卡、预防方案、量表、自定义标签与 525nm 绿光护眼视觉切换
 * [POS]: 前端全局状态单一事实源（SSOT），自动完成本地持久化与 DOM data-visual-mode 同步
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { createSeedStoreData } from '@/lib/seed-data';
import { createEmptyStoreData, loadLocalStore, saveLocalStore } from '@/lib/storage';
import type {
  DailyCheckin,
  Hit6Assessment,
  MedEfficacy,
  MidasAssessment,
  MigraineEpisode,
  MigraineStoreData,
  PreventiveRegimenEvent,
  UserSettings,
  VisualMode,
} from '@/types/migraine';

interface MigraineContextValue {
  store: MigraineStoreData;
  hydrated: boolean;
  visualMode: VisualMode;
  toggleVisualMode: () => void;
  upsertEpisode: (episode: MigraineEpisode) => void;
  deleteEpisode: (id: string) => void;
  updateMedEfficacy: (episodeId: string, intakeId: string, efficacy2h: MedEfficacy) => void;
  upsertCheckin: (checkin: DailyCheckin) => void;
  addRegimenEvent: (event: PreventiveRegimenEvent) => void;
  deleteRegimenEvent: (id: string) => void;
  addMidas: (assessment: MidasAssessment) => void;
  addHit6: (assessment: Hit6Assessment) => void;
  updateSettings: (patch: Partial<UserSettings>) => void;
  addCustomTag: (
    kind: 'customTriggers' | 'customProtectors' | 'customSymptoms' | 'customReliefs',
    tag: string
  ) => void;
  replaceEntireStore: (next: MigraineStoreData) => void;
  resetToSeedData: () => void;
  clearAllData: () => void;
}

const MigraineContext = createContext<MigraineContextValue | null>(null);

export function ThemeModeProvider({ children }: { children: React.ReactNode }) {
  const [store, setStore] = useState<MigraineStoreData>(() => createEmptyStoreData());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const loaded = loadLocalStore();
    setStore(loaded);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveLocalStore(store);
    document.documentElement.setAttribute('data-visual-mode', store.settings.visualMode);
  }, [store, hydrated]);

  const toggleVisualMode = useCallback(() => {
    setStore((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        visualMode: prev.settings.visualMode === 'stone' ? 'green525' : 'stone',
      },
    }));
  }, []);

  const upsertEpisode = useCallback((episode: MigraineEpisode) => {
    setStore((prev) => {
      const exists = prev.episodes.some((e) => e.id === episode.id);
      const nextEpisodes = exists
        ? prev.episodes.map((e) => (e.id === episode.id ? episode : e))
        : [episode, ...prev.episodes];
      nextEpisodes.sort((a, b) => b.startTime.localeCompare(a.startTime));
      return { ...prev, episodes: nextEpisodes };
    });
  }, []);

  const deleteEpisode = useCallback((id: string) => {
    setStore((prev) => ({
      ...prev,
      episodes: prev.episodes.filter((e) => e.id !== id),
    }));
  }, []);

  const updateMedEfficacy = useCallback(
    (episodeId: string, intakeId: string, efficacy2h: MedEfficacy) => {
      setStore((prev) => ({
        ...prev,
        episodes: prev.episodes.map((ep) =>
          ep.id !== episodeId
            ? ep
            : {
                ...ep,
                updatedAt: new Date().toISOString(),
                medications: ep.medications.map((m) =>
                  m.id === intakeId ? { ...m, efficacy2h } : m
                ),
              }
        ),
      }));
    },
    []
  );

  const upsertCheckin = useCallback((checkin: DailyCheckin) => {
    setStore((prev) => {
      const exists = prev.checkins.some((c) => c.date === checkin.date);
      const nextCheckins = exists
        ? prev.checkins.map((c) => (c.date === checkin.date ? checkin : c))
        : [checkin, ...prev.checkins];
      nextCheckins.sort((a, b) => b.date.localeCompare(a.date));
      return { ...prev, checkins: nextCheckins };
    });
  }, []);

  const addRegimenEvent = useCallback((event: PreventiveRegimenEvent) => {
    setStore((prev) => ({
      ...prev,
      regimens: [event, ...prev.regimens].sort((a, b) => b.date.localeCompare(a.date)),
    }));
  }, []);

  const deleteRegimenEvent = useCallback((id: string) => {
    setStore((prev) => ({
      ...prev,
      regimens: prev.regimens.filter((r) => r.id !== id),
    }));
  }, []);

  const addMidas = useCallback((assessment: MidasAssessment) => {
    setStore((prev) => ({
      ...prev,
      midasHistory: [assessment, ...prev.midasHistory],
    }));
  }, []);

  const addHit6 = useCallback((assessment: Hit6Assessment) => {
    setStore((prev) => ({
      ...prev,
      hit6History: [assessment, ...prev.hit6History],
    }));
  }, []);

  const updateSettings = useCallback((patch: Partial<UserSettings>) => {
    setStore((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
      },
    }));
  }, []);

  const addCustomTag = useCallback(
    (
      kind: 'customTriggers' | 'customProtectors' | 'customSymptoms' | 'customReliefs',
      tag: string
    ) => {
      const clean = tag.trim();
      if (!clean) return;
      setStore((prev) => {
        const list = prev.settings[kind];
        if (list.includes(clean)) return prev;
        return {
          ...prev,
          settings: {
            ...prev.settings,
            [kind]: [...list, clean],
          },
        };
      });
    },
    []
  );

  const replaceEntireStore = useCallback((next: MigraineStoreData) => {
    setStore(next);
  }, []);

  const resetToSeedData = useCallback(() => {
    setStore(createSeedStoreData());
  }, []);

  const clearAllData = useCallback(() => {
    setStore(createEmptyStoreData());
  }, []);

  return (
    <MigraineContext.Provider
      value={{
        store,
        hydrated,
        visualMode: store.settings.visualMode,
        toggleVisualMode,
        upsertEpisode,
        deleteEpisode,
        updateMedEfficacy,
        upsertCheckin,
        addRegimenEvent,
        deleteRegimenEvent,
        addMidas,
        addHit6,
        updateSettings,
        addCustomTag,
        replaceEntireStore,
        resetToSeedData,
        clearAllData,
      }}
    >
      {children}
    </MigraineContext.Provider>
  );
}

export function useMigraineStore(): MigraineContextValue {
  const ctx = useContext(MigraineContext);
  if (!ctx) throw new Error('useMigraineStore must be used inside ThemeModeProvider');
  return ctx;
}
