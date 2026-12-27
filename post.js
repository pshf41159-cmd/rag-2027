// 다짐 보관소. 다짐은 쓴 사람의 브라우저에서 잠근 다음 공개 중계 서버(Nostr 릴레이) 여러 곳에 맡긴다.
// 서버와 다른 사람에게는 잠긴 글자만 보이고, 라그의 브라우저에 있는 열쇠로만 풀린다.
// 편지 하나는 겉봉(이름, 도착 수를 세는 데 씀)과 속지(다짐)로 나뉘고, 속지는 2027년 1월 1일 0시가 지나야 연다.
window.POST = (() => {
  "use strict";

  const ONLINE = "https://pshf41159-cmd.github.io/rag-2027/";                             // 게시한 주소. 비어 있으면 지금 열린 주소로 링크를 만든다
  const UNLOCK = Date.UTC(2026, 11, 31, 15);     // 2027년 1월 1일 0시 (한국 시각)
  const KIND = 32027, WRAP = 1059, TAG = "saehae2027";
  const LIBS = ["https://cdn.jsdelivr.net/npm/nostr-tools@2.7.2/lib/nostr.bundle.js", "https://unpkg.com/nostr-tools@2.7.2/lib/nostr.bundle.js"];
  const HASH = "sha384-YUdjSvJQpzJUf1TiIR0LmkbTEGWdiZTiXN67W157lg3vEmBHg+LEkaJ5J0AI9BG7";
  const RELAYS = ["wss://nos.lol", "wss://relay.damus.io", "wss://relay.primal.net", "wss://nostr.mom", "wss://offchain.pub", "wss://relay.nostr.net",
    "wss://nostr.oxtr.dev", "wss://purplerelay.com", "wss://nostr.bitcoiner.social", "wss://nostr.data.haus", "wss://relay.ditto.pub", "wss://relay.nostr.wirednet.jp"];

  // ================= 도구 =================
  const b64 = u8 => btoa(String.fromCharCode(...u8)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const un64 = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
  const hex = u8 => [...u8].map(b => b.toString(16).padStart(2, "0")).join("");
  const unhex = h => Uint8Array.from(h.match(/../g), x => parseInt(x, 16));
  const get = k => { try { return JSON.parse(localStorage.getItem("saehae:" + k)); } catch { return null; } };
  const set = (k, v) => { try { localStorage.setItem("saehae:" + k, JSON.stringify(v)); return true; } catch { return false; } };

  // 라그가 받은 편지는 이 기기에도 남겨 둔다
  const db = (() => {
    let p = null; const mem = new Map();
    const shelf = () => p || (p = new Promise((ok, no) => { const r = indexedDB.open("saehae", 1); r.onupgradeneeded = () => r.result.createObjectStore("letters"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
    return {
      async put(k, v) { mem.set(k, v); try { (await shelf()).transaction("letters", "readwrite").objectStore("letters").put(v, k); } catch (e) { console.warn("기기에 남기지 못함", e); } },
      async all() { try { const d = await shelf(); return await new Promise((ok, no) => { const q = d.transaction("letters").objectStore("letters").getAll(); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); } catch { return [...mem.values()]; } },
    };
  })();

  // 잠금 도구 (nostr-tools 2.7.2). 두 곳 중 되는 곳에서 받는다
  let T = null, loading = null;
  const lib = () => loading || (loading = (async () => {
    for (const src of LIBS) {
      const ok = await new Promise(r => { const s = document.createElement("script"); s.src = src; s.integrity = HASH; s.crossOrigin = "anonymous"; s.onload = () => r(true); s.onerror = () => r(false); document.head.appendChild(s); });
      if (ok && window.NostrTools) return T = window.NostrTools;
    }
    loading = null;
    throw new Error("잠금 도구를 불러오지 못함");
  })());
  const lock = () => { const n = T.nip44, v = n.v2 || n; return { key: n.getConversationKey || v.utils.getConversationKey, enc: n.encrypt || v.encrypt, dec: n.decrypt || v.decrypt }; };

  // 컴퓨터 시계가 틀려도 되도록 사이트 서버의 시각에 맞춘다
  let skew = 0;
  const now = () => Date.now() + skew, sec = () => Math.floor(now() / 1000);
  const sync = async () => {
    try {
      const t0 = Date.now(), r = await fetch(location.pathname + "?t=" + t0, { method: "HEAD", cache: "no-store" }), d = Date.parse(r.headers.get("date"));
      if (d) { const s = d + 500 - (t0 + Date.now()) / 2; skew = Math.abs(s) < 3000 ? 0 : s; }
    } catch { /* 서버 시각을 못 받으면 기기 시계를 쓴다 */ }
  };

  // ================= 맡기기 =================
  const hello = (url, chal, sk) => T.finalizeEvent({ kind: 22242, created_at: sec(), tags: [["relay", url], ["challenge", chal]], content: "" }, sk);

  // 서버 한 곳에 맡기고 받았다는 답을 기다린다
  const give = (url, ev, sk) => new Promise(done => {
    let ws = null, chal = "", tried = false, over = false;
    const end = ok => { if (over) return; over = true; clearTimeout(t); try { ws.close(); } catch { /* 이미 닫힘 */ } done(ok); };
    const t = setTimeout(() => end(false), 9000);
    try { ws = new WebSocket(url); } catch { return end(false); }
    const put = () => ws.send(JSON.stringify(["EVENT", ev]));
    ws.onopen = put;
    ws.onmessage = m => {
      let d; try { d = JSON.parse(m.data); } catch { return; }
      if (d[0] === "AUTH") chal = d[1];
      if (d[0] !== "OK") return;
      if (d[1] !== ev.id) { if (tried) put(); return; }        // 신분 확인이 끝났으니 다시 맡긴다
      if (d[2] === true || /^duplicate/.test(d[3] || "")) return end(true);
      if (/^auth-required/.test(d[3] || "") && chal && !tried) { tried = true; ws.send(JSON.stringify(["AUTH", hello(url, chal, sk)])); return; }
      end(false);
    };
    ws.onerror = ws.onclose = () => end(false);
  });
  // 모든 서버에 맡긴다. 한 곳이 받으면 잠깐 더 기다렸다가 받은 곳 수를 돌려준다 (나머지는 뒤에서 계속)
  const cast = (ev, sk) => new Promise(done => {
    let ok = 0, left = RELAYS.length, t = 0;
    RELAYS.forEach(u => give(u, ev, sk).then(r => {
      left--; if (r) ok++;
      if (!left) { clearTimeout(t); done(ok); } else if (r && ok === 1) t = setTimeout(() => done(ok), 2600);
    }));
  });
  // 받아 준 곳이 둘보다 적으면 더 흔한 봉투 모양으로 한 번 더 맡긴다
  const spread = async (ev, sk, to) => {
    let ok = await cast(ev, sk);
    if (ok < 2) ok += await cast(T.finalizeEvent({ kind: WRAP, created_at: ev.created_at, tags: [["p", to]], content: ev.content }, sk), sk);
    return ok;
  };
  const pack = (sk, to, outer, inner) => { const n = lock(), key = n.key(sk, to); return JSON.stringify({ v: 1, o: n.enc(JSON.stringify(outer), key), i: n.enc(JSON.stringify(inner), key) }); };

  // ================= 추랑이 =================
  // slot은 이 브라우저에 앉은 자리. 한 사람이면 링크 번호 그대로이고, 같은 브라우저를 여럿이 쓰면 사람마다 하나씩 더 생긴다
  const sealed = slot => { const r = get("letter:" + slot); return r && r.ok ? r : null; };
  // 같은 자리에서 다시 봉인하면 같은 이름표로 보내 먼저 것을 덮는다
  async function seal(to, room, slot, name, answers) {
    await lib();
    const was = get("letter:" + slot), sk = was ? un64(was.sk) : T.generateSecretKey();
    const at = Math.max(sec(), was && was.ev ? was.ev.created_at + 1 : 0);
    const ev = T.finalizeEvent({ kind: KIND, created_at: at, tags: [["d", `${TAG}:${room}`], ["p", to]], content: pack(sk, to, { name, room, at }, answers) }, sk);
    set("letter:" + slot, { sk: b64(sk), ev, answers, to, ok: 0 });    // 보내기 전에 먼저 이 기기에 남긴다
    const ok = await spread(ev, sk, to);
    set("letter:" + slot, { sk: b64(sk), ev, answers, to, ok, cast: Date.now() });
    if (!ok) throw new Error("받아 준 서버가 없음");
    return ok;
  }
  // 다시 들어왔을 때 서버가 지웠을지 모르니 조용히 한 번 더 맡긴다
  async function again(slot) {
    const r = sealed(slot); if (!r || Date.now() - (r.cast || 0) < 6 * 36e5) return;
    try { await lib(); if (await spread(r.ev, un64(r.sk), r.to)) set("letter:" + slot, { ...r, cast: Date.now() }); } catch { /* 다음에 다시 */ }
  }

  // ================= 라그 =================
  const box = { letters: new Map(), mine: null, live: false };
  let tell = () => {}, started = false, self = null;
  const me = () => self || (self = (sk => ({ sk, pk: T.getPublicKey(sk) }))(un64(get("key"))));
  const hasKey = () => !!get("key");
  const makeKey = async () => { await lib(); if (!hasKey()) set("key", b64(T.generateSecretKey())); return hasKey(); };
  const useKey = k => { self = null; return set("key", k); };

  // 라그 자신의 다짐과 링크 이름표. 자기 열쇠로 잠가 맡기므로 다른 기기에서도 보인다
  async function own(what, inner) {
    await lib();
    const m = me(), was = get("own:" + what), at = Math.max(sec(), was ? was + 1 : 0);
    const ev = T.finalizeEvent({ kind: KIND, created_at: at, tags: [["d", `${TAG}-${what}`], ["p", m.pk]], content: pack(m.sk, m.pk, { what, at }, inner) }, m.sk);
    set("own:" + what, at); await db.put("own:" + what, ev); take(ev, false);
    return spread(ev, m.sk, m.pk);
  }
  const links = () => get("links") || [];
  async function newLink(label) {
    await lib();
    const abc = "abcdefghjkmnpqrstuvwxyz23456789", room = [...crypto.getRandomValues(new Uint8Array(6))].map(x => abc[x % 31]).join("");
    set("links", [...links(), { room, label, at: Date.now() }]);
    own("links", { links: links() }).catch(e => console.warn("링크 이름표를 맡기지 못함", e));
    return fanLink(room);
  }

  // 수천 통이 한꺼번에 와도 화면이 멈추지 않게 줄을 세워 조금씩 확인한다
  const line = [], belt = new MessageChannel(); let at = 0, moving = false;
  const feed = ev => { line.push(ev); if (!moving) { moving = true; belt.port2.postMessage(0); } };
  belt.port1.onmessage = () => {
    const t = performance.now(); while (at < line.length && performance.now() - t < 9) take(line[at++], true);
    if (at < line.length) return belt.port2.postMessage(0);
    line.length = at = 0; moving = false;
  };

  // 도착한 봉투 하나를 확인하고 상자에 넣는다. 속지는 여기서 열지 않는다
  // 이 기기에 남겨 둔 봉투에는 한 번 확인한 겉봉(_o)과 푸는 열쇠(_k)가 붙어 있어 다시 확인하지 않는다
  const seen = new Set();
  function take(ev, save) {
    if (!ev || typeof ev !== "object" || seen.has(ev.id) || (ev.kind !== KIND && ev.kind !== WRAP)) return;
    if (typeof ev.content !== "string" || ev.content.length > 30000 || !Array.isArray(ev.tags)) return;
    const m = me(), n = lock(), kept = !save && ev._k && ev._o; let c, o, key;
    if (!ev.tags.some(t => t[0] === "p" && t[1] === m.pk)) return;
    if (kept) { seen.add(ev.id); o = ev._o; key = ev._k; } else try {
      if (!T.verifyEvent(ev)) return;
      seen.add(ev.id);
      c = JSON.parse(ev.content); key = n.key(m.sk, ev.pubkey); o = JSON.parse(n.dec(c.o, key));
      if (!o || typeof o !== "object") return;
    } catch { return; }
    if (ev.pubkey === m.pk) {
      if (o.what === "rag" && (!box.mine || box.mine.at < ev.created_at)) { box.mine = { id: "rag", name: "라그", at: ev.created_at, ev }; if (save) db.put("own:rag", ev); tell("mine"); }
      if (o.what === "links") try {
        const more = JSON.parse(n.dec(c.i, key)).links.filter(x => x && /^[a-z0-9]{6}$/.test(x.room) && !links().some(y => y.room === x.room));
        if (more.length) { set("links", [...links(), ...more.map(x => ({ room: x.room, label: String(x.label || "").slice(0, 30), at: +x.at || 0 }))]); tell("links"); }
      } catch { /* 모양이 다른 이름표 */ }
      return;
    }
    const room = String(o.room || "").slice(0, 12), id = ev.pubkey + ":" + room, was = box.letters.get(id);
    if (was && was.at >= ev.created_at) return;
    const L = { id, room, name: String(o.name || "").trim().slice(0, 20) || "이름 없는 추랑이", at: ev.created_at, late: ev.created_at * 1000 >= UNLOCK, ev, key };
    box.letters.set(id, L);
    if (!kept) db.put(id, { ...ev, _k: key, _o: { name: L.name, room } });
    tell("letter", L, !was && save && box.live && sec() - ev.created_at < 300);
  }

  // 서버 한 곳에 계속 귀를 대고 있는다. 많으면 뒤로 더 물어보고, 끊기면 다시 잇는다
  function listen(url, pause = 1500) {
    const m = me(), had = new Set(), pages = {};
    let ws = null, chal = "", authed = false, n = 0;
    const ask = (sub, kind, until) => {
      pages[sub] = { kind, got: 0, fresh: 0, old: until || Infinity };
      const f = { kinds: [kind], "#p": [m.pk], limit: 500 }; if (until) f.until = until;
      ws.send(JSON.stringify(["REQ", sub, f]));
    };
    const start = () => { ask("a", KIND); ask("b", WRAP); };
    try { ws = new WebSocket(url); } catch { return; }
    ws.onopen = () => { pause = 1500; start(); };
    ws.onmessage = e => {
      let d; try { d = JSON.parse(e.data); } catch { return; }
      const p = pages[d[1]];
      if (d[0] === "EVENT" && d[2]) {
        if (p) { p.got++; p.old = Math.min(p.old, d[2].created_at || Infinity); if (!had.has(d[2].id)) { had.add(d[2].id); p.fresh++; } }
        feed(d[2]);
      } else if (d[0] === "EOSE" && p) {
        if (p.got >= 90 && p.fresh && n < 40) ask("p" + (++n), p.kind, p.old);
        if (d[1][0] === "p") ws.send(JSON.stringify(["CLOSE", d[1]]));
      } else if (d[0] === "AUTH") chal = d[1];
      else if (d[0] === "CLOSED" && /^auth-required/.test(d[2] || "") && chal && !authed) {
        authed = true; ws.send(JSON.stringify(["AUTH", hello(url, chal, m.sk)]));
        setTimeout(() => { if (ws.readyState === 1) start(); }, 900);
      }
    };
    ws.onclose = () => setTimeout(() => listen(url, Math.min(pause * 2, 60000)), pause);
  }
  async function watch(fn) {
    await lib(); tell = fn;
    if (started) return; started = true;
    (await db.all()).forEach(ev => take(ev, false));
    RELAYS.forEach(u => listen(u));
    setTimeout(() => { box.live = true; }, 6000);     // 처음 몇 초는 모아 둔 것을 받는 중
  }

  // 속지 열기. 0시 전에는 열지 않는다
  function read(L) {
    if (now() < UNLOCK || !L || !L.ev) return null;
    try {
      const n = lock(), i = JSON.parse(n.dec(JSON.parse(L.ev.content).i, L.key || n.key(me().sk, L.ev.pubkey))), out = {};
      [...window.WORDS.churang, ...window.WORDS.rag].forEach(q => { if (typeof i[q.id] === "string") out[q.id] = i[q.id].slice(0, 400); });
      return out;
    } catch (e) { console.warn("열지 못한 다짐", e); return null; }
  }

  // ================= 주소 =================
  const base = () => ONLINE || location.origin + location.pathname;
  const fanLink = room => `${base()}#w=${b64(unhex(me().pk))}.${room}`;
  const keyLink = () => `${base()}#k=${get("key")}`;
  const where = () => {
    if (location.hash === "#preview") return { what: "preview" };
    let m = /^#w=([\w-]{43})\.([a-z0-9]{6})/.exec(location.hash);
    if (m) return { what: "fan", to: hex(un64(m[1])), room: m[2] };
    m = /^#k=([\w-]{43})/.exec(location.hash);
    return m ? { what: "key", key: m[1] } : { what: "home" };
  };
  const local = !ONLINE && (location.protocol === "file:" || /^(localhost|127\.|\[::1\])/.test(location.hostname));

  return { UNLOCK, now, sync, lib, open: () => now() >= UNLOCK, get, set, box, sealed, seal, again, hasKey, makeKey, useKey, own, links, newLink, watch, read, fanLink, keyLink, where, local };
})();
