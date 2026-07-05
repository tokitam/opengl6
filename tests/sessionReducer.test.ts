import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { applyEvent, initialSession, tickTimer } from '../src/game/sessionReducer';
import type { SessionState } from '../src/game/types';

const playing = (over: Partial<SessionState> = {}): SessionState => ({
  phase: 'playing',
  remaining: 30,
  catchCount: 2,
  attempt: 1,
  ...over,
});

describe('initialSession', () => {
  it('タイトルから開始し、残り時間は duration', () => {
    expect(initialSession()).toEqual({
      phase: 'title',
      remaining: CONFIG.game.duration,
      catchCount: 0,
      attempt: 0,
    });
  });
});

describe('applyEvent: start / retry', () => {
  it('title + start → playing（初期化 + attempt 加算）', () => {
    const s = applyEvent(initialSession(), { type: 'start' });
    expect(s).toEqual({
      phase: 'playing',
      remaining: CONFIG.game.duration,
      catchCount: 0,
      attempt: 1,
    });
  });

  it('playing 中の start は無視', () => {
    const s = playing();
    expect(applyEvent(s, { type: 'start' })).toBe(s);
  });

  it('gameover + retry → playing（catchCount リセット、attempt 加算）', () => {
    const s = applyEvent(playing({ phase: 'gameover', attempt: 3 }), { type: 'retry' });
    expect(s.phase).toBe('playing');
    expect(s.remaining).toBe(CONFIG.game.duration);
    expect(s.catchCount).toBe(0);
    expect(s.attempt).toBe(4);
  });

  it('clear + retry → playing', () => {
    expect(applyEvent(playing({ phase: 'clear' }), { type: 'retry' }).phase).toBe('playing');
  });

  it('title / playing での retry は無視', () => {
    expect(applyEvent(initialSession(), { type: 'retry' }).phase).toBe('title');
    expect(applyEvent(playing(), { type: 'retry' }).phase).toBe('playing');
  });
});

describe('applyEvent: プレイ中のイベント', () => {
  it('girlCaught で catchCount が増える', () => {
    expect(applyEvent(playing({ catchCount: 2 }), { type: 'girlCaught' }).catchCount).toBe(3);
  });

  it('girlLanded → gameover（即ゲームオーバー）', () => {
    expect(applyEvent(playing(), { type: 'girlLanded' }).phase).toBe('gameover');
  });

  it('timeUp → clear', () => {
    expect(applyEvent(playing({ remaining: 0 }), { type: 'timeUp' }).phase).toBe('clear');
  });

  it('playing 以外では girlCaught / girlLanded / timeUp を無視', () => {
    const title = initialSession();
    expect(applyEvent(title, { type: 'girlCaught' })).toBe(title);
    expect(applyEvent(title, { type: 'girlLanded' })).toBe(title);
    const over = playing({ phase: 'gameover' });
    expect(applyEvent(over, { type: 'timeUp' })).toBe(over);
  });
});

describe('tickTimer', () => {
  it('playing 中のみ減少し、0 でクランプ', () => {
    expect(tickTimer(playing({ remaining: 30 }), 1.5).remaining).toBeCloseTo(28.5, 6);
    expect(tickTimer(playing({ remaining: 0.3 }), 1).remaining).toBe(0);
  });

  it('残り 0 のまま進めても 0（オーバータイム中は変化なし）', () => {
    const s = playing({ remaining: 0 });
    expect(tickTimer(s, 1)).toBe(s);
  });

  it('title では進まない', () => {
    const s = initialSession();
    expect(tickTimer(s, 5)).toBe(s);
  });
});
