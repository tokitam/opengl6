// 生イベントを直接使わず、フレーム先頭で poll() してスナップショットを取る。
export interface InputState {
  moveX: number; // -1..1（右が正）
  moveY: number; // -1..1（前が正）
  run: boolean;
  lookDX: number; // このフレームのドラッグ量 [px]
  lookDY: number;
  zoom: number; // ホイール累積 deltaY
}

export class Input {
  private readonly keys = new Set<string>();
  private dragging = false;
  private dx = 0;
  private dy = 0;
  private wheel = 0;
  private firstFired = false;

  onFirstInput: (() => void) | null = null;

  constructor(target: HTMLElement) {
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      this.keys.add(e.code);
      this.fireFirst();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    target.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        this.dragging = true;
        this.fireFirst();
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.dragging = false;
    });
    window.addEventListener('mousemove', (e) => {
      if (this.dragging) {
        this.dx += e.movementX;
        this.dy += e.movementY;
      }
    });
    target.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.wheel += e.deltaY;
        this.fireFirst();
      },
      { passive: false },
    );
    target.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private fireFirst(): void {
    if (!this.firstFired) {
      this.firstFired = true;
      this.onFirstInput?.();
    }
  }

  poll(): InputState {
    const has = (c: string) => this.keys.has(c);
    let moveX = (has('KeyD') || has('ArrowRight') ? 1 : 0) - (has('KeyA') || has('ArrowLeft') ? 1 : 0);
    let moveY = (has('KeyW') || has('ArrowUp') ? 1 : 0) - (has('KeyS') || has('ArrowDown') ? 1 : 0);
    const len = Math.hypot(moveX, moveY);
    if (len > 1) {
      moveX /= len;
      moveY /= len;
    }
    const state: InputState = {
      moveX,
      moveY,
      run: has('ShiftLeft') || has('ShiftRight'),
      lookDX: this.dx,
      lookDY: this.dy,
      zoom: this.wheel,
    };
    this.dx = this.dy = this.wheel = 0;
    return state;
  }
}
