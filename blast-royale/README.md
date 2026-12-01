# BLAST ROYALE（ブラスト ロワイヤル）

**ためて、ふっとばせ。最後に残った1人が勝者。**
攻撃で相手のダメージ%をためて場外へふっとばす、最大12人のバトルロイヤル対戦アクションです。

▶ **遊ぶ：https://kt2reft.github.io/smoke-refugee/blast-royale/**

- ブラウザだけで遊べます（PC・スマホ・ゲームパッド）
- CPU対戦（最大12人、CPUの強さ6段階）
- 👥 みんなで（1台）：キーボード1人＋コントローラーで最大4人
- 🌐 オンライン対戦：ルームを作って招待リンクを送るだけ。アカウント登録は不要
- 🔰 あそびかた（チュートリアル）と 🥊 れんしゅうモード

## オンライン対戦のやり方

1. 「🌐 オンライン」→「ルームを作成」
2. 「📨 招待メッセージをコピー」を押して、友だちに送る（LINE・メールなど）
3. 友だちはリンクを開くだけで自動でルームに入る（または4文字のルームコードを入れて「参加」）
4. そろったら、ルームを作った人が「試合開始！」

通信はブラウザ同士の直接接続（WebRTC）です。相手を見つけるときだけ PeerJS の公開サーバーを使います。
会社や学校のネットワーク、一部のモバイル回線などではつながらないことがあります。
ルームを作った人の端末で試合を計算するので、ホストは試合中このタブを表示したままにしてください。

## 操作（キーボード）

| 操作 | キー |
| --- | --- |
| 移動 | WASD / 矢印 |
| ジャンプ | Space / W |
| 攻撃 | J / Z |
| スマッシュ | K / X |
| 必殺技 | L / C |
| 固有スキル | I / V |
| ガード（当たる直前でパリィ） | Shift |

コントローラーとスマホのタッチ操作にも対応しています。詳しくはゲーム内の「操作方法・ルール」を見てください。

## ファイル構成

```
index.html        公開用（tools/build.mjs が生成する。直接編集しない）
src/game.html     ゲーム本体。claude.ai 版と同じファイル
src/p2p.js        claude.ai 以外でのオンライン対戦（PeerJS / WebRTC。ルームを作った人がハブ）
vendor/peerjs.min.js  PeerJS 1.5.4（MIT License）
tools/build.mjs   src/game.html → index.html
```

### 更新のしかた

1. claude.ai 版を更新したら、その HTML を `src/game.html` に上書きする
2. `node tools/build.mjs` で `index.html` を作り直す
   （置き換え元が見つからないときはエラーで止まるので、`tools/build.mjs` の該当箇所を直す）
3. commit して `main` に push すると GitHub Pages に反映される（smoke-refugee リポジトリの `blast-royale/` フォルダとして公開中）

ローカルでオンライン対戦を試すときは、PeerServer を立てて
`index.html?peerhost=127.0.0.1&peerport=9000&peersecure=0` で開きます。

## ライセンス

ゲーム本体（`src/`、`tools/`）の著作権は作者に帰属します。無断での転載・再配布はご遠慮ください。
`vendor/peerjs.min.js` は [PeerJS](https://github.com/peers/peerjs)（MIT License）です。three.js r128 は cdnjs から読み込んでいます。
