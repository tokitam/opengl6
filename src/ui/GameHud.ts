import type { GamePhase, SessionSnapshot } from '../game/types';

const STYLE = /* css */ `
#gh-top {
  position: fixed; left: 50%; top: 18px; transform: translateX(-50%);
  text-align: center; pointer-events: none; user-select: none;
  color: #f2f4f8; text-shadow: 0 1px 3px rgba(0, 0, 0, .8);
  font-family: "Hiragino Sans", "Noto Sans JP", sans-serif;
}
#gh-timer {
  font: 700 34px/1.2 ui-monospace, monospace; letter-spacing: .04em;
}
#gh-timer.urgent { color: #ff5a5a; animation: gh-pulse .5s infinite; }
#gh-count { font-size: 16px; font-weight: 600; color: #ffd479; }
#gh-count.bump { animation: gh-bump .35s; }
#gh-target { font-size: 12px; color: rgba(255, 255, 255, .85); margin-top: 2px; }
@keyframes gh-pulse { 50% { opacity: .45; } }
@keyframes gh-bump { 30% { transform: scale(1.35); } }
#gh-banner {
  position: fixed; left: 50%; top: 42%; transform: translate(-50%, -50%);
  text-align: center; pointer-events: none; user-select: none;
  background: rgba(20, 24, 32, .82); color: #f2f4f8;
  padding: 26px 44px; border-radius: 14px;
  font: 14px/1.9 "Hiragino Sans", "Noto Sans JP", sans-serif;
}
#gh-banner h1 { margin: 0 0 10px; font-size: 34px; letter-spacing: .06em; color: #ffd479; }
#gh-banner h1.over { color: #ff5a5a; }
#gh-banner .gh-key { margin-top: 12px; font-weight: 600; color: #8fd0ff; }
#gh-banner.hidden { display: none; }
#gh-go {
  position: fixed; left: 50%; top: 38%; transform: translate(-50%, -50%);
  font: 800 44px/1 "Hiragino Sans", "Noto Sans JP", sans-serif;
  color: #ffd479; text-shadow: 0 2px 8px rgba(0, 0, 0, .7);
  pointer-events: none; user-select: none; transition: opacity .4s;
}
#gh-go.hidden { opacity: 0; }
`;

const fmtTime = (sec: number): string => {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  return `${m}:${(s - m * 60).toFixed(1).padStart(4, '0')}`;
};

// ゲーム用 HUD。SessionSnapshot を表示するだけでロジックは持たない。
// 既存 Hud（左下 seed/FPS・下中央ヘルプ）とは独立に共存する。
export class GameHud {
  private readonly timerEl: HTMLDivElement;
  private readonly countEl: HTMLDivElement;
  private readonly targetEl: HTMLDivElement;
  private readonly bannerEl: HTMLDivElement;
  private readonly goEl: HTMLDivElement;
  private prevPhase: GamePhase | null = null;
  private prevCount = 0;
  private goT = -1;

  constructor() {
    const style = document.createElement('style');
    style.textContent = STYLE;
    document.head.appendChild(style);

    const top = document.createElement('div');
    top.id = 'gh-top';
    top.innerHTML = '<div id="gh-timer"></div><div id="gh-count"></div><div id="gh-target"></div>';
    document.body.appendChild(top);
    this.timerEl = top.querySelector('#gh-timer')!;
    this.countEl = top.querySelector('#gh-count')!;
    this.targetEl = top.querySelector('#gh-target')!;

    this.bannerEl = document.createElement('div');
    this.bannerEl.id = 'gh-banner';
    document.body.appendChild(this.bannerEl);

    this.goEl = document.createElement('div');
    this.goEl.id = 'gh-go';
    this.goEl.classList.add('hidden');
    this.goEl.textContent = 'READY… GO!';
    document.body.appendChild(this.goEl);
  }

  update(dt: number, snap: SessionSnapshot): void {
    if (snap.phase !== this.prevPhase) {
      this.onPhaseChange(snap);
      this.prevPhase = snap.phase;
    }

    if (this.goT >= 0) {
      this.goT += dt;
      if (this.goT > 1.5) {
        this.goEl.classList.add('hidden');
        this.goT = -1;
      }
    }

    const playing = snap.phase === 'playing';
    this.timerEl.style.display = playing ? 'block' : 'none';
    if (playing) {
      this.timerEl.textContent = snap.overtime ? '0:00.0 LAST!' : fmtTime(snap.remaining);
      this.timerEl.classList.toggle('urgent', snap.overtime || snap.remaining < 10);
    }

    const showCount = snap.phase !== 'title';
    this.countEl.style.display = showCount ? 'block' : 'none';
    if (showCount) {
      this.countEl.textContent = `SAVED × ${snap.catchCount}`;
      if (snap.catchCount !== this.prevCount) {
        this.countEl.classList.remove('bump');
        void this.countEl.offsetWidth; // アニメーション再始動
        this.countEl.classList.add('bump');
        this.prevCount = snap.catchCount;
      }
    }

    const girl = playing ? snap.girl : null;
    this.targetEl.style.display = girl ? 'block' : 'none';
    if (girl) {
      this.targetEl.textContent =
        `落下地点まで ${girl.dist.toFixed(0)}m ／ 着地まで ${girl.timeToLand.toFixed(1)}s`;
    }
  }

  private onPhaseChange(snap: SessionSnapshot): void {
    switch (snap.phase) {
      case 'title':
        this.showBanner(
          '<h1>パズーキャッチ</h1>' +
            '<p>空から少女が降ってくる。落ちる前に駆けつけてキャッチ！</p>' +
            '<p>1 分間に降ってくる少女を全員キャッチできればクリア。<br>1 人でも地面に落ちたらゲームオーバー。</p>' +
            '<p class="gh-key">Space / クリック で開始</p>',
        );
        break;
      case 'playing':
        this.bannerEl.classList.add('hidden');
        this.goEl.classList.remove('hidden');
        this.goT = 0;
        this.prevCount = 0;
        break;
      case 'clear':
        this.showBanner(
          `<h1>CLEAR!</h1><p>SAVED × ${snap.catchCount}</p><p class="gh-key">R でリトライ</p>`,
        );
        break;
      case 'gameover':
        this.showBanner('<h1 class="over">GAME OVER</h1><p class="gh-key">R でリトライ</p>');
        break;
    }
  }

  private showBanner(html: string): void {
    this.bannerEl.innerHTML = html;
    this.bannerEl.classList.remove('hidden');
    this.goEl.classList.add('hidden');
    this.goT = -1;
  }
}
