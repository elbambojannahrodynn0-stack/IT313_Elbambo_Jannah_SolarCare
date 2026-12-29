
import React, {
  createContext,
  useContext,
  useState,
  ReactNode,
} from 'react';

export type MaintenanceTask = {
  id: string;
  activity: string;
  area: string;
  description: string;
  deadline: string;
  status: 'pending' | 'in_progress' | 'submitted' | 'completed';
  created_at?: string;
};

type MyTasksContextType = {
  selectedTask: MaintenanceTask | null;
  setSelectedTask: (task: MaintenanceTask | null) => void;
  completedItems: Record<number, boolean>;
  setCompletedItems: React.Dispatch<
    React.SetStateAction<Record<number, boolean>>
  >;
};

const MyTasksContext = createContext<MyTasksContextType | undefined>(
  undefined
);

export function MyTasksProvider({ children }: { children: ReactNode }) {
  const [selectedTask, setSelectedTask] =
    useState<MaintenanceTask | null>(null);

  const [completedItems, setCompletedItems] =
    useState<Record<number, boolean>>({});

  return (
    <MyTasksContext.Provider
      value={{
        selectedTask,
        setSelectedTask,
        completedItems,
        setCompletedItems,
      }}
    >
      {children}
    </MyTasksContext.Provider>
  );
}

export function useMyTasks() {
  const context = useContext(MyTasksContext);

  if (!context) {
    throw new Error(
      'useMyTasks must be used inside MyTasksProvider.'
    );
  }

  return context;
}
