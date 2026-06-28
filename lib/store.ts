'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Category, PLANT_NAMES, calcReward, MAX_TASKS } from './tokens';
import { Task, Step, SunlightMap, PlantData, AppState } from './types';

const uuid = () => Math.random().toString(36).slice(2, 10);

const DEFAULT_PLANTS: Record<Category, PlantData> = {
  trabalho: { name: PLANT_NAMES.trabalho, lastActivity: null },
  pessoal:  { name: PLANT_NAMES.pessoal,  lastActivity: null },
  saude:    { name: PLANT_NAMES.saude,    lastActivity: null },
  criativo: { name: PLANT_NAMES.criativo, lastActivity: null },
};

const DEFAULT_SUN: SunlightMap = { trabalho: 0, pessoal: 0, saude: 0, criativo: 0 };

interface Store extends AppState {
  // Actions
  completeOnboarding: (firstTask: string) => void;
  addTask: (title: string, category: Category, minutes: number) => boolean;
  completeTask: (id: string) => number;
  archiveTask: (id: string) => void;
  restoreTask: (id: string) => void;
  setTaskSteps: (id: string, steps: Step[]) => void;
  completeStep: (taskId: string, stepId: string) => number;
  renamePlant: (cat: Category, name: string) => void;
  reset: () => void;
}

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      onboarded: false,
      tasks: [],
      sunlight: { ...DEFAULT_SUN },
      plants: { ...DEFAULT_PLANTS },

      completeOnboarding: (firstTask) => {
        const task: Task = {
          id: uuid(), title: firstTask.trim(), category: 'pessoal',
          estimatedMinutes: 15, status: 'active', position: 1000,
          steps: [], hasAiSteps: false, createdAt: Date.now(),
        };
        set({
          onboarded: true,
          tasks: [task],
          sunlight: { ...DEFAULT_SUN, pessoal: 10 },
          plants: {
            ...DEFAULT_PLANTS,
            pessoal: { ...DEFAULT_PLANTS.pessoal, lastActivity: Date.now() },
          },
        });
      },

      addTask: (title, category, minutes) => {
        const { tasks } = get();
        if (tasks.filter(t => t.status === 'active').length >= MAX_TASKS) return false;
        const pos = (tasks.length + 1) * 1000;
        set({ tasks: [...tasks, {
          id: uuid(), title: title.trim(), category,
          estimatedMinutes: minutes, status: 'active', position: pos,
          steps: [], hasAiSteps: false, createdAt: Date.now(),
        }]});
        return true;
      },

      completeTask: (id) => {
        const { tasks, sunlight, plants } = get();
        const task = tasks.find(t => t.id === id);
        if (!task) return 0;
        const reward = calcReward(15);
        set({
          tasks: tasks.map(t => t.id === id ? { ...t, status: 'completed' } : t),
          sunlight: { ...sunlight, [task.category]: sunlight[task.category] + reward },
          plants: { ...plants, [task.category]: { ...plants[task.category], lastActivity: Date.now() } },
        });
        return reward;
      },

      archiveTask: (id) => {
        set({ tasks: get().tasks.map(t => t.id === id ? { ...t, status: 'archived' } : t) });
      },

      restoreTask: (id) => {
        set({ tasks: get().tasks.map(t => t.id === id ? { ...t, status: 'active' } : t) });
      },

      setTaskSteps: (id, steps) => {
        set({ tasks: get().tasks.map(t => t.id === id ? { ...t, steps, hasAiSteps: true } : t) });
      },

      completeStep: (taskId, stepId) => {
        const { tasks, sunlight, plants } = get();
        const task = tasks.find(t => t.id === taskId);
        if (!task) return 0;
        const reward = 3 + (Date.now() % 5);
        set({
          tasks: tasks.map(t => t.id === taskId ? {
            ...t, steps: t.steps.map(s => s.id === stepId ? { ...s, status: 'completed' } : s)
          } : t),
          sunlight: { ...sunlight, [task.category]: sunlight[task.category] + reward },
          plants: { ...plants, [task.category]: { ...plants[task.category], lastActivity: Date.now() } },
        });
        return reward;
      },

      renamePlant: (cat, name) => {
        const { plants } = get();
        set({ plants: { ...plants, [cat]: { ...plants[cat], name } } });
      },

      reset: () => set({ onboarded: false, tasks: [], sunlight: { ...DEFAULT_SUN }, plants: { ...DEFAULT_PLANTS } }),
    }),
    { name: 'bloomdo-state', version: 1 }
  )
);
