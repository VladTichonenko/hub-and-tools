import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from 'react';
import { useNotifications } from './notifications';

const initialTasks = [
  { id: 'portal', label: 'Open Partner Portal', done: true },
  { id: 'balance', label: 'Review balance activity', done: true },
  { id: 'status', label: 'Check portal status', done: true },
  { id: 'review', label: 'Review the checklist', done: false },
  { id: 'service', label: 'Explore a partner page', done: false },
];

export type Operation = 'Top Up' | 'Send';

const initialBalance = 124050;
const balanceHistoryLimit = 24;

type Workspace = {
  balance: number;
  balanceHistory: readonly number[];
  tasks: typeof initialTasks;
  metricsReady: boolean;
  toggleTask: (id: string) => void;
  updateBalance: (cents: number) => void;
};

const WorkspaceContext = createContext<Workspace | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [balanceHistory, setBalanceHistory] = useState([initialBalance]);
  const balance = balanceHistory[balanceHistory.length - 1];
  const [tasks, setTasks] = useState(initialTasks);
  const [metricsReady, setMetricsReady] = useState(false);
  const { notify } = useNotifications();
  const previous = useRef({ balance, tasks });

  useEffect(() => {
    const timer = setTimeout(() => setMetricsReady(true), 350);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const before = previous.current;
    previous.current = { balance, tasks };

    if (balance !== before.balance) {
      notify({
        title: balance > before.balance ? 'Баланс пополнен' : 'Средства отправлены',
        body: 'Баланс обновлён в Balance Tracker.',
      });
    }
    if (tasks !== before.tasks) {
      for (const [index, task] of tasks.entries()) {
        if (task.done && !before.tasks[index].done) {
          notify({ title: 'Задача выполнена', body: task.label }, true);
        }
      }
    }
  }, [balance, notify, tasks]);

  function toggleTask(id: string) {
    setTasks((current) => current.map((task) => (
      task.id === id ? { ...task, done: !task.done } : task
    )));
  }

  function updateBalance(cents: number) {
    setBalanceHistory((history) => {
      const current = history[history.length - 1];
      const next = current + cents;
      if (!Number.isSafeInteger(cents) || !Number.isSafeInteger(next) || next < 0 || next === current) {
        return history;
      }

      return [...history.slice(1 - balanceHistoryLimit), next];
    });
  }

  return (
    <WorkspaceContext.Provider value={{ balance, balanceHistory, tasks, metricsReady, toggleTask, updateBalance }}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const workspace = useContext(WorkspaceContext);
  if (!workspace) throw new Error('WorkspaceProvider is missing');
  return workspace;
}

export const formatBalance = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});
