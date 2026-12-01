// src/game.html（claude.ai 版そのまま）→ index.html（GitHub Pages 版）
//   - PeerJS と p2p.js を読み込み、claude.ai の room が無いときは P2P でオンライン対戦する
//   - 招待メッセージ・接続状態・オンライン画面の説明を Pages 向けに差し替える
// 置き換え元が見つからない（＝ claude.ai 版が更新されて形が変わった）ときはエラーで止める。
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let html = readFileSync(join(root, 'src/game.html'), 'utf8');

function rep(name, from, to) {
  const n = html.split(from).length - 1;
  if (n !== 1) { console.error(`✗ ${name}: 置き換え元が ${n} 件見つかりました（1件のはず）`); process.exit(1); }
  html = html.replace(from, () => to);
  console.log(`✓ ${name}`);
}

rep('PeerJS と p2p.js の読み込み',
  '<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>',
  '<script src="vendor/peerjs.min.js"></script>\n<script src="src/p2p.js"></script>\n<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>');

rep('説明文（meta）',
  '<title>BLAST ROYALE</title>',
  '<title>BLAST ROYALE</title>\n<meta name="description" content="攻撃で相手の%をためて場外へふっとばす、最大12人のバトルロイヤル対戦アクション。ブラウザでそのまま遊べます。">');

rep('claude.ai が無いときは P2P に切り替え',
  "try{if(window.claude&&typeof window.claude.use==='function')this.lobby=await window.claude.use('room');}catch(e){this.lobby=null;}",
  "try{if(window.claude&&typeof window.claude.use==='function')this.lobby=await window.claude.use('room');}catch(e){this.lobby=null;}\n    if(!this.lobby&&window.BRP2P){this.lobby=window.BRP2P.lobby();this.p2p=!!this.lobby;}");

rep('ルーム作成時はハブになる',
  "async create(){\n    if(!this.lobby){toast('オンラインに接続できません');return;}\n    const code=randCode();\n    try{this.room=await this.lobby.join('br-'+code);}catch(e){toast('ルームを作成できませんでした');return;}",
  "async create(){\n    if(!this.lobby){toast('オンラインに接続できません');return;}\n    const code=randCode();\n    try{this.room=await this.lobby.join('br-'+code,{host:true});}catch(e){toast(this.p2p&&e&&e.message?e.message:'ルームを作成できませんでした');return;}");

rep('参加失敗の理由を表示',
  "try{this.room=await this.lobby.join('br-'+code);}catch(e){toast('参加できませんでした');return;}",
  "try{this.room=await this.lobby.join('br-'+code);}catch(e){toast(this.p2p&&e&&e.message?e.message:'参加できませんでした');return;}");

rep('切断の理由を表示',
  "this.unsub=r.onPeers(ch=>this.onPeers(ch),e=>{if(this.room===r)this.fail('接続が切れました');});",
  "this.unsub=r.onPeers(ch=>this.onPeers(ch),e=>{if(this.room===r)this.fail(this.p2p&&e&&e.message?e.message:'接続が切れました');});");

rep('接続状態の文言',
  "el.textContent=s==='ok'?'● オンライン接続OK（このページを開いている友だちと対戦できます）'",
  "el.textContent=s==='ok'?(Net.p2p?'● オンライン対戦OK（ルームを作って、招待リンクかルームコードを友だちに送ろう）':'● オンライン接続OK（このページを開いている友だちと対戦できます）')");

rep('接続できないときの文言',
  "s==='none'?'⚠ オンラインに接続できません。claude.ai にログインして、共有されたこのゲームを開いてください（公開リンクやダウンロードしたファイルからはオンライン対戦できません）。1台で遊ぶなら「👥 みんなで（1台）」へ。'",
  "s==='none'?'⚠ このブラウザではオンライン対戦ができません（WebRTC 非対応）。1台で遊ぶなら「👥 みんなで（1台）」へ。'");

rep('公開ルーム一覧（P2P では無し）',
  "const el=$('#roomlist');if(!Net.lobby){",
  "const el=$('#roomlist');if(Net.p2p){el.closest('.sec').classList.add('hidden');return;}if(!Net.lobby){");

rep('招待メッセージ',
  "const inviteMsg=()=>`",
  "const inviteMsg=()=>Net.p2p?`🎮 BLAST ROYALE で対戦しよう！\\n${location.origin+location.pathname}#join=${Net.code||''}\\nを開くと自動でルームに入るよ（ルームコード【${(Net.code||'').toUpperCase()}】）`:`");

rep('オンライン画面の説明',
  `<ol><li>claude.ai でこのゲームを開き、右上の<b>共有</b>から友だちを招待する<small>（友だちは claude.ai にログインして開く必要があります）</small></li>
      <li>ひとりが<b>ルームを作成</b>して、<b>招待メッセージ</b>を送る</li>
      <li>友だちは<b>オンライン</b>→ルームコードを入れて<b>参加</b>。そろったら試合開始！</li></ol>`,
  `<ol><li>ひとりが<b>ルームを作成</b>して、<b>招待メッセージ</b>をコピーして送る<small>（LINE やメールに貼るだけ。アカウント登録はいりません）</small></li>
      <li>友だちはメッセージのリンクを開くだけで、自動でルームに入る<small>（または「オンライン」→ルームコードを入れて「参加」）</small></li>
      <li>そろったら、ルームを作った人が<b>試合開始！</b></li></ol>
      <small style="opacity:.75">通信はブラウザ同士の直接接続です。会社や学校のネットワークなど、一部の環境ではつながらないことがあります。</small><br>`);

rep('操作説明のオンライン項目',
  '<b>オンライン：</b>このページを共有された人同士で対戦。ルームを作成してコードを伝えるか、一覧から参加。足りない枠はCPUで補充できる。',
  '<b>オンライン：</b>ルームを作成して、招待リンクかルームコードを友だちに送る。足りない枠はCPUで補充できる。');

writeFileSync(join(root, 'index.html'), html);
console.log(`→ index.html (${(html.length / 1024).toFixed(0)} KB)`);
