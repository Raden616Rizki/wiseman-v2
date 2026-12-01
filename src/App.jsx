import TaskPanel from './components/TaskPanel';
import ChatPanel from './components/ChatPanel';
import GamePanel from './components/GamePanel';
import StoryPanel from './components/StoryPanel';

export default function App() {
  return (
    <main className="app">
      <section className="col col-left">
        <TaskPanel />
        <ChatPanel />
      </section>
      <section className="col col-right">
        <GamePanel />
        <StoryPanel />
      </section>
    </main>
  );
}