import TaskPanel from './components/TaskPanel';
import ChatPanel from './components/ChatPanel';
import GamePanel from './components/GamePanel';
import StoryPanel from './components/StoryPanel';
import { useLocalStorage } from './hooks/useLocalStorage';

export default function App() {
  const [plan, setPlan] = useLocalStorage('daily-plan', {
    title: 'Rencana Hari Ini',
    tasks: [],
  });

  return (
    <main className="app">
      <section className="col col-left">
        <TaskPanel plan={plan} setPlan={setPlan} />
        <ChatPanel plan={plan} setPlan={setPlan} />
      </section>
      <section className="col col-right">
        <GamePanel />
        <StoryPanel />
      </section>
    </main>
  );
}