'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useStore } from '@/lib/store';
import { C, fn, CATEGORIES, PLANT_EMOJIS, PLANT_NAMES, getPlantState, THRESHOLDS, Category } from '@/lib/tokens';
import { Step } from '@/lib/types';

/* ─── tiny helpers ─────────────────────────────────────────────── */
const uuid = () => Math.random().toString(36).slice(2, 10);
const s = (styles: React.CSSProperties) => styles;

/* ─── MAIN APP ──────────────────────────────────────────────────── */
export default function BloomDoApp() {
  const store = useStore();
  const [tab, setTab] = useState<'agora' | 'jardim' | 'dopamina' | 'eu'>('agora');

  // Sheets & overlays
  const [showAdd, setShowAdd] = useState(false);
  const [showUnfold, setShowUnfold] = useState<string | null>(null); // taskId
  const [unfoldLoading, setUnfoldLoading] = useState(false);
  const [unfoldSteps, setUnfoldSteps] = useState<Step[]>([]);
  const [showTimer, setShowTimer] = useState(false);
  const [timerTaskId, setTimerTaskId] = useState<string | null>(null);
  const [timerDurMin, setTimerDurMin] = useState(25);
  const [showCelebration, setShowCelebration] = useState(false);
  const [celebSunlight, setCelebSunlight] = useState(0);
  const [snack, setSnack] = useState<{ msg: string; undo?: () => void } | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Timer state
  const [timerStart, setTimerStart] = useState<number | null>(null);
  const [timerPaused, setTimerPaused] = useState(false);
  const [timerPausedAt, setTimerPausedAt] = useState<number | null>(null);
  const [timerAccPause, setTimerAccPause] = useState(0);
  const [timerElapsed, setTimerElapsed] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const snackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* ── snackbar ──────────────────────────────────────────────────── */
  const showSnack = useCallback((msg: string, undo?: () => void) => {
    setSnack({ msg, undo });
    if (snackTimer.current) clearTimeout(snackTimer.current);
    snackTimer.current = setTimeout(() => setSnack(null), 6000);
  }, []);

  /* ── timer tick ────────────────────────────────────────────────── */
  useEffect(() => {
    if (!timerStart || timerPaused) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }
    timerRef.current = setInterval(() => {
      const elapsed = Date.now() - timerStart - timerAccPause;
      setTimerElapsed(elapsed);
      if (elapsed >= timerDurMin * 60 * 1000) {
        clearInterval(timerRef.current!);
        handleTimerDone();
      }
    }, 500);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [timerStart, timerPaused, timerAccPause, timerDurMin]);

  /* ── actions ───────────────────────────────────────────────────── */
  const completeTask = (id: string) => {
    const reward = store.completeTask(id);
    setCelebSunlight(reward);
    setShowCelebration(true);
    setTimeout(() => setShowCelebration(false), 3000);
  };

  const archiveTask = (id: string) => {
    store.archiveTask(id);
    showSnack('Tarefa arquivada', () => store.restoreTask(id));
  };

  const startUnfold = async (taskId: string) => {
    const task = store.tasks.find(t => t.id === taskId);
    if (!task) return;
    setShowUnfold(taskId);
    setUnfoldLoading(true);
    setUnfoldSteps([]);
    try {
      const res = await fetch('/api/unfold', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: task.title, category: task.category }),
      });
      const data = await res.json();
      setUnfoldSteps((data.steps as Array<{title:string;estimatedMinutes:number}>)
        .map((s, i) => ({ id: `s${i}`, title: s.title, estimatedMinutes: s.estimatedMinutes, status: 'pending' as const })));
    } catch {
      setUnfoldSteps([
        { id: 's0', title: 'Abrir o arquivo necessário', estimatedMinutes: 2, status: 'pending' },
        { id: 's1', title: 'Escrever os pontos principais', estimatedMinutes: 5, status: 'pending' },
        { id: 's2', title: 'Revisar e finalizar', estimatedMinutes: 5, status: 'pending' },
      ]);
    }
    setUnfoldLoading(false);
  };

  const applySteps = () => {
    if (!showUnfold) return;
    store.setTaskSteps(showUnfold, unfoldSteps);
    setExpandedId(showUnfold);
    setShowUnfold(null);
    showSnack('Passos adicionados! 🌱');
  };

  const startFocus = (taskId: string, minutes: number) => {
    setTimerTaskId(taskId);
    setTimerDurMin(minutes);
    setTimerStart(Date.now());
    setTimerElapsed(0);
    setTimerAccPause(0);
    setTimerPaused(false);
    setTimerPausedAt(null);
    setShowTimer(true);
  };

  const togglePause = () => {
    if (!timerPaused) {
      setTimerPaused(true);
      setTimerPausedAt(Date.now());
    } else {
      const dur = Date.now() - (timerPausedAt ?? Date.now());
      setTimerAccPause(p => p + dur);
      setTimerPaused(false);
      setTimerPausedAt(null);
    }
  };

  const handleTimerDone = () => {
    const task = store.tasks.find(t => t.id === timerTaskId);
    const cat = task?.category ?? 'trabalho';
    const reward = 20 + (Date.now() % 11);
    store.completeTask(timerTaskId ?? '');
    setCelebSunlight(reward);
    setShowTimer(false);
    setTimerStart(null);
    setShowCelebration(true);
    setTimeout(() => setShowCelebration(false), 3000);
  };

  const stopTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setShowTimer(false);
    setTimerStart(null);
  };

  /* ── derived ───────────────────────────────────────────────────── */
  const activeTasks = store.tasks.filter(t => t.status === 'active')
    .sort((a, b) => a.position - b.position);
  const nowTasks = activeTasks.slice(0, 3);
  const queueCount = Math.max(0, activeTasks.length - 3);
  const totalSun = Object.values(store.sunlight).reduce((a, b) => a + b, 0);
  const timerProgress = timerDurMin > 0
    ? Math.min(1, timerElapsed / (timerDurMin * 60 * 1000)) : 0;
  const remaining = Math.max(0, timerDurMin * 60 * 1000 - timerElapsed);
  const mm = String(Math.floor(remaining / 60000)).padStart(2, '0');
  const ss = String(Math.floor((remaining % 60000) / 1000)).padStart(2, '0');

  /* ─── RENDER ──────────────────────────────────────────────────── */
  return (
    <div style={s({ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start', padding: '24px 16px 40px' })}>
      {/* Title */}
      <div style={s({ textAlign: 'center', marginBottom: 20 })}>
        <h1 style={s({ fontFamily: fn.display, fontSize: 30, color: C.rose, letterSpacing: -0.5, fontWeight: 900 })}>🌿 BloomDo</h1>
        <p style={s({ fontSize: 13, color: C.muted, marginTop: 2 })}>Produtividade para mentes com TDAH · IA real ✨</p>
      </div>

      {/* Phone Frame */}
      <div style={s({
        width: 390, maxWidth: '100%', background: C.cream, borderRadius: 44,
        boxShadow: `0 32px 80px rgba(61,53,48,0.22), 0 0 0 8px #2a2318, 0 0 0 10px #3d3530`,
        overflow: 'hidden', position: 'relative', display: 'flex', flexDirection: 'column', minHeight: 800,
      })}>
        {/* Notch */}
        <div style={s({ position: 'absolute', top: 0, left: '50%', transform: 'translateX(-50%)', width: 120, height: 34, background: '#1a1a1a', borderRadius: '0 0 20px 20px', zIndex: 100 })} />
        {/* Status bar */}
        <div style={s({ height: 44, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', padding: '0 24px 8px', fontSize: 12, color: C.ink, fontWeight: 600, flexShrink: 0, background: C.cream })}>
          <span>9:41</span><span>⚡ 100%</span>
        </div>

        {/* Content */}
        <div style={s({ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', position: 'relative' })}>

          {/* ONBOARDING */}
          {!store.onboarded && <Onboarding />}

          {/* APP */}
          {store.onboarded && !showTimer && !showCelebration && (
            <>
              {tab === 'agora' && (
                <AgoraScreen
                  nowTasks={nowTasks} queueCount={queueCount} totalSun={totalSun}
                  expandedId={expandedId} setExpandedId={setExpandedId}
                  onComplete={completeTask} onArchive={archiveTask}
                  onUnfold={startUnfold} onFocus={startFocus}
                  onCompleteStep={(tid: string, sid: string) => { const r = store.completeStep(tid, sid); if (r > 0) showSnack(`+${r} ☀️ Sunlight`); }}
                  onAdd={() => setShowAdd(true)}
                />
              )}
              {tab === 'jardim' && <JardimScreen sunlight={store.sunlight} plants={store.plants} totalSun={totalSun} />}
              {tab === 'dopamina' && <DopaminaScreen onStart={(min) => startFocus('dopamine', min)} />}
              {tab === 'eu' && <EuScreen totalSun={totalSun} completedCount={store.tasks.filter(t => t.status === 'completed').length} onReset={() => { store.reset(); showSnack('Jardim reiniciado 🌱'); }} />}
              <BottomNav tab={tab} setTab={setTab} />
            </>
          )}

          {/* TIMER */}
          {store.onboarded && showTimer && !showCelebration && (
            <TimerScreen
              task={store.tasks.find(t => t.id === timerTaskId)}
              progress={timerProgress} timeStr={`${mm}:${ss}`}
              paused={timerPaused} onTogglePause={togglePause} onStop={stopTimer}
            />
          )}

          {/* CELEBRATION */}
          {store.onboarded && showCelebration && (
            <CelebrationScreen earned={celebSunlight} />
          )}

          {/* OVERLAYS */}
          {showAdd && <AddSheet onClose={() => setShowAdd(false)} />}
          {showUnfold && (
            <UnfoldSheet
              loading={unfoldLoading} steps={unfoldSteps}
              onApply={applySteps} onClose={() => setShowUnfold(null)}
            />
          )}
          {snack && (
            <div style={s({ position: 'absolute', bottom: 90, left: 16, right: 16, background: C.ink, borderRadius: 12, padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', zIndex: 200, boxShadow: '0 4px 20px rgba(61,53,48,0.3)' })} className="anim-fadeinup">
              <span style={s({ color: C.cream, fontSize: 13, flex: 1 })}>{snack.msg}</span>
              {snack.undo && <button onClick={() => { snack.undo!(); setSnack(null); }} style={s({ background: 'none', border: 'none', color: C.rose, fontSize: 13, fontWeight: 700, cursor: 'pointer', paddingLeft: 12 })}>Desfazer</button>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ─── ONBOARDING ──────────────────────────────────────────────── */
function Onboarding() {
  const store = useStore();
  const [slide, setSlide] = useState(0);
  const [input, setInput] = useState('');

  const slides = [
    { emoji: '🌿', title: 'Olá. Este é um lugar só seu.', sub: 'Um jardim para a sua mente.', cta: 'Começar' },
    { emoji: '🌱', title: 'Pequenos passos. Jardins enormes.', sub: 'Cada micro-tarefa faz seu jardim florescer.', cta: 'Próximo' },
    { emoji: '🌙', title: 'Aqui, nada morre.', sub: 'Se você parar, seu jardim apenas descansa. Sem cobranças.', cta: 'Isso me alivia' },
  ];

  const advance = () => {
    if (slide < slides.length) setSlide(s => s + 1);
  };

  return (
    <div style={s({ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '32px 28px', gap: 20 })} className="anim-fadeinup">
      {/* Progress dots */}
      {slide < 4 && (
        <div style={s({ display: 'flex', gap: 6, marginBottom: 8 })}>
          {[0,1,2,3].map(i => (
            <div key={i} style={s({ height: 6, borderRadius: 3, background: i === slide ? C.rose : i < slide ? C.sage : C.fog, width: i === slide ? 16 : 6, transition: 'all 0.3s' })} />
          ))}
        </div>
      )}

      {slide < 3 ? (
        <>
          <div style={s({ fontSize: 80, textAlign: 'center' })}>{slides[slide]?.emoji}</div>
          <h2 style={s({ fontFamily: fn.display, fontSize: 24, fontWeight: 700, color: C.ink, textAlign: 'center', lineHeight: 1.3 })}>{slides[slide]?.title}</h2>
          <p style={s({ fontSize: 15, color: C.muted, textAlign: 'center', lineHeight: 1.6, maxWidth: 260 })}>{slides[slide]?.sub}</p>
          <button onClick={advance} style={s({ width: '100%', height: 52, borderRadius: 999, border: 'none', background: C.rose, color: C.white, fontFamily: fn.body, fontSize: 15, fontWeight: 700, cursor: 'pointer', marginTop: 8, boxShadow: `0 4px 16px rgba(232,165,152,0.4)` })}>{slides[slide]?.cta}</button>
        </>
      ) : (
        <>
          <h2 style={s({ fontFamily: fn.display, fontSize: 24, fontWeight: 700, color: C.ink, textAlign: 'center', lineHeight: 1.3 })}>Vamos começar com uma coisa só.</h2>
          <p style={s({ fontSize: 15, color: C.muted, textAlign: 'center', lineHeight: 1.6 })}>O que está ocupando sua cabeça agora mesmo?</p>
          <input
            value={input} onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && input.trim() && store.completeOnboarding(input)}
            placeholder="ex: responder aquele e-mail..."
            style={s({ width: '100%', border: 'none', borderBottom: `2px solid ${C.rose}`, background: 'transparent', fontFamily: fn.body, fontSize: 15, color: C.ink, padding: '10px 0', textAlign: 'center', outline: 'none' })}
          />
          <button
            onClick={() => input.trim() && store.completeOnboarding(input)}
            disabled={!input.trim()}
            style={s({ width: '100%', height: 52, borderRadius: 999, border: 'none', background: input.trim() ? C.rose : C.fog, color: C.white, fontFamily: fn.body, fontSize: 15, fontWeight: 700, cursor: input.trim() ? 'pointer' : 'default', marginTop: 8 })}>
            Plantar minha primeira semente 🌱
          </button>
        </>
      )}
    </div>
  );
}

/* ─── AGORA ───────────────────────────────────────────────────── */
function AgoraScreen({ nowTasks, queueCount, totalSun, expandedId, setExpandedId, onComplete, onArchive, onUnfold, onFocus, onCompleteStep, onAdd }: any) {
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';

  return (
    <div style={s({ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' })}>
      <div style={s({ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px 12px' })}>
        <span style={s({ fontFamily: fn.display, fontSize: 22, fontWeight: 700, color: C.ink })}>{greeting} 🌤</span>
        <div style={s({ background: C.sand, borderRadius: 999, padding: '6px 12px', fontSize: 13, fontWeight: 700, boxShadow: '0 1px 4px rgba(61,53,48,0.08)' })}>☀️ {totalSun}</div>
      </div>
      <div style={s({ height: 1, background: C.fog, margin: '0 20px' })} />

      <div style={s({ flex: 1, overflowY: 'auto', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 12, paddingBottom: 80 })}>
        {nowTasks.length === 0 ? (
          <div style={s({ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, paddingTop: 60 })} className="anim-fadeinup">
            <div style={s({ fontSize: 64 })}>🌱</div>
            <h3 style={s({ fontFamily: fn.display, fontSize: 20, fontWeight: 700, color: C.ink, textAlign: 'center' })}>Seu jardim aguarda{'\n'}a próxima semente.</h3>
            <p style={s({ fontSize: 14, color: C.muted, textAlign: 'center' })}>O que está ocupando sua cabeça?</p>
            <button onClick={onAdd} style={s({ padding: '12px 28px', borderRadius: 999, border: 'none', background: C.rose, color: C.white, fontFamily: fn.body, fontSize: 14, fontWeight: 700, cursor: 'pointer' })}>+ Plantar algo novo</button>
          </div>
        ) : (
          <>
            {nowTasks.map((task: any, i: number) => (
              <TaskCard key={task.id} task={task} isActive={i === 0}
                expanded={expandedId === task.id}
                onToggleExpand={() => setExpandedId(expandedId === task.id ? null : task.id)}
                onComplete={() => onComplete(task.id)}
                onArchive={() => onArchive(task.id)}
                onUnfold={() => onUnfold(task.id)}
                onFocus={() => onFocus(task.id, task.estimatedMinutes)}
                onCompleteStep={(sid: string) => onCompleteStep(task.id, sid)}
              />
            ))}
            {queueCount > 0 && <p style={s({ textAlign: 'center', fontSize: 12, color: C.ghost })}>e mais {queueCount} {queueCount === 1 ? 'tarefa' : 'tarefas'} depois ↓</p>}
          </>
        )}
      </div>

      {nowTasks.length > 0 && (
        <button onClick={onAdd} style={s({ position: 'absolute', bottom: 72, left: 20, right: 20, height: 46, borderRadius: 999, border: `1.5px solid ${C.fog}`, background: C.sand, fontFamily: fn.body, fontSize: 14, color: C.muted, cursor: 'pointer' })}>+ Adicionar tarefa</button>
      )}
    </div>
  );
}

/* ─── TASK CARD ───────────────────────────────────────────────── */
function TaskCard({ task, isActive, expanded, onToggleExpand, onComplete, onArchive, onUnfold, onFocus, onCompleteStep }: any) {
  const cat = CATEGORIES[task.category as Category];
  return (
    <div className="task-card" style={s({
      background: isActive ? C.sand : C.cream,
      borderRadius: 20, borderLeft: isActive ? `4px solid ${C.rose}` : undefined,
      padding: 16, display: 'flex', flexDirection: 'column', gap: 8,
      boxShadow: isActive ? '0 2px 12px rgba(61,53,48,0.1)' : '0 1px 4px rgba(61,53,48,0.06)',
      opacity: isActive ? 1 : 0.85,
    })}>
      <button onClick={onToggleExpand} style={s({ background: 'none', border: 'none', textAlign: 'left', cursor: 'pointer', padding: 0 })}>
        <div style={s({ fontSize: isActive ? 16 : 14, fontWeight: 500, color: C.ink, lineHeight: 1.4 })}>{task.title}</div>
        <div style={s({ display: 'flex', gap: 8, marginTop: 4, flexWrap: 'wrap' })}>
          <span style={s({ fontSize: 11, color: C.muted })}>{cat?.emoji} {cat?.label}</span>
          {task.steps.length > 0 && <span style={s({ fontSize: 11, color: C.moss })}>🌱 {task.steps.length} passos</span>}
          <span style={s({ fontSize: 11, color: C.ghost, fontFamily: fn.mono })}>~{task.estimatedMinutes} min</span>
        </div>
      </button>

      {isActive && (
        <div style={s({ display: 'flex', gap: 8 })}>
          <button onClick={onUnfold} style={s({ flex: 1, height: 38, borderRadius: 999, border: `1.5px solid ${C.fog}`, background: 'transparent', fontFamily: fn.body, fontSize: 12, color: C.muted, cursor: 'pointer', fontWeight: 500 })}>
            {task.hasAiSteps ? '🔁 Re-desdobrar' : '🔎 Desdobrar'}
          </button>
          <button onClick={onFocus} style={s({ flex: 1, height: 38, borderRadius: 999, border: 'none', background: C.rose, fontFamily: fn.body, fontSize: 12, color: C.white, cursor: 'pointer', fontWeight: 700 })}>▶ Focar</button>
        </div>
      )}

      {expanded && task.steps.length > 0 && (
        <div style={s({ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 })}>
          {task.steps.map((step: Step) => (
            <div key={step.id} onClick={() => step.status === 'pending' && onCompleteStep(step.id)}
              style={s({ display: 'flex', alignItems: 'center', gap: 10, cursor: step.status === 'pending' ? 'pointer' : 'default', padding: '6px 8px', borderRadius: 10, background: step.status === 'completed' ? 'rgba(168,197,160,0.15)' : 'transparent' })}>
              <div style={s({ width: 22, height: 22, borderRadius: 6, border: `2px solid ${step.status === 'completed' ? C.sage : C.fog}`, background: step.status === 'completed' ? C.sage : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 })}>
                {step.status === 'completed' && <span style={s({ color: C.white, fontSize: 13, fontWeight: 700 })}>✓</span>}
              </div>
              <span style={s({ fontSize: 13, color: step.status === 'completed' ? C.ghost : C.ink, textDecoration: step.status === 'completed' ? 'line-through' : 'none', flex: 1 })}>{step.title}</span>
              <span style={s({ fontSize: 10, color: C.ghost, fontFamily: fn.mono, flexShrink: 0 })}>{step.estimatedMinutes}m</span>
            </div>
          ))}
        </div>
      )}

      {!isActive && (
        <div style={s({ display: 'flex', justifyContent: 'flex-end' })}>
          <button onClick={onArchive} style={s({ background: 'none', border: 'none', fontSize: 11, color: C.ghost, cursor: 'pointer', padding: '2px 6px' })}>Arquivar</button>
        </div>
      )}
    </div>
  );
}

/* ─── ADD SHEET ───────────────────────────────────────────────── */
function AddSheet({ onClose }: { onClose: () => void }) {
  const store = useStore();
  const [title, setTitle] = useState('');
  const [cat, setCat] = useState<Category>('pessoal');
  const [min, setMin] = useState(15);

  const add = () => {
    if (!title.trim()) return;
    const ok = store.addTask(title.trim(), cat, min);
    if (!ok) { alert('Jardim cheio! Arquive algo primeiro 🌿'); return; }
    onClose();
  };

  return (
    <div style={s({ position: 'absolute', inset: 0, zIndex: 150 })}>
      <div onClick={onClose} style={s({ position: 'absolute', inset: 0, background: 'rgba(61,53,48,0.4)' })} />
      <div className="anim-slideup" style={s({ position: 'absolute', bottom: 0, left: 0, right: 0, background: C.cream, borderRadius: '24px 24px 0 0', padding: '0 20px 40px' })}>
        <div style={s({ width: 40, height: 4, borderRadius: 2, background: C.fog, margin: '12px auto 20px' })} />
        <h3 style={s({ fontFamily: fn.display, fontSize: 20, fontWeight: 700, color: C.ink, marginBottom: 16 })}>O que está na sua cabeça?</h3>
        <input value={title} onChange={e => setTitle(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()}
          placeholder="ex: terminar apresentação..."
          style={s({ width: '100%', border: 'none', borderBottom: `2px solid ${C.rose}`, background: 'transparent', fontFamily: fn.body, fontSize: 15, color: C.ink, padding: '8px 0', outline: 'none', marginBottom: 20 })}
          autoFocus />
        <p style={s({ fontSize: 12, color: C.muted, marginBottom: 8, fontWeight: 600 })}>Tempo estimado</p>
        <div style={s({ display: 'flex', gap: 8, marginBottom: 20 })}>
          {[5, 15, 30, 60].map(m => (
            <button key={m} onClick={() => setMin(m)} style={s({ flex: 1, height: 38, borderRadius: 999, border: `1.5px solid ${min === m ? C.rose : C.fog}`, background: min === m ? C.rose : 'transparent', color: min === m ? C.white : C.muted, fontFamily: fn.body, fontSize: 12, fontWeight: 500, cursor: 'pointer' })}>{m}min</button>
          ))}
        </div>
        <p style={s({ fontSize: 12, color: C.muted, marginBottom: 8, fontWeight: 600 })}>Categoria</p>
        <div style={s({ display: 'flex', gap: 8, marginBottom: 24, flexWrap: 'wrap' })}>
          {(Object.entries(CATEGORIES) as [Category, {label: string; emoji: string}][]).map(([k, v]) => (
            <button key={k} onClick={() => setCat(k)} style={s({ padding: '8px 14px', borderRadius: 999, border: `1.5px solid ${cat === k ? C.lavender : C.fog}`, background: cat === k ? `${C.lavender}30` : 'transparent', fontFamily: fn.body, fontSize: 12, color: cat === k ? C.ink : C.muted, cursor: 'pointer', fontWeight: cat === k ? 700 : 400 })}>{v.emoji} {v.label}</button>
          ))}
        </div>
        <button onClick={add} disabled={!title.trim()} style={s({ width: '100%', height: 50, borderRadius: 999, border: 'none', background: title.trim() ? C.rose : C.fog, color: C.white, fontFamily: fn.body, fontSize: 15, fontWeight: 700, cursor: title.trim() ? 'pointer' : 'default' })}>Plantar esta semente 🌱</button>
      </div>
    </div>
  );
}

/* ─── UNFOLD SHEET ────────────────────────────────────────────── */
function UnfoldSheet({ loading, steps, onApply, onClose }: any) {
  return (
    <div style={s({ position: 'absolute', inset: 0, zIndex: 150 })}>
      <div onClick={onClose} style={s({ position: 'absolute', inset: 0, background: 'rgba(61,53,48,0.4)' })} />
      <div className="anim-slideup" style={s({ position: 'absolute', bottom: 0, left: 0, right: 0, background: C.cream, borderRadius: '24px 24px 0 0', padding: '0 20px 40px', maxHeight: '80%', display: 'flex', flexDirection: 'column' })}>
        <div style={s({ width: 40, height: 4, borderRadius: 2, background: C.fog, margin: '12px auto 16px', flexShrink: 0 })} />
        {loading ? (
          <div style={s({ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: '32px 0' })}>
            <div style={s({ fontSize: 72, animation: 'breathe 2s ease-in-out infinite' })}>🌸</div>
            <p style={s({ fontSize: 15, color: C.muted, textAlign: 'center' })}>Pensando em micro-passos com IA...</p>
          </div>
        ) : (
          <>
            <h3 style={s({ fontFamily: fn.display, fontSize: 20, fontWeight: 700, color: C.ink, marginBottom: 16, flexShrink: 0 })}>Aqui está por onde começar 🌱</h3>
            <div style={s({ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 })}>
              {steps.map((step: Step) => (
                <div key={step.id} style={s({ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '10px 12px', background: C.sand, borderRadius: 12 })}>
                  <span style={s({ color: C.rose, fontSize: 14, marginTop: 1, flexShrink: 0 })}>✦</span>
                  <div style={s({ flex: 1 })}>
                    <p style={s({ fontSize: 14, color: C.ink, lineHeight: 1.4 })}>{step.title}</p>
                    <p style={s({ fontSize: 11, color: C.ghost, fontFamily: fn.mono, marginTop: 2 })}>~{step.estimatedMinutes} min</p>
                  </div>
                </div>
              ))}
            </div>
            <button onClick={onApply} style={s({ width: '100%', height: 50, borderRadius: 999, border: 'none', background: C.rose, color: C.white, fontFamily: fn.body, fontSize: 15, fontWeight: 700, cursor: 'pointer' })}>Começar com o 1º passo →</button>
          </>
        )}
      </div>
    </div>
  );
}

/* ─── TIMER ───────────────────────────────────────────────────── */
function TimerScreen({ task, progress, timeStr, paused, onTogglePause, onStop }: any) {
  const petals = Array.from({ length: 6 }, (_, i) => i / 6 <= progress);
  return (
    <div style={s({ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', padding: '12px 20px 28px', background: C.cream })} className="anim-fadeinup">
      <div style={s({ alignSelf: 'flex-end' })}>
        <button onClick={onStop} style={s({ background: 'none', border: 'none', fontSize: 20, color: C.ghost, cursor: 'pointer', padding: 8 })}>✕</button>
      </div>
      {task && <p style={s({ fontSize: 12, color: C.muted, textAlign: 'center', maxWidth: 220 })}>{task.title}</p>}
      <div style={s({ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20, flex: 1, justifyContent: 'center' })}>
        {/* Flower */}
        <div style={s({ position: 'relative', width: 200, height: 200 })}>
          {[0,60,120,180,240,300].map((angle, i) => (
            <div key={i} style={s({
              position: 'absolute', width: 40, height: 80, borderRadius: 20,
              left: '50%', top: '50%',
              background: i % 2 === 0 ? C.rose : C.peach,
              transformOrigin: 'bottom center',
              transform: `translateX(-50%) translateY(-100%) rotate(${angle}deg) scaleY(${petals[i] ? 1 : 0})`,
              transition: 'transform 1.2s cubic-bezier(0.34,1.56,0.64,1)',
              opacity: petals[i] ? 1 : 0,
            })} />
          ))}
          <div style={s({
            position: 'absolute', width: 40, height: 40, borderRadius: 20,
            background: C.peach, left: '50%', top: '50%',
            transform: 'translate(-50%, -50%)', zIndex: 10,
            animation: paused ? 'breathe 2s ease-in-out infinite' : undefined,
          })} />
        </div>
        <p style={s({ fontFamily: fn.mono, fontSize: 22, color: C.muted, letterSpacing: 3 })}>{timeStr}</p>
        <div style={s({ width: 180, height: 3, borderRadius: 2, background: C.fog, overflow: 'hidden' })}>
          <div style={s({ height: '100%', background: C.rose, width: `${Math.round(progress * 100)}%`, borderRadius: 2, transition: 'width 0.5s linear' })} />
        </div>
        <p style={s({ fontSize: 11, color: C.ghost })}>Próxima atividade: Dopamina 🌸</p>
      </div>
      <button onClick={onTogglePause} style={s({ width: '100%', height: 48, borderRadius: 999, border: `1.5px solid ${C.fog}`, background: 'transparent', fontFamily: fn.body, fontSize: 14, color: C.muted, cursor: 'pointer' })}>
        {paused ? '▶ Continuar' : '⏸ Pausar'}
      </button>
    </div>
  );
}

/* ─── CELEBRATION ─────────────────────────────────────────────── */
function CelebrationScreen({ earned }: { earned: number }) {
  return (
    <div style={s({ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: C.cream, gap: 16 })}>
      <div style={s({ fontSize: 88 })} className="anim-celebrate">🌸</div>
      <h2 style={s({ fontFamily: fn.display, fontSize: 32, fontWeight: 700, color: C.ink })}>Você floresceu! ✨</h2>
      <div style={s({ background: C.sand, borderRadius: 999, padding: '10px 24px', fontSize: 18, fontWeight: 700 })}>☀️ +{earned} Sunlight</div>
    </div>
  );
}

/* ─── JARDIM ──────────────────────────────────────────────────── */
function JardimScreen({ sunlight, plants, totalSun }: any) {
  const cats: Category[] = ['trabalho', 'pessoal', 'saude', 'criativo'];
  return (
    <div style={s({ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' })}>
      <div style={s({ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px 12px' })}>
        <div>
          <div style={s({ fontFamily: fn.display, fontSize: 22, fontWeight: 700, color: C.ink })}>Seu jardim</div>
          <div style={s({ fontSize: 12, color: C.muted, marginTop: 2 })}>🌸 {new Date().toLocaleString('pt-BR', { month: 'long' })}</div>
        </div>
        <div style={s({ background: C.sand, borderRadius: 999, padding: '6px 12px', fontSize: 13, fontWeight: 700 })}>☀️ {totalSun}</div>
      </div>
      <div style={s({ height: 1, background: C.fog, margin: '0 20px' })} />
      <div style={s({ flex: 1, overflowY: 'auto', padding: 16, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 })}>
        {cats.map(cat => {
          const total = sunlight[cat] ?? 0;
          const state = getPlantState(total);
          const plant = plants[cat];
          const nextT = state === 'bloomed' ? 200 : ({ seed: 20, sprout: 50, budding: 100, blooming: 200 } as any)[state];
          const baseT = ({ seed: 0, sprout: 20, budding: 50, blooming: 100, bloomed: 200 } as any)[state];
          const pct = state === 'bloomed' ? 100 : Math.min(100, Math.round(((total - baseT) / (nextT - baseT)) * 100));
          return (
            <div key={cat} style={s({ background: C.sand, borderRadius: 20, padding: 16, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, minHeight: 140, position: 'relative', overflow: 'hidden', boxShadow: '0 2px 8px rgba(61,53,48,0.08)' })}>
              {state === 'bloomed' && <div style={s({ position: 'absolute', width: 80, height: 80, borderRadius: 40, background: C.peach, opacity: 0.2, animation: 'pulse 3s ease-in-out infinite', top: '15%' })} />}
              <div style={s({ fontSize: 44 })}>{PLANT_EMOJIS[state]}</div>
              <div style={s({ fontFamily: fn.display, fontSize: 13, fontWeight: 700, color: C.ink })}>{plant?.name ?? PLANT_NAMES[cat]}</div>
              <div style={s({ fontSize: 11, color: C.muted })}>{{ seed: 'Semente', sprout: 'Broto', budding: 'Brotando', blooming: 'Florindo', bloomed: 'Florescida' }[state]}</div>
              <div style={s({ width: '80%', height: 3, borderRadius: 2, background: C.fog, overflow: 'hidden' })}>
                <div style={s({ height: '100%', borderRadius: 2, background: C.sage, width: `${pct}%` })} />
              </div>
              <div style={s({ fontSize: 10, color: C.ghost, fontFamily: fn.mono })}>☀️ {total}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ─── DOPAMINA ────────────────────────────────────────────────── */
const ACTIVITIES = [
  { emoji: '🤸', title: '10 polichinelos', dur: 2, cat: 'Movimento' },
  { emoji: '💧', title: 'Beber água gelada', dur: 1, cat: 'Sensorial' },
  { emoji: '🌬️', title: 'Box Breathing', dur: 4, cat: 'Respiração' },
  { emoji: '🎵', title: 'Música favorita', dur: 3, cat: 'Sensorial' },
  { emoji: '✏️', title: 'Rabiscar livremente', dur: 3, cat: 'Criativo' },
  { emoji: '🙆', title: 'Alongar ombros', dur: 3, cat: 'Movimento' },
  { emoji: '💌', title: 'Mensagem de carinho', dur: 2, cat: 'Social' },
  { emoji: '🌊', title: 'Respiração 4-7-8', dur: 2, cat: 'Respiração' },
];

function DopaminaScreen({ onStart }: { onStart: (min: number) => void }) {
  return (
    <div style={s({ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' })}>
      <div style={s({ padding: '16px 20px 12px' })}>
        <div style={s({ fontFamily: fn.display, fontSize: 22, fontWeight: 700, color: C.ink })}>Recarga rápida 🌸</div>
        <div style={s({ fontSize: 13, color: C.muted, marginTop: 2 })}>Escolha o que seu corpo precisa</div>
      </div>
      <div style={s({ height: 1, background: C.fog, margin: '0 20px' })} />
      <div style={s({ flex: 1, overflowY: 'auto', padding: '12px 20px 80px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 })}>
        {ACTIVITIES.map((a, i) => (
          <button key={i} onClick={() => onStart(a.dur)} style={s({ background: C.sand, borderRadius: 16, padding: 14, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6, cursor: 'pointer', border: 'none', textAlign: 'left', boxShadow: '0 1px 4px rgba(61,53,48,0.06)', transition: 'transform 0.15s', minHeight: 110 })}>
            <div style={s({ fontSize: 28 })}>{a.emoji}</div>
            <div style={s({ fontSize: 12, fontWeight: 500, color: C.ink, fontFamily: fn.body, lineHeight: 1.3 })}>{a.title}</div>
            <div style={s({ fontSize: 10, color: C.ghost, fontFamily: fn.mono })}>{a.dur} min</div>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ─── EU ──────────────────────────────────────────────────────── */
function EuScreen({ totalSun, completedCount, onReset }: { totalSun: number; completedCount: number; onReset: () => void }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <div style={s({ flex: 1, overflowY: 'auto', padding: '0 0 80px' })}>
      <div style={s({ padding: '16px 20px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' })}>
        <div style={s({ fontFamily: fn.display, fontSize: 22, fontWeight: 700, color: C.ink })}>Eu</div>
        <div style={s({ background: C.sand, borderRadius: 999, padding: '4px 10px', fontSize: 11, color: C.muted })}>🔒 Local</div>
      </div>
      <div style={s({ height: 1, background: C.fog, margin: '0 20px 16px' })} />
      <div style={s({ padding: '0 20px', display: 'flex', flexDirection: 'column', gap: 8 })}>
        <StatCard label="☀️ Sunlight total" value={String(totalSun)} />
        <StatCard label="✅ Tarefas concluídas" value={String(completedCount)} />
        <div style={s({ height: 1, background: C.fog, margin: '8px 0' })} />
        <p style={s({ fontSize: 11, color: C.ghost, fontFamily: fn.mono, marginBottom: 4 })}>PRIVACIDADE</p>
        {!confirm ? (
          <button onClick={() => setConfirm(true)} style={s({ padding: '12px 16px', borderRadius: 12, border: 'none', background: C.sand, fontFamily: fn.body, fontSize: 14, color: C.error, cursor: 'pointer', textAlign: 'left', display: 'flex', alignItems: 'center', gap: 8 })}>
            🗑 Apagar meu jardim
          </button>
        ) : (
          <div style={s({ background: C.sand, borderRadius: 12, padding: 14, display: 'flex', flexDirection: 'column', gap: 8 })}>
            <p style={s({ fontSize: 13, color: C.muted })}>Isso apagará todas as tarefas e progresso. Confirma?</p>
            <div style={s({ display: 'flex', gap: 8 })}>
              <button onClick={() => { onReset(); setConfirm(false); }} style={s({ flex: 1, height: 38, borderRadius: 999, border: 'none', background: C.error, color: C.white, fontFamily: fn.body, fontSize: 13, fontWeight: 700, cursor: 'pointer' })}>Sim, apagar</button>
              <button onClick={() => setConfirm(false)} style={s({ flex: 1, height: 38, borderRadius: 999, border: `1.5px solid ${C.fog}`, background: 'transparent', fontFamily: fn.body, fontSize: 13, color: C.muted, cursor: 'pointer' })}>Cancelar</button>
            </div>
          </div>
        )}
        <div style={s({ marginTop: 24, padding: 14, background: C.sand, borderRadius: 12 })}>
          <p style={s({ fontSize: 12, color: C.muted, lineHeight: 1.6 })}>BloomDo é um projeto de demonstração construído com Next.js + Anthropic Claude. O "Desdobrar" usa IA real para gerar micro-passos personalizados. 🌿</p>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div style={s({ background: C.sand, borderRadius: 12, padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' })}>
      <span style={s({ fontSize: 14, color: C.muted })}>{label}</span>
      <span style={s({ fontFamily: fn.mono, fontSize: 18, fontWeight: 700, color: C.ink })}>{value}</span>
    </div>
  );
}

/* ─── BOTTOM NAV ──────────────────────────────────────────────── */
function BottomNav({ tab, setTab }: { tab: string; setTab: (t: any) => void }) {
  const items = [
    { key: 'agora', emoji: '🌿', label: 'Agora' },
    { key: 'jardim', emoji: '☀️', label: 'Jardim' },
    { key: 'dopamina', emoji: '🌸', label: 'Dopamina' },
    { key: 'eu', emoji: '👤', label: 'Eu' },
  ];
  return (
    <div style={s({ position: 'absolute', bottom: 0, left: 0, right: 0, height: 68, background: C.cream, borderTop: `1px solid ${C.fog}`, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-around', paddingTop: 8 })}>
      {items.map(({ key, emoji, label }) => (
        <button key={key} onClick={() => setTab(key)} style={s({ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, padding: '6px 12px', borderRadius: 14, border: 'none', background: tab === key ? `${C.rose}18` : 'transparent', cursor: 'pointer', minWidth: 60 })}>
          <span style={s({ fontSize: 20 })}>{emoji}</span>
          <span style={s({ fontSize: 9, color: tab === key ? C.rose : C.muted, fontFamily: fn.body, fontWeight: 500 })}>{label}</span>
        </button>
      ))}
    </div>
  );
}
