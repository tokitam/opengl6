import { Game } from './Game';

// ?seed=12345 でシード固定。未指定ならランダム（HUD に表示され URL コピーで共有可能）。
function getSeed(): number {
  const param = new URLSearchParams(location.search).get('seed');
  if (param !== null) {
    const n = Number(param);
    if (Number.isFinite(n)) return Math.floor(n) >>> 0;
  }
  return (Math.random() * 0xffffffff) >>> 0;
}

const app = document.getElementById('app')!;
const probe = document.createElement('canvas');

if (!probe.getContext('webgl2')) {
  app.innerHTML =
    '<div class="webgl-error">このデモの実行には WebGL2 対応ブラウザが必要です。<br>お使いの環境では WebGL2 が利用できません。</div>';
} else {
  new Game(app, getSeed()).start();
}
