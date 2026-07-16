# City Walk — three.js 三人称シティウォーク デモ

動くデモ : https://opengl6.lolipop-now.app/

プロシージャル生成された街並みの中を、キャラクターを操作して自由に歩き回れる三人称視点のデモ。設計は [docs/](docs/00-overview.md) を参照。

<img width="1419" height="655" alt="" src="https://github.com/user-attachments/assets/762afdfa-b57f-4da5-bb91-d120a429ac2b" />


## 起動

```bash
npm install
npm run dev     # http://localhost:5173
```

```bash
npm run build   # 型チェック + dist/ へビルド
npm run test    # 街生成・衝突判定のユニットテスト
```

## 操作

| 操作 | キー |
|---|---|
| 移動 | WASD / 矢印キー |
| 走る | Shift を押しながら移動 |
| カメラ回転 | マウス左ドラッグ |
| ズーム | マウスホイール |

## シード

街はシード付き乱数で決定的に生成される。`?seed=12345` を URL に付けると同じ街を再現できる。未指定時はランダムなシードが選ばれ、画面左下の表示をクリックすると共有用 URL がコピーされる。

## キャラクターモデル

`public/models/character.glb` は three.js 公式サンプルの Soldier.glb（Idle/Walk/Run アニメーション内蔵）。差し替える場合は、Idle / Walk / Run という名前を含むクリップを持つ glb を同じパスに置く。ロードに失敗した場合はカプセル表示で動作する。
