import { useLocalStorage } from '../hooks/useLocalStorage';
import TaskItem from './TaskItem';

export default function TaskPanel() {
    const [plan, setPlan] = useLocalStorage('daily-plan', {
        title: 'Rencana Hari Ini',
        tasks: [],
    });

    const total = plan.tasks.reduce((s, t) => s + t.points, 0);
    const earned = plan.tasks.filter((t) => t.done).reduce((s, t) => s + t.points, 0);

    const setTitle = (title) => setPlan({ ...plan, title });

    const addTask = () =>
        setPlan({
            ...plan,
            tasks: [
                ...plan.tasks,
                { id: crypto.randomUUID(), text: 'Aktivitas baru', points: 1, done: false },
            ],
        });

    const updateTask = (id, patch) =>
        setPlan({
            ...plan,
            tasks: plan.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
        });

    const removeTask = (id) =>
        setPlan({ ...plan, tasks: plan.tasks.filter((t) => t.id !== id) });

    return (
        <div className="panel tasks">
            <input
                className="title-input"
                value={plan.title}
                onChange={(e) => setTitle(e.target.value)}
                aria-label="Judul rencana"
            />

            <ul className="task-list">
                {plan.tasks.map((task) => (
                    <TaskItem
                        key={task.id}
                        task={task}
                        onChange={(patch) => updateTask(task.id, patch)}
                        onRemove={() => removeTask(task.id)}
                    />
                ))}
            </ul>

            <button className="add-btn" onClick={addTask} aria-label="Tambah tugas">
                +
            </button>

            <p className="summary">
                Poin: {earned} / {total}
            </p>
        </div>
    );
}