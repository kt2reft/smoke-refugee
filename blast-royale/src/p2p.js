/* =====================================================================
   BLAST ROYALE  p2p.js — claude.ai 以外（GitHub Pages など）でのオンライン対戦
   ブラウザ同士を WebRTC で直接つなぐ（相手探しだけ PeerJS の公開サーバーを使う）。
   ルームを作った人が「ハブ」になり、全員の presence を中継する。
   ゲーム側からは claude.ai の room と同じ形（presence / peers / onPeers / join / leave）で使える。
   ===================================================================== */
(function () {
  'use strict';
  const PREFIX = 'blast-royale-v1-';
  const MAX_GUESTS = 11;                       // ホスト＋11人＝12人
  const ICE = { iceServers: [
    { urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' }] };

  function serverOpts() {
    // ?peerhost=… で自前の PeerServer に切り替え可能（ローカルでの動作確認用）
    const q = new URLSearchParams(location.search), o = { config: ICE, debug: 0 };
    if (q.get('peerhost')) {
      o.host = q.get('peerhost'); o.port = +(q.get('peerport') || 443);
      o.path = q.get('peerpath') || '/'; o.secure = q.get('peersecure') !== '0';
    }
    return o;
  }
  const merge = (obj, patch) => { for (const k in patch) { if (patch[k] === null) delete obj[k]; else obj[k] = patch[k]; } };
  const usable = () => typeof window.Peer === 'function' && typeof RTCPeerConnection !== 'undefined';

  function errText(e, host) {
    const t = e && e.type;
    if (t === 'unavailable-id') return 'そのルームコードは使用中です';
    if (t === 'peer-unavailable') return 'ルームが見つかりません（コードを確認してください）';
    if (t === 'browser-incompatible') return 'このブラウザはオンライン対戦に対応していません';
    if (t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed')
      return '接続サーバーにつながりません。ネットワークを確認してください';
    return host ? 'ルームを作成できませんでした' : '参加できませんでした';
  }

  /** 1つのルーム。host=true ならハブになる。 */
  function openRoom(code, host) {
    return new Promise((resolve, reject) => {
      const hubId = PREFIX + code;
      const others = new Map();                // peerId -> presence
      const conns = new Map();                 // （ハブのみ）peerId -> DataConnection
      const seen = new Map();                  // 最後に連絡があった時刻
      const subs = new Set();
      let myId = null, mine = {}, pending = null, cache = null, hubConn = null;
      let closed = false, ok = false, settled = false, hubSeen = 0, lastIds = new Set();
      const t0 = Date.now();
      const peer = host ? new Peer(hubId, serverOpts()) : new Peer(serverOpts());
      const send = (c, m) => { try { if (c && c.open) c.send(m); } catch (e) { } };

      let queued = false;
      const changed = () => {
        cache = null;
        if (queued) return; queued = true;
        queueMicrotask(() => {
          queued = false; if (closed) return;
          const ids = new Set(api.peers().map(p => p.peer));
          const joined = [], left = [];
          for (const id of ids) if (!lastIds.has(id)) joined.push({ peer: id });
          for (const id of lastIds) if (!ids.has(id)) left.push({ peer: id });
          lastIds = ids;
          for (const s of subs) try { s.cb({ joined, left }); } catch (e) { console.error(e); }
        });
      };
      const lost = msg => {
        if (closed) return;
        if (!settled) { settled = true; reject(new Error(msg)); api.leave(); return; }
        ok = false; others.clear(); changed();
        for (const s of subs) try { s.err && s.err(new Error(msg)); } catch (e) { }
      };
      const ready = () => { ok = true; changed(); if (!settled) { settled = true; resolve(api); } };

      peer.on('open', id => {
        myId = id; changed();
        if (host) { ready(); return; }
        hubConn = peer.connect(hubId, { reliable: true, serialization: 'json' });
        hubConn.on('open', () => { hubSeen = Date.now(); send(hubConn, { t: 'p', p: mine }); ready(); });
        hubConn.on('data', m => {
          if (!m || typeof m !== 'object') return; hubSeen = Date.now();
          if (m.t === 'full' && Array.isArray(m.peers)) { others.clear(); for (const [id, p] of m.peers) if (id !== myId) others.set(id, p || {}); changed(); }
          else if (m.t === 'p' && m.id !== myId) { const p = others.get(m.id) || {}; merge(p, m.p || {}); others.set(m.id, p); changed(); }
          else if (m.t === 'leave') { others.delete(m.id); changed(); }
          else if (m.t === 'full_room') lost('このルームは満員です（最大12人）');
          else if (m.t === 'bye') lost('ホストが退出しました');
        });
        hubConn.on('close', () => lost('ホストとの接続が切れました'));
        hubConn.on('error', () => { });
      });

      peer.on('connection', c => {
        if (!host) { c.close(); return; }
        if (conns.size >= MAX_GUESTS) { c.on('open', () => { send(c, { t: 'full_room' }); setTimeout(() => c.close(), 300); }); return; }
        const gone = () => {
          if (!conns.has(c.peer)) return;
          try { c.close(); } catch (e) { }
          conns.delete(c.peer); seen.delete(c.peer); others.delete(c.peer); changed();
          for (const o of conns.values()) send(o, { t: 'leave', id: c.peer });
        };
        c.on('open', () => {
          seen.set(c.peer, Date.now()); conns.set(c.peer, c); others.set(c.peer, {}); changed();
          const all = [[myId, mine]]; for (const [id, p] of others) if (id !== c.peer) all.push([id, p]);
          send(c, { t: 'full', peers: all });
        });
        c.on('data', m => {
          seen.set(c.peer, Date.now());
          if (m && m.t === 'bye') { gone(); return; }
          if (!m || typeof m !== 'object' || m.t !== 'p' || !m.p || typeof m.p !== 'object') return;
          const p = others.get(c.peer) || {}; merge(p, m.p); others.set(c.peer, p); changed();
          for (const [id, o] of conns) if (id !== c.peer) send(o, { t: 'p', id: c.peer, p: m.p });
        });
        c.on('close', gone); c.on('error', gone);
      });

      peer.on('disconnected', () => { if (!closed) { try { peer.reconnect(); } catch (e) { } } });
      peer.on('error', e => { if (!ok || (e && e.type === 'peer-unavailable')) lost(errText(e, host)); });

      // 生存確認：1秒ごとに合図、6秒途絶えたら切断とみなす
      const beat = setInterval(() => {
        const now = Date.now();
        if (host) {
          for (const c of conns.values()) send(c, { t: 'hb' });
          for (const [id, t] of seen) if (now - t > 6000) {
            const c = conns.get(id); if (c) { try { c.close(); } catch (e) { } conns.delete(id); }
            seen.delete(id); others.delete(id); changed();
            for (const o of conns.values()) send(o, { t: 'leave', id });
          }
        } else if (ok) {
          send(hubConn, { t: 'hb' });
          if (now - hubSeen > 6000) lost('ホストとの接続が切れました');
        } else if (now - t0 > 15000) lost('ルームに入れませんでした（コードが違うか、ネットワークが対応していない可能性があります）');
      }, 1000);

      // 変更はまとめて 30回/秒で送る
      const flush = setInterval(() => {
        if (!pending || !myId) return; const p = pending; pending = null;
        if (host) for (const c of conns.values()) send(c, { t: 'p', id: myId, p });
        else send(hubConn, { t: 'p', p });
      }, 33);

      const bye = () => { if (host) for (const c of conns.values()) send(c, { t: 'bye' }); else send(hubConn, { t: 'bye' }); };
      addEventListener('pagehide', bye);

      const api = {
        presence(patch) {
          if (!patch || typeof patch !== 'object') return Promise.resolve();
          merge(mine, patch); pending = pending ? Object.assign(pending, patch) : { ...patch }; changed();
          return Promise.resolve();
        },
        peers() {
          if (!cache) {
            const arr = [], now = Date.now();
            if (myId) arr.push(Object.freeze({ peer: myId, by: null, isMe: true, sameTab: true, kind: 'viewer', guest: false, presence: Object.freeze({ ...mine }), updatedAt: now }));
            for (const [id, p] of others) arr.push(Object.freeze({ peer: id, by: null, isMe: false, sameTab: false, kind: 'viewer', guest: false, presence: Object.freeze({ ...p }), updatedAt: now }));
            cache = Object.freeze(arr);
          }
          return cache;
        },
        onPeers(cb, err) { const s = { cb, err }; subs.add(s); return () => subs.delete(s); },
        leave() {
          if (closed) return; bye(); closed = true;
          clearInterval(flush); clearInterval(beat); removeEventListener('pagehide', bye); subs.clear();
          try { if (hubConn) hubConn.close(); for (const c of conns.values()) c.close(); peer.destroy(); } catch (e) { }
        }
      };
    });
  }

  /** claude.ai の room ロビーの代わり。公開ルーム一覧は無い（コードか招待リンクで参加）。 */
  function lobby() {
    if (!usable()) return null;
    return {
      p2p: true,
      presence() { return Promise.resolve(); },
      peers() { return []; },
      onPeers() { return () => { }; },
      join(name, opts) {
        const code = String(name).replace(/^br-/, '');
        return openRoom(code, !!(opts && opts.host));
      }
    };
  }

  window.BRP2P = { lobby };

  // 招待リンク（#join=コード）で開かれたら、そのままルームに入る
  addEventListener('load', () => {
    const m = /[#&]join=([a-z0-9]{4})/i.exec(location.hash);
    if (!m) return;
    const code = m[1].toLowerCase();
    history.replaceState(null, '', location.pathname + location.search);
    let tries = 0;
    const go = () => {
      if (typeof Net === 'undefined' || typeof UI === 'undefined' || Net.status !== 'ok') { if (++tries < 100) setTimeout(go, 150); return; }
      const ob = document.getElementById('btn-online'); if (ob) ob.click(); else try { UI.show('online'); } catch (e) { }
      const jc = document.getElementById('joincode'); if (jc) jc.value = code;
      Net.join(code);
    };
    go();
  });
})();
