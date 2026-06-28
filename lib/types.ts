import { Category } from './tokens';

export interface Task {
  id: string;
  title: string;
  category: Category;
  estimatedMinutes: number;
  status: 'active' | 'completed' | 'archived';
  position: number;
  steps: Step[];
  hasAiSteps: boolean;
  createdAt: number;
}

export interface Step {
  id: string;
  title: string;
  estimatedMinutes: number;
  status: 'pending' | 'completed';
}

export interface PlantData {
  name: string;
  lastActivity: number | null;
}

export type SunlightMap = Record<Category, number>;

export interface AppState {
  onboarded: boolean;
  tasks: Task[];
  sunlight: SunlightMap;
  plants: Record<Category, PlantData>;
}
