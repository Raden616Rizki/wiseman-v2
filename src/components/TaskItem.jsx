import { useState } from 'react';

// 1 jam = 1 poin, 30 menit = 0.5. Kelipatan 0.5, tidak boleh minus.
const normalize = (n) => Math.max(0, Math.round(Number(n) * 2) / 2) || 0;

export default function TaskItem({ task, onChange, onRemove }) {
    const [editing, setEditing] = useState(false);
    const [text, setText] = useState(task.text);
    const [points, setPoints] = useState(task.points);

    const save = () => {
        onChange({ text: text.trim() || 'Tanpa judul', points: normalize(points) });
        setEditing(false);
    };

    const onKey = (e) => {
        if (e.key === 'Enter') save();
        if (e.key === 'Escape') {
            setText(task.text);
            setPoints(task.points);
            setEditing(false);
        }
    };

    return (
        <li
            className={`task ${task.done ? 'done' : ''}`}
            onDoubleClick={() => setEditing(true)}
        >
            {editing ? (
                <>
                    <input
                        autoFocus
                        className="task-text-input"
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        onKeyDown={onKey}
                    />
                    <input
                        className="task-points-input"
                        type="number"
                        min="0"
                        step="0.5"
                        value={points}
                        onChange={(e) => setPoints(e.target.value)}
                        onKeyDown={onKey}
                        onBlur={save}
                    />
                </>
            ) : (
                <>
                    <span className="task-text">{task.text}</span>
                    <button
                        className="point-circle"
                        title="Klik dua kali untuk selesai"
                        onDoubleClick={(e) => {
                            e.stopPropagation();
                            onChange({ done: !task.done });
                        }}
                    >
                        {task.points}
                    </button>
                    <button className="remove" onClick={onRemove} aria-label="Hapus">
                        x
                    </button>
                </>
            )}
        </li>
    );
}