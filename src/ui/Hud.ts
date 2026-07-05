const STYLE = /* css */ `
#hud-help {
  position: fixed; left: 50%; bottom: 48px; transform: translateX(-50%);
  background: rgba(20, 24, 32, .78); color: #f2f4f8;
  padding: 14px 24px; border-radius: 10px;
  font: 13px/2 "Hiragino Sans", "Noto Sans JP", sans-serif;
  letter-spacing: .02em; pointer-events: none;
  transition: opacity .8s; white-space: nowrap;
}
#hud-help.hidden { opacity: 0; }
#hud-help b { display: inline-block; min-width: 5.5em; font-weight: 600; color: #ffd479; }
#hud-stats {
  position: fixed; left: 10px; bottom: 8px;
  color: rgba(255, 255, 255, .75); font: 11px/1.6 ui-monospace, monospace;
  text-shadow: 0 1px 2px rgba(0, 0, 0, .8); user-select: none;
}
#hud-seed { cursor: pointer; text-decoration: underline dotted; pointer-events: auto; }
`;

// 操作説明（初回入力でフェードアウト）+ シード / FPS / ドローコール表示
export class Hud {
  private readonly help: HTMLDivElement;
  private readonly fpsEl: HTMLSpanElement;
  private readonly callsEl: HTMLSpanElement;
  private frames = 0;
  private acc = 0;

  constructor(seed: number) {
    const style = document.createElement('style');
    style.textContent = STYLE;
    document.head.appendChild(style);

    this.help = document.createElement('div');
    this.help.id = 'hud-help';
    this.help.innerHTML = [
      '<div><b>移動</b> W A S D / 矢印キー（走り）</div>',
      '<div><b>歩く</b> Shift を押しながら移動</div>',
      '<div><b>カメラ</b> 左ドラッグで回転 / ホイールでズーム</div>',
    ].join('');
    document.body.appendChild(this.help);

    const stats = document.createElement('div');
    stats.id = 'hud-stats';
    stats.innerHTML = `<span id="hud-seed" title="クリックで URL をコピー">seed: ${seed}</span> | <span id="hud-fps">-- fps</span> | <span id="hud-calls">-- calls</span>`;
    document.body.appendChild(stats);

    this.fpsEl = stats.querySelector('#hud-fps')!;
    this.callsEl = stats.querySelector('#hud-calls')!;

    const seedEl = stats.querySelector<HTMLSpanElement>('#hud-seed')!;
    seedEl.addEventListener('click', () => {
      const url = `${location.origin}${location.pathname}?seed=${seed}`;
      void navigator.clipboard?.writeText(url);
      seedEl.textContent = 'URL をコピーしました';
      setTimeout(() => (seedEl.textContent = `seed: ${seed}`), 1500);
    });
  }

  hideHelp(): void {
    this.help.classList.add('hidden');
  }

  tick(dt: number, drawCalls: number): void {
    this.acc += dt;
    this.frames++;
    if (this.acc >= 0.5) {
      this.fpsEl.textContent = `${Math.round(this.frames / this.acc)} fps`;
      this.callsEl.textContent = `${drawCalls} calls`;
      this.acc = 0;
      this.frames = 0;
    }
  }
}
