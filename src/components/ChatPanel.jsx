import { useEffect, useRef, useState } from 'react';
import { loadEngine, askAI } from '../lib/ai';
import { buildSystemPrompt, applyActions, describeAction } from '../lib/planActions';
import { parseCommand } from '../lib/commands';

export default function ChatPanel({ plan, setPlan }) {
    const [status, setStatus] = useState('idle'); // idle | loading | ready | error
    const [progress, setProgress] = useState('');
    const [mode, setMode] = useState('');
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [busy, setBusy] = useState(false);
    const bottomRef = useRef(null);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const load = async () => {
        setStatus('loading');
        setProgress('');
        try {
            const engine = await loadEngine(setProgress);
            setMode(engine.type);
            setStatus('ready');
        } catch (e) {
            setProgress(String(e.message ?? e));
            setStatus('error');
        }
    };

    const send = async (e) => {
        e.preventDefault();
        const text = input.trim();
        if (!text || busy) return;
        setInput('');

        const userMsg = { role: 'user', content: text };

        // 1) Perintah tugas: diproses kode, tanpa AI
        const local = parseCommand(text, plan.tasks);
        if (local) {
            setMessages((ms) => [
                ...ms,
                userMsg,
                { role: 'assistant', content: local.reply, actions: local.actions, applied: false },
            ]);
            return;
        }

        // 2) Obrolan bebas: butuh AI
        if (status !== 'ready') {
            setMessages((ms) => [
                ...ms,
                userMsg,
                {
                    role: 'assistant',
                    content:
                        'Untuk ngobrol bebas, aktifkan AI dulu lewat tombol di atas. Perintah seperti "tambah belajar React 2 jam" tetap bisa dipakai tanpa AI.',
                },
            ]);
            return;
        }

        setBusy(true);
        const history = [...messages, userMsg];
        setMessages([...history, { role: 'assistant', content: '' }]);

        try {
            const apiMessages = [
                { role: 'system', content: buildSystemPrompt(plan) },
                ...history.slice(-8).map((m) => ({ role: m.role, content: m.content })),
            ];
            const reply = await askAI(apiMessages, (partial) =>
                setMessages([...history, { role: 'assistant', content: partial }])
            );
            setMessages([...history, { role: 'assistant', content: reply }]);
        } catch (err) {
            setMessages([...history, { role: 'assistant', content: `Maaf, terjadi error: ${err.message}` }]);
        } finally {
            setBusy(false);
        }
    };

    const apply = (index) => {
        setPlan(applyActions(plan, messages[index].actions));
        setMessages((ms) => ms.map((m, i) => (i === index ? { ...m, applied: true } : m)));
    };

    return (
        <div className="panel chat">
            {status !== 'ready' && (
                <div className="chat-banner">
                    <span>
                        {status === 'loading'
                            ? 'Memuat AI…'
                            : 'Obrolan bebas butuh AI (opsional). Perintah tugas tetap jalan tanpa AI.'}
                    </span>
                    <button className="chat-btn small" onClick={load} disabled={status === 'loading'}>
                        {status === 'loading' ? 'Memuat…' : status === 'error' ? 'Coba lagi' : 'Aktifkan AI'}
                    </button>
                </div>
            )}
            {progress && status !== 'ready' && <p className="chat-progress">{progress}</p>}
            {status === 'ready' && (
                <p className="chat-hint">Mode AI: {mode === 'gpu' ? 'GPU' : 'CPU (lebih lambat)'}</p>
            )}

            <div className="chat-log">
                {messages.length === 0 && (
                    <p className="chat-hint">
                        Coba: "tambah setup project JS 2 jam", "tambah olahraga 30 menit, belajar React 1,5 jam",
                        "hapus tugas 2", "ubah tugas 1 jadi 1.5 poin", "selesai tugas 3".
                    </p>
                )}

                {messages.map((m, i) => (
                    <div key={i} className={`bubble ${m.role}`}>
                        <div>{m.content || (busy && i === messages.length - 1 ? '…' : '')}</div>

                        {m.actions?.length > 0 && (
                            <div className="actions-box">
                                <ul>
                                    {m.actions.map((a, j) => (
                                        <li key={j}>{describeAction(a)}</li>
                                    ))}
                                </ul>
                                <button className="chat-btn small" disabled={m.applied} onClick={() => apply(i)}>
                                    {m.applied ? 'Sudah diterapkan' : 'Terapkan'}
                                </button>
                            </div>
                        )}
                    </div>
                ))}
                <div ref={bottomRef} />
            </div>

            <form className="chat-form" onSubmit={send}>
                <input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Tulis pesan atau perintah…"
                    disabled={busy}
                />
                <button className="chat-btn" type="submit" disabled={busy || !input.trim()}>
                    Kirim
                </button>
            </form>
        </div>
    );
}