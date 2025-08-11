
export enum Priority {
  HIGH = 'High',
  MEDIUM = 'Medium',
  LOW = 'Low',
  NONE = 'None',
}

export interface Category {
  id: string;
  name: string;
}

export interface Todo {
  id: string;
  text: string;
  priority: Priority;
  reminder: string | null;
  completed: boolean;
  createdAt: number;
  category: string; // Category ID
  order: number;
  notificationsSent?: {
    oneDay?: boolean;
    oneHour?: boolean;
  };
}

export type SortOption = 'manual' | 'priority-desc' | 'priority-asc' | 'due-date' | 'creation-date';
