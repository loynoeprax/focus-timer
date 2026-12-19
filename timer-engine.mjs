// Pure, DOM-free Pomodoro timer engine for Focus Timer.
// Zero references to window, document, localStorage, or browser timers.

export const HISTORY_LIMIT = 12;

export const PRESETS = Object.freeze({
  focus: Object.freeze({
    id: 'focus',
    label: 'Focus',
    shortLabel: '25m',
    minutes: 25,
    durationMs: 25 * 60 * 1000,
    shortcutKey: '1',
  }),
  short_break: Object.freeze({
    id: 'short_break',
    label: 'Short Break',
    shortLabel: '5m',
    minutes: 5,
    durationMs: 5 * 60 * 1000,
    shortcutKey: '2',
  }),
  long_break: Object.freeze({
    id: 'long_break',
    label: 'Long Break',
    shortLabel: '15m',
    minutes: 15,
    durationMs: 15 * 60 * 1000,
    shortcutKey: '3',
  }),
});

export const PRESET_ORDER = Object.freeze(['focus', 'short_break', 'long_break']);

export function getPreset(presetId) {
  return PRESETS[presetId] || PRESETS.focus;
}

/**
 * Formats milliseconds as MM:SS using ceil semantics for positive partial seconds
 * so a 25:00 timer shows 25:00 at start, ticks down through 00:01, and hits 00:00 on completion.
 */
export function formatTime(ms) {
  const safeMs = Number.isFinite(ms) ? Math.max(0, ms) : 0;
  const totalSeconds = Math.ceil(safeMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Validates and clamps a persisted history array to the ring buffer cap.
 */
export function normalizeHistory(raw, maxEntries = HISTORY_LIMIT) {
  if (!Array.isArray(raw)) return [];
  const cap = Math.max(1, Number(maxEntries) || HISTORY_LIMIT);
  const valid = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const preset = PRESETS[item.presetId];
    if (!preset) continue;
    const durationMs = Number(item.durationMs);
    if (!Number.isFinite(durationMs) || durationMs <= 0) continue;
    if (typeof item.completedAt !== 'string' || !item.completedAt) continue;
    valid.push({
      id: typeof item.id === 'string' && item.id ? item.id : `sess-${valid.length + 1}`,
      presetId: preset.id,
      label: typeof item.label === 'string' && item.label ? item.label : preset.label,
      durationMs,
      completedAt: item.completedAt,
      outcome: 'completed',
    });
    if (valid.length >= cap) break;
  }
  return valid;
}

/**
 * Prepends a completed session entry and evicts oldest entries past maxEntries (default 12).
 */
export function appendSessionHistory(history, entry, maxEntries = HISTORY_LIMIT) {
  const cap = Math.max(1, Number(maxEntries) || HISTORY_LIMIT);
  const base = Array.isArray(history) ? history : [];
  return [entry, ...base].slice(0, cap);
}

export function createTimerState(presetId = 'focus', history = []) {
  const preset = getPreset(presetId);
  return {
    presetId: preset.id,
    status: 'idle',
    durationMs: preset.durationMs,
    remainingMs: preset.durationMs,
    lastTickMs: null,
    history: normalizeHistory(history, HISTORY_LIMIT),
  };
}

export function selectPreset(state, presetId) {
  const preset = getPreset(presetId);
  return {
    ...state,
    presetId: preset.id,
    status: 'idle',
    durationMs: preset.durationMs,
    remainingMs: preset.durationMs,
    lastTickMs: null,
  };
}

export function startTimer(state, nowMs = Date.now()) {
  if (state.status === 'running') {
    return state;
  }
  const needsFreshRun = state.status === 'completed' || state.remainingMs <= 0;
  return {
    ...state,
    status: 'running',
    remainingMs: needsFreshRun ? state.durationMs : state.remainingMs,
    lastTickMs: nowMs,
  };
}

export function resetTimer(state) {
  return {
    ...state,
    status: 'idle',
    remainingMs: state.durationMs,
    lastTickMs: null,
  };
}

function createHistoryEntry(preset, durationMs, nowMs, sequenceHint) {
  const iso = new Date(nowMs).toISOString();
  const suffix = String(sequenceHint).padStart(2, '0');
  return {
    id: `sess-${nowMs}-${suffix}`,
    presetId: preset.id,
    label: preset.label,
    durationMs,
    completedAt: iso,
    outcome: 'completed',
  };
}

/**
 * Advances a running timer by monotonic elapsed time.
 * Emits completion exactly once when remainingMs reaches 0 and appends to the max-12 ring buffer.
 */
export function tickTimer(state, nowMs = Date.now()) {
  if (state.status !== 'running') {
    return { state, completed: false, entry: null };
  }

  const prevTick = Number.isFinite(state.lastTickMs) ? state.lastTickMs : nowMs;
  const deltaMs = Math.max(0, nowMs - prevTick);
  const nextRemaining = Math.max(0, Math.min(state.durationMs, state.remainingMs - deltaMs));

  if (nextRemaining === 0) {
    const preset = getPreset(state.presetId);
    const entry = createHistoryEntry(preset, state.durationMs, nowMs, state.history.length + 1);
    const nextState = {
      ...state,
      status: 'completed',
      remainingMs: 0,
      lastTickMs: null,
      history: appendSessionHistory(state.history, entry, HISTORY_LIMIT),
    };
    return { state: nextState, completed: true, entry };
  }

  return {
    state: {
      ...state,
      remainingMs: nextRemaining,
      lastTickMs: nowMs,
    },
    completed: false,
    entry: null,
  };
}

export function pauseTimer(state, nowMs = null) {
  if (state.status !== 'running') {
    return state;
  }
  const settled = Number.isFinite(nowMs) ? tickTimer(state, nowMs).state : state;
  if (settled.status !== 'running') {
    return settled;
  }
  return {
    ...settled,
    status: 'paused',
    lastTickMs: null,
  };
}

export function toggleTimer(state, nowMs = Date.now()) {
  return state.status === 'running' ? pauseTimer(state, nowMs) : startTimer(state, nowMs);
}

export function getProgress(state) {
  if (!state || !Number.isFinite(state.durationMs) || state.durationMs <= 0) return 0;
  const elapsed = state.durationMs - Math.max(0, Math.min(state.durationMs, state.remainingMs));
  return Math.max(0, Math.min(1, elapsed / state.durationMs));
}

/**
 * Maps keyboard events to Focus Timer commands.
 * Shortcuts: Space (toggle), R (reset), 1 (Focus 25m), 2 (Short Break 5m), 3 (Long Break 15m).
 */
export function mapKeyToAction(input) {
  if (!input) return null;
  const event = typeof input === 'string' ? { key: input } : input;
  if (event.isEditableTarget || event.metaKey || event.ctrlKey || event.altKey) {
    return null;
  }

  const key = event.key || '';
  const code = event.code || '';

  if (key === ' ' || key === 'Spacebar' || code === 'Space') {
    return { type: 'toggle' };
  }
  if (key === 'r' || key === 'R' || code === 'KeyR') {
    return { type: 'reset' };
  }
  if (key === '1' || code === 'Digit1') {
    return { type: 'preset', presetId: 'focus' };
  }
  if (key === '2' || code === 'Digit2') {
    return { type: 'preset', presetId: 'short_break' };
  }
  if (key === '3' || code === 'Digit3') {
    return { type: 'preset', presetId: 'long_break' };
  }
  return null;
}
