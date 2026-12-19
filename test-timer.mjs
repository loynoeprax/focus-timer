import assert from 'node:assert/strict';
import {
  HISTORY_LIMIT,
  PRESETS,
  appendSessionHistory,
  createTimerState,
  formatTime,
  getProgress,
  mapKeyToAction,
  normalizeHistory,
  pauseTimer,
  resetTimer,
  selectPreset,
  startTimer,
  tickTimer,
  toggleTimer,
} from './timer-engine.mjs';

// 1. Presets (25/5/15m) and mm:ss time formatting
{
  assert.equal(PRESETS.focus.durationMs, 25 * 60 * 1000);
  assert.equal(PRESETS.short_break.durationMs, 5 * 60 * 1000);
  assert.equal(PRESETS.long_break.durationMs, 15 * 60 * 1000);
  assert.equal(formatTime(PRESETS.focus.durationMs), '25:00');
  assert.equal(formatTime(PRESETS.short_break.durationMs), '05:00');
  assert.equal(formatTime(PRESETS.long_break.durationMs), '15:00');
  assert.equal(formatTime(61_000), '01:01');
  assert.equal(formatTime(1), '00:01');
  assert.equal(formatTime(0), '00:00');
  assert.equal(formatTime(-500), '00:00');
}

// 2. Start, pause, resume, reset, and preset switching transitions
{
  let state = createTimerState('focus');
  assert.equal(state.status, 'idle');
  assert.equal(state.remainingMs, 1_500_000);

  state = startTimer(state, 1_000);
  assert.equal(state.status, 'running');
  assert.equal(state.lastTickMs, 1_000);

  state = pauseTimer(state, 11_000);
  assert.equal(state.status, 'paused');
  assert.equal(state.remainingMs, 1_490_000);
  assert.equal(state.lastTickMs, null);

  state = toggleTimer(state, 20_000);
  assert.equal(state.status, 'running');
  assert.equal(state.remainingMs, 1_490_000);

  state = resetTimer(state);
  assert.equal(state.status, 'idle');
  assert.equal(state.remainingMs, 1_500_000);

  state = selectPreset(state, 'short_break');
  assert.equal(state.presetId, 'short_break');
  assert.equal(state.status, 'idle');
  assert.equal(state.durationMs, 300_000);
  assert.equal(state.remainingMs, 300_000);
}

// 3. Monotonic tick countdown and single completion emission
{
  let state = createTimerState('short_break');
  state = startTimer(state, 10_000);

  const mid = tickTimer(state, 160_000);
  assert.equal(mid.completed, false);
  assert.equal(mid.entry, null);
  assert.equal(mid.state.remainingMs, 150_000);
  assert.equal(getProgress(mid.state), 0.5);

  // Backwards clock jump must never increase remainingMs
  const backwards = tickTimer(mid.state, 150_000);
  assert.equal(backwards.state.remainingMs, 150_000);

  // Reaching 00:00 completes once and appends 1 history record
  const done = tickTimer(mid.state, 310_000);
  assert.equal(done.completed, true);
  assert.equal(done.state.status, 'completed');
  assert.equal(done.state.remainingMs, 0);
  assert.equal(done.state.history.length, 1);
  assert.equal(done.entry.presetId, 'short_break');
  assert.equal(done.entry.outcome, 'completed');

  // Subsequent ticks on completed state are idempotent
  const afterDone = tickTimer(done.state, 320_000);
  assert.equal(afterDone.completed, false);
  assert.equal(afterDone.state.history.length, 1);

  // Starting from completed begins a fresh full-duration run
  const restarted = startTimer(done.state, 330_000);
  assert.equal(restarted.status, 'running');
  assert.equal(restarted.remainingMs, 300_000);
}

// 4. Local session history ring buffer (max 12, newest first, FIFO eviction)
{
  assert.equal(HISTORY_LIMIT, 12);
  let state = createTimerState('short_break');
  let clock = 1_700_000_000_000;

  for (let i = 1; i <= 15; i += 1) {
    state = startTimer(state, clock);
    clock += PRESETS.short_break.durationMs;
    const res = tickTimer(state, clock);
    assert.equal(res.completed, true);
    state = res.state;
  }

  assert.equal(state.history.length, 12);
  assert.equal(state.history[0].completedAt, new Date(clock).toISOString());

  // Direct ring buffer append verifies strict FIFO eviction of oldest record
  const synthetic = Array.from({ length: 12 }, (_, idx) => ({
    id: `old-${idx + 1}`,
    presetId: 'focus',
    label: 'Focus',
    durationMs: PRESETS.focus.durationMs,
    completedAt: new Date(1_700_000_000_000 + idx * 1000).toISOString(),
    outcome: 'completed',
  }));
  const updated = appendSessionHistory(synthetic, {
    id: 'newest-13',
    presetId: 'long_break',
    label: 'Long Break',
    durationMs: PRESETS.long_break.durationMs,
    completedAt: new Date(1_700_000_999_000).toISOString(),
    outcome: 'completed',
  });
  assert.equal(updated.length, 12);
  assert.equal(updated[0].id, 'newest-13');
  assert.equal(updated[11].id, 'old-11');
  assert.equal(normalizeHistory([...updated, { invalid: true }]).length, 12);
}

// 5. Keyboard shortcut mapping (Space/R/1/2/3) and editable target guard
{
  assert.deepEqual(mapKeyToAction({ key: ' ', code: 'Space' }), { type: 'toggle' });
  assert.deepEqual(mapKeyToAction({ key: 'r', code: 'KeyR' }), { type: 'reset' });
  assert.deepEqual(mapKeyToAction({ key: 'R', code: 'KeyR' }), { type: 'reset' });
  assert.deepEqual(mapKeyToAction({ key: '1', code: 'Digit1' }), { type: 'preset', presetId: 'focus' });
  assert.deepEqual(mapKeyToAction({ key: '2', code: 'Digit2' }), { type: 'preset', presetId: 'short_break' });
  assert.deepEqual(mapKeyToAction({ key: '3', code: 'Digit3' }), { type: 'preset', presetId: 'long_break' });
  assert.equal(mapKeyToAction({ key: ' ', isEditableTarget: true }), null);
  assert.equal(mapKeyToAction({ key: 'r', metaKey: true }), null);
  assert.equal(mapKeyToAction({ key: '1', ctrlKey: true }), null);
  assert.equal(mapKeyToAction({ key: 'x' }), null);
}

console.log('All 5 Focus Timer engine test sections passed.');
