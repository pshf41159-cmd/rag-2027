// 장면 연출. 설정 질문 프로토타입의 방식(어두운 배경, 가운데 한 줄, 질문마다 다른 짧은 연출)을 그대로 잇는다.
//  SCENES 배경색·강조색·글자 등장 방식 / BG 배경 연출 / TEXT_IN 글자 등장 / go 장면 전환
window.FILM = (() => {
  "use strict";

  const SCENES = {
    intro: { bg1: "#1d2245", bg2: "#090b16", accent: "#ffd89a", text: "type" },    // 채팅 말풍선이 글자가 됨
    gate:  { bg1: "#252a66", bg2: "#090b20", accent: "#a9b4ff", text: "branch" },  // 갈림길
    name:  { bg1: "#3a1f5c", bg2: "#120a1f", accent: "#c9a2ff", text: "slot" },    // 이름 슬롯
    year:  { bg1: "#0f4a4f", bg2: "#04161a", accent: "#7fe3d6", text: "flip" },    // 1년이 한 바퀴인 시계
    leave: { bg1: "#6a3d12", bg2: "#1c0f04", accent: "#ffbe73", text: "train" },   // 2026년 막차
    vow:   { bg1: "#34406f", bg2: "#070b1c", accent: "#ffcf8a", text: "rise" },    // 해가 뜨기 직전
    heart: { bg1: "#3a0d1a", bg2: "#0a0205", accent: "#ff9aa8", text: "beat" },    // 심장 박동
    days:  { bg1: "#24553a", bg2: "#07170c", accent: "#9fe0a8", text: "count" },   // 작심삼일 달력
    fine:  { bg1: "#2a0606", bg2: "#060101", accent: "#ff6a5a", text: "glitch" },  // 게임오버
    deal:  { bg1: "#4a3c14", bg2: "#140f04", accent: "#ffe08a", text: "unroll" },  // 퀘스트 두루마리
    live:  { bg1: "#163a5c", bg2: "#05111c", accent: "#8fcaff", text: "onair" },   // 방송 시작 3, 2, 1
    note:  { bg1: "#1e2438", bg2: "#0a0c16", accent: "#ffd27a", text: "write" },   // 공책에 손글씨
    seal:  { bg1: "#123a6b", bg2: "#06142a", accent: "#ffe48a", text: "stamp" },   // 봉인 도장
    done:  { bg1: "#1b2150", bg2: "#05060f", accent: "#ffd89a", text: "lock" },    // 봉투를 닫음
    stars: { bg1: "#2a1d16", bg2: "#080504", accent: "#f2c79b", text: "spot" },    // 가챠 별
    game:  { bg1: "#5c2a4a", bg2: "#1c0a16", accent: "#ffb3d9", text: "slot" },    // 장르 슬롯
    crowd: { bg1: "#163a5c", bg2: "#05111c", accent: "#8fcaff", text: "gather", veil: .82 },  // 추랑이들이 모임
    home:  { bg1: "#1d2245", bg2: "#070914", accent: "#ffd89a", text: "soft" },    // 다짐 하나에 추랑이 하나
    open:  { bg1: "#6b4320", bg2: "#150a12", accent: "#ffe0a0", text: "rollup", veil: .6 },  // 옥상에서 맞는 첫 해와 불꽃놀이
    wall:  { bg1: "#4a3350", bg2: "#110a18", accent: "#ffd9a0", text: "soft" },    // 이름 고르기
    wish:  { bg1: "#163a5c", bg2: "#05111c", accent: "#8fcaff", text: "soft" },    // 바란 콘텐츠 모음
  };

  // ================= 도구 =================
  const $ = id => document.getElementById(id);
  const stage = $("stage");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const OUT = "cubic-bezier(.16,1,.3,1)", POP = "cubic-bezier(.34,1.56,.64,1)", HIT = "cubic-bezier(.6,0,.9,.4)", INOUT = "cubic-bezier(.65,0,.35,1)";
  let curKey = "intro";
  const A = () => SCENES[curKey].accent;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const rect = e => e.getBoundingClientRect();
  const wait = ms => new Promise(r => setTimeout(r, ms));

  const NS = "http://www.w3.org/2000/svg";
  const svg = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const div = (cls, css, parent) => { const d = document.createElement("div"); if (cls) d.className = cls; if (css) d.style.cssText = css; if (parent) parent.appendChild(d); return d; };
  const drawPath = (p, dur, delay = 0, easing = "ease-in-out") => { p.setAttribute("pathLength", "1"); p.style.strokeDasharray = "1"; return p.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: dur, delay, fill: "both", easing }); };

  const seg = window.Intl && Intl.Segmenter ? new Intl.Segmenter("ko", { granularity: "grapheme" }) : null;
  const cut = s => seg ? [...seg.segment(s)].map(x => x.segment) : [...s];
  const chars = text => String(text).split("\n").map(line => line.split(/\s+/).filter(Boolean).map(w => {
    const g = cut(w);
    return `<span class="word${g.length > 11 ? " long" : ""}">${g.map(c => `<span class="ch">${esc(c)}</span>`).join("")}</span>`;
  }).join(" ")).join("<br>");

  // 글자 등장에 쓰는 예약과 덧그림은 장면이 바뀌거나 건너뛸 때 한꺼번에 치운다
  const pend = new Set();
  const later = (fn, ms) => { const id = setTimeout(() => { pend.delete(id); fn(); }, ms); pend.add(id); return id; };
  const stopText = () => { pend.forEach(id => clearTimeout(id)); pend.clear(); document.querySelectorAll(".fixed-fx").forEach(e => e.remove()); };
  const fxEl = (cls, css) => div("fixed-fx " + cls, css, document.body);
  const tmp = (el, ms) => { later(() => el.remove(), ms); return el; };
  const big = (size, css = "") => fxEl("bigword", `font-size:${size};${css}`);

  // ================= 빛 가루 =================
  const fx = (() => {
    const cv = $("fx"), c = cv.getContext("2d"), parts = [];
    let W = 0, H = 0, on = false, prev = 0, last = 0;
    const size = () => {
      const k = Math.min(devicePixelRatio || 1, 2);
      W = innerWidth; H = innerHeight;
      cv.width = Math.round(W * k); cv.height = Math.round(H * k);
      c.setTransform(k, 0, 0, k, 0, 0); c.lineCap = "round";
    };
    size(); addEventListener("resize", size);
    const loop = now => {
      const s = Math.min(3, Math.max(.2, (now - prev) / 16.67)); prev = now;
      c.clearRect(0, 0, W, H);
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        if (p.drag) { const k = Math.pow(p.drag, s); p.vx *= k; p.vy *= k; }
        p.x += p.vx * s; p.y += p.vy * s; p.vy += p.g * s; p.life -= p.fade * s;
        if (p.life <= 0) { parts.splice(i, 1); continue; }
        c.globalAlpha = p.life * .8;
        if (p.tail) {
          c.strokeStyle = p.c; c.lineWidth = p.r * p.life + .4;
          c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * p.tail, p.y - p.vy * p.tail); c.stroke();
        } else {
          c.fillStyle = p.c; c.beginPath(); c.arc(p.x, p.y, p.r * p.life + .5, 0, Math.PI * 2); c.fill();
        }
      }
      c.globalAlpha = 1;
      if (parts.length) requestAnimationFrame(loop); else on = false;
    };
    const add = p => {
      if (parts.length < 900) parts.push(p);
      if (!on) { on = true; prev = performance.now(); requestAnimationFrame(loop); }
    };
    const burst = (x, y, n) => {
      if (calm) return;
      for (let i = 0; i < n; i++) {
        const a = rnd(0, Math.PI * 2), s = rnd(1, 4);
        add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: .02, fade: .024, life: 1, r: rnd(1.5, 3.5), c: i % 2 ? A() : "#ffffff" });
      }
    };
    // 불꽃놀이 한 발: 꼬리를 끌며 둥글게 퍼졌다가 처진다
    const firework = (x, y, col) => {
      if (calm) return;
      const n = 46, cols = [col || A(), "#ffffff", A()], v = rnd(5, 8);
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2 + rnd(-.05, .05), s = v * (i % 3 ? 1 : .6) * rnd(.86, 1.08);
        add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: .05, drag: .962, fade: rnd(.01, .015), life: 1, r: rnd(1.4, 2.6), tail: 3.4, c: cols[i % 3] });
      }
    };
    addEventListener("pointermove", e => {
      if (calm || e.pointerType === "touch") return;
      const t = performance.now(); if (t - last < 28) return; last = t;
      add({ x: e.clientX, y: e.clientY, vx: rnd(-.4, .4), vy: rnd(.3, .9), g: .02, fade: .024, life: 1, r: rnd(1, 2.5), c: Math.random() < .6 ? A() : "#ffffff" });
    });
    addEventListener("pointerdown", e => burst(e.clientX, e.clientY, 20));
    return { burst, firework };
  })();

  const centerBurst = (e, n) => { const r = rect(e); fx.burst(r.left + r.width / 2, r.top + r.height / 2, n); };
  const shake = (amp = 12, ms = 350) => { if (!calm) stage.animate([{ transform: "none" }, { transform: `translate(${-amp}px,${amp * .6}px)` }, { transform: `translate(${amp * .8}px,${-amp * .5}px)` }, { transform: `translate(${-amp * .4}px,${amp * .3}px)` }, { transform: "none" }], { duration: ms }); };
  const flash = (a = .35, ms = 420, col = "#fff") => { if (calm) return; const f = fxEl("", `inset:0;background:${col}`); f.animate([{ opacity: a }, { opacity: 0 }], { duration: ms, fill: "forwards" }).onfinish = () => f.remove(); };

  // 그림 한 장이 화면을 꽉 채우며 내리꽂힌다. 가장 잘 보일 때 돌아와서 그 뒤에서 장면을 바꿀 수 있다
  const slam = async src => {
    if (calm) return;
    await Promise.race([window.PIC.load(src), wait(1500)]);
    const d = div("slam", `background-image:url(${src})`, document.body);
    d.animate([{ transform: "scale(1.55)", opacity: 0, filter: "brightness(3)" }, { transform: "scale(1.02)", opacity: 1, filter: "brightness(2)", offset: .09 }, { transform: "translate(-1.6%,1%) scale(1.09)", offset: .13 }, { transform: "translate(1.2%,-.8%) scale(1.05)", offset: .17 }, { transform: "translate(-.6%,.4%) scale(1.06)", offset: .21 },
      { transform: "scale(1.06)", opacity: 1, filter: "brightness(1)", offset: .27 }, { transform: "scale(1.11)", opacity: 1, offset: .8 }, { transform: "scale(1.2)", opacity: 0, filter: "brightness(1.5)" }], { duration: 2100, easing: "linear", fill: "both" }).onfinish = () => d.remove();
    await wait(1050);
  };

  // 글자가 자리 잡는 순간: 빛 번쩍 + 불꽃
  const land = (c, t, n = 5) => later(() => {
    if (!c.isConnected) return;
    centerBurst(c, n);
    c.animate([{ textShadow: `0 0 14px ${A()}, 0 0 34px ${A()}`, filter: "brightness(1.8)" }, { textShadow: "0 0 0 transparent", filter: "brightness(1)" }], { duration: 650, easing: "ease-out" });
  }, t);
  // 등장이 끝나면 글자 위로 빛이 한 번 훑고 지나감
  const shine = (q, t) => later(() => {
    if (!q.isConnected) return;
    const box = div("shine", "", q), bar = div("", "", box);
    bar.animate([{ transform: "translateX(-120%) skewX(-20deg)" }, { transform: "translateX(400%) skewX(-20deg)" }], { duration: 900, easing: "ease-in-out", fill: "both" }).onfinish = () => box.remove();
  }, t);

  // ================= 배경 도구 =================
  const clock = () => {
    const a = [], b = [];
    return { after(fn, ms) { a.push(setTimeout(fn, ms)); }, every(fn, ms) { b.push(setInterval(fn, ms)); }, off() { a.forEach(x => clearTimeout(x)); b.forEach(x => clearInterval(x)); } };
  };
  // 화면 전체 캔버스. 그리기 함수는 (붓, 너비, 높이, 지난 초)를 받는다
  const film = (L, draw) => {
    const cv = document.createElement("canvas"); cv.className = "full"; L.appendChild(cv);
    const c = cv.getContext("2d"); let W = 0, H = 0, on = true, prev = performance.now();
    const size = () => { const k = Math.min(devicePixelRatio || 1, 1.5); W = innerWidth; H = innerHeight; cv.width = Math.round(W * k); cv.height = Math.round(H * k); c.setTransform(k, 0, 0, k, 0, 0); };
    size(); addEventListener("resize", size);
    const step = now => {
      if (!on) return;
      const dt = Math.min(.05, Math.max(0, (now - prev) / 1000)); prev = now;
      c.clearRect(0, 0, W, H); draw(c, W, H, dt);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    return () => { on = false; removeEventListener("resize", size); };
  };
  // 테두리만 있는 큰 글자가 줄마다 반대로 흘러감
  const rows = (L, base) => {
    const list = [];
    const fill = (el, t) => { const n = Math.max(1, Math.ceil(innerWidth * 1.1 / (cut(t).length * innerHeight * .05))); el.textContent = t.repeat(n * 2); };
    for (let r = 0; r < 6; r++) {
      const el = div("marq", `top:${r * 17 + 1}vh`, L);
      fill(el, base);
      el.animate([{ transform: "translateX(0)" }, { transform: "translateX(-50%)" }], { duration: rnd(18000, 30000), iterations: Infinity, direction: r % 2 ? "reverse" : "normal" });
      el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: r * 120, fill: "both" });
      list.push(el);
    }
    return t => list.forEach(el => fill(el, t || base));
  };
  // 전에 그려 둔 큰 그림을 배경에 깐다
  const photo = (L, name, dim, at = "50% 50%") => {
    const src = `assets/bg/${name}.webp`, d = div("photo", `background-image:url(${src});background-position:${at};opacity:0`, L);
    window.PIC.load(src).then(() => { d.animate([{ opacity: 0 }, { opacity: dim }], { duration: 900, fill: "forwards", easing: "ease-out" }); d.animate([{ transform: "scale(1.1)" }, { transform: "scale(1)" }], { duration: 9000, easing: "ease-out", fill: "both" }); });
  };
  // 작은 추랑이들이 아래쪽에 줄지어 선다. 앞줄 가운데부터 차고, 자리가 없으면 앞줄 하나와 바꾼다
  const mob = (L, names, per) => {
    per = per || (innerWidth < 700 ? [4, 5, 6] : [9, 11, 13]);
    const seats = [], lines = per.map((n, k) => {
      const w = Math.round(Math.min(innerHeight * [.17, .135, .11][k], innerWidth / n * 1.2));
      for (let i = 0; i < n; i++) seats.push({ k, w, x: (i + .5) / n * 100 + rnd(-1.4, 1.4), y: [-1, 7.5, 14][k] });
      return div("line", `z-index:${3 - k};filter:brightness(${[.96, .7, .48][k]})`, L);
    });
    seats.sort((a, b) => a.k - b.k || Math.abs(a.x - 50) - Math.abs(b.x - 50));
    let n = 0;
    const put = (name, fly, delay = 0) => {
      const s = n < seats.length ? seats[n] : seats[Math.floor(rnd(0, per[0]))]; n++;
      if (s.el) s.el.remove();
      const kid = s.el = div("kid", `${window.PIC.mini(name)};left:${s.x}%;bottom:${s.y}vh;width:${s.w}px;height:${s.w}px;margin-left:${-s.w / 2}px;animation-delay:${-rnd(0, 3)}s`, lines[s.k]);
      if (!fly) { kid.animate([{ translate: "0 115%" }, { translate: "0 -12%", offset: .7 }, { translate: "0 0" }], { duration: 620, delay, easing: "ease-out", fill: "backwards" }); return; }
      // 새로 온 추랑이는 옆에서 깡충깡충 뛰어 들어와 이름표를 띄운다
      const from = s.x < 50 ? -s.x - 14 : 114 - s.x, step = 12, run = [];
      for (let i = 0; i <= step; i++) run.push({ translate: `${(from * (1 - i / step)).toFixed(1)}vw ${i % 2 ? -36 : 0}%` });
      kid.classList.add("act"); kid.animate(run, { duration: 1500 }).onfinish = () => setTimeout(() => kid.classList.remove("act"), 1100);
      const tag = div("nametag", `left:clamp(80px,${s.x}%,calc(100% - 80px));bottom:calc(${s.y}vh + ${s.w}px)`, L); tag.textContent = name;
      tag.animate([{ opacity: 0, transform: "translateX(-50%) scale(.4)" }, { opacity: 1, transform: "translateX(-50%) scale(1)", offset: .08 }, { opacity: 1, transform: "translateX(-50%) scale(1)", offset: .88 }, { opacity: 0, transform: "translateX(-50%) translateY(-10px)" }], { duration: 3600, delay: 1350, fill: "both" }).onfinish = () => tag.remove();
    };
    names.slice(0, seats.length).forEach((name, i) => put(name, false, 250 + i * 45));
    const hop = () => {
      const up = seats.filter(s => s.el); if (!up.length || document.hidden) return;
      const e = pick(up).el; e.classList.add("act"); setTimeout(() => e.classList.remove("act"), 760);
      e.animate([{ translate: "0 0" }, { translate: "0 -17%", offset: .4 }, { translate: "0 0", offset: .8 }, { translate: "0 0" }], { duration: 480, easing: "ease-out" });
    };
    return { put, hop };
  };
  // 봉투 그림 여덟 장 (0 봉인됨, 2 인장이 뜯김, 4 열림, 7 편지가 올라옴)
  const envelope = (f, life) => {
    const w = Math.min(470, innerWidth * .92, innerHeight * .68), e = tmp(fxEl("env", `left:50%;top:50%;width:${w}px;height:${w}px;margin:${-w / 2}px 0 0 ${-w / 2}px`), life);
    e.show = k => { e.style.backgroundPosition = `${k % 4 * 100 / 3}% ${(k >> 2) * 100}%`; }; e.show(f);
    return e;
  };
  // 산 능선 세 겹. 큰 봉우리 사이를 잘게 쪼개 자연스러운 산으로 만든다
  const PEAKS = [
    [[0, 420], [120, 330], [230, 390], [360, 270], [470, 370], [600, 300], [720, 380], [850, 280], [1000, 360]],
    [[0, 470], [150, 400], [280, 450], [420, 375], [560, 450], [700, 395], [840, 460], [1000, 410]],
    [[0, 525], [200, 480], [380, 522], [560, 470], [760, 515], [1000, 478]],
  ];
  const TONE = { dawn: ["#5a659c", "#333c6c", "#0e1330"], night: ["#2b3268", "#191e45", "#080a1b"], gold: ["#9a6444", "#55302c", "#1b0d13"] };
  const mix = (a, b, t) => "#" + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");
  const rough = (pts, seed, amp) => {
    let s = seed; const r = () => { s = s * 16807 % 2147483647; return s / 2147483647 - .5; };
    for (let i = 0; i < 6; i++) r();
    let p = pts;
    for (let d = 0, a = amp; d < 4; d++, a *= .5) {
      const n = [p[0]];
      for (let i = 1; i < p.length; i++) n.push([(p[i - 1][0] + p[i][0]) / 2, (p[i - 1][1] + p[i][1]) / 2 + r() * a], p[i]);
      p = n;
    }
    return p;
  };
  const skyTop = () => 600 - innerHeight / Math.max(innerWidth / 1000, innerHeight / 600);
  const ridge = (L, o) => {
    const tall = innerHeight > innerWidth, acc = A(), id = "r" + Math.random().toString(36).slice(2, 8);
    const s = svg("svg", { viewBox: "0 0 1000 600", preserveAspectRatio: "xMidYMax slice", class: "full" }, L), defs = svg("defs", {}, s);
    for (let i = 0; i < (o.stars || 0); i++) svg("circle", { cx: rnd(0, 1000), cy: rnd(0, 270), r: rnd(.6, 1.6), fill: "#fff" }, s)
      .animate([{ opacity: 0 }, { opacity: rnd(.25, .7) }], { duration: rnd(1500, 3200), delay: rnd(0, 1500), direction: "alternate", iterations: Infinity, easing: "ease-in-out", fill: "both" });
    const lines = PEAKS.map((p, i) => rough(p, 11 + i * 37, 36 - i * 8));
    let lift = null;
    if (o.sun) {
      const x = o.sun.x || (tall ? 470 : 700);
      const far = lines[0], k = far.findIndex(p => p[0] >= x), y = o.sun.y || far[k][1] + 18, r = o.sun.r || 46;
      const halo = svg("radialGradient", { id: id + "h" }, defs), face = svg("radialGradient", { id: id + "f", cx: .4, cy: .35 }, defs);
      [[0, .75], [.22, .3], [.55, .1], [1, 0]].forEach(([at, op]) => svg("stop", { offset: at, "stop-color": acc, "stop-opacity": op }, halo));
      svg("stop", { offset: 0, "stop-color": "#fffaf0" }, face); svg("stop", { offset: 1, "stop-color": acc }, face);
      const up = svg("g", {}, s); lift = svg("g", { class: "sunlift" }, up);
      svg("circle", { cx: x, cy: y, r: r * 5.8, fill: `url(#${id}h)`, opacity: o.sun.halo || 1 }, lift);
      svg("circle", { cx: x, cy: y, r, fill: `url(#${id}f)`, opacity: o.sun.o || .92 }, lift);
      up.animate([{ transform: `translateY(${o.sun.from || 260}px)`, opacity: .2 }, { transform: "translateY(0px)", opacity: 1 }], { duration: o.sun.dur || 2600, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" });
    }
    lines.forEach((pts, i) => {
      const g = svg("linearGradient", { id: id + i, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
      svg("stop", { offset: 0, "stop-color": TONE[o.tone][i] }, g);
      svg("stop", i < 2 ? { offset: .8, "stop-color": mix(TONE[o.tone][i], acc, o.mist || .2) } : { offset: 1, "stop-color": "#03040c" }, g);
      const d = `M-20 640 L-20 ${pts[0][1]} L` + pts.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" L") + ` L1020 ${pts[pts.length - 1][1]} L1020 640Z`;
      svg("path", { d, fill: `url(#${id}${i})`, stroke: acc, "stroke-opacity": i < 2 ? .22 : .1, "stroke-width": 1 }, s)
        .animate([{ transform: "translateY(320px)" }, { transform: "none" }], { duration: 1500 + i * 300, delay: i * 200, easing: OUT, fill: "both" });
    });
    return { lift(n) { if (lift) lift.style.transform = `translateY(${-n}px)`; } };
  };

  // ================= 배경 연출 =================
  // (층, 덧붙임)을 받는다. off는 치우기, on(일, 값)은 커서·글자·제출에 대한 반응이고 기다릴 시간(ms)을 돌려줄 수 있다
  const BG = {
    // 아래에 모인 추랑이들한테서 새해 인사가 말풍선으로 올라옴
    intro(L) {
      const T = clock(), M = mob(L, [...window.WORDS.extras.name].sort(() => Math.random() - .5), innerWidth < 700 ? [5] : [11]), msgs = ["새해 복 많이 받으세요", "올해는 진짜다", "작심삼일 또 하면 되지", "ㅋㅋㅋㅋㅋ", "내년엔 일찍 자야지", "떡국 두 그릇 먹는다", "벌써 연말이라고?", "헬스장 등록했다", "다짐 적으러 옴", "나부터 적는다"];
      let i = Math.floor(rnd(0, msgs.length));
      T.every(() => {
        if (document.hidden) return;
        i = (i + 1 + Math.floor(rnd(0, 3))) % msgs.length;
        const b = div("bubble", `left:${rnd(3, innerWidth < 700 ? 46 : 82)}vw`, L);
        b.textContent = msgs[i];
        b.animate([{ transform: "translateY(0) scale(.6)", opacity: 0 }, { transform: "translateY(-40px) scale(1)", opacity: .6, offset: .12 }, { transform: `translateY(-${innerHeight * .95}px)`, opacity: 0 }],
          { duration: rnd(7000, 10000), easing: "ease-out" }).onfinish = () => b.remove();
      }, 600);
      T.every(M.hop, 900);
      return { off: T.off };
    },
    // 가지가 갈라지며 끝마다 불이 켜짐
    gate(L) {
      const s = svg("svg", { viewBox: "0 0 1000 600", preserveAspectRatio: "xMidYMax slice", class: "full" }, L);
      const g = svg("g", { fill: "none", stroke: A(), "stroke-linecap": "round", opacity: .45 }, s);
      const grow = (x, y, ang, len, depth, delay) => {
        const x2 = x + Math.sin(ang) * len, y2 = y - Math.cos(ang) * len;
        drawPath(svg("path", { d: `M${x} ${y} Q ${x + Math.sin(ang) * len * .5 + rnd(-25, 25)} ${y - Math.cos(ang) * len * .5} ${x2} ${y2}`, "stroke-width": Math.max(1, 5 - depth) }, g), 480, delay);
        if (depth === 4) {
          const c = svg("circle", { cx: x2, cy: y2, r: 4.5, fill: A(), stroke: "none" }, g);
          c.style.transformBox = "fill-box"; c.style.transformOrigin = "center";
          c.animate([{ opacity: 0, transform: "scale(0)" }, { opacity: 1, transform: "scale(1.6)", offset: .6 }, { opacity: 1, transform: "scale(1)" }], { duration: 450, delay: delay + 450, fill: "both" });
          return;
        }
        for (let k = 0; k < 2; k++) grow(x2, y2, ang + (k ? 1 : -1) * (depth ? .42 : .62) + rnd(-.1, .1), len * .74, depth + 1, delay + 430);
      };
      grow(500, 600, 0, 130, 0, 100);
    },
    // 이름이 줄마다 반대로 흘러가고, 이름을 치면 그 이름으로 바뀜
    name(L, o) {
      const set = rows(L, o.words ? o.words.slice(0, 40).join(" · ") + " · " : "지나가던추랑이 · 첫눈추랑이 · 잠수중인추랑이 · 새벽반추랑이 · 귤까는추랑이 · 처음온추랑이 · ");
      return { on(t, v) { if (t === "type") set(v.trim() && v.trim() + " · "); } };
    },
    game(L) { rows(L, "ACTION · PUZZLE · MYSTERY · SURVIVAL · TYCOON · RACING · "); },
    wish(L, o) { rows(L, (o.words && o.words.length ? o.words.slice(0, 30) : ["보고 싶은 방송"]).join(" · ") + " · "); },
    // 1년이 한 바퀴인 시계: 테두리가 오늘까지 차오르고 바늘이 오늘을 가리킴
    year(L) {
      const s = svg("svg", { viewBox: "0 0 200 200", class: "clock" }, L), acc = A();
      drawPath(svg("circle", { cx: 100, cy: 100, r: 96, fill: "none", stroke: "rgba(255,255,255,.14)", "stroke-width": 1.2 }, s), 1200);
      for (let i = 0; i < 60; i++) {
        const a = i * 6 * Math.PI / 180, r1 = i % 5 ? 90 : 83;
        svg("line", { x1: 100 + Math.sin(a) * r1, y1: 100 - Math.cos(a) * r1, x2: 100 + Math.sin(a) * 94, y2: 100 - Math.cos(a) * 94, stroke: "rgba(255,255,255,.22)", "stroke-width": i % 5 ? .6 : 1.6 }, s)
          .animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, delay: i * 20, fill: "both" });
      }
      for (let m = 0; m < 12; m++) {
        const a = m * 30 * Math.PI / 180, t = svg("text", { x: 100 + Math.sin(a) * 75, y: 102 - Math.cos(a) * 75, "text-anchor": "middle", "font-size": 5.4, "font-weight": 600, fill: "rgba(255,255,255,.32)" }, s);
        t.textContent = `${m + 1}월`;
        t.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 300 + m * 100, fill: "both" });
      }
      const from = Date.UTC(2025, 11, 31, 15), f = Math.min(.9995, Math.max(.01, (Date.now() - from) / (Date.UTC(2026, 11, 31, 15) - from))), e = f * Math.PI * 2;
      drawPath(svg("path", { d: `M100 4 A96 96 0 ${f > .5 ? 1 : 0} 1 ${100 + Math.sin(e) * 96} ${100 - Math.cos(e) * 96}`, fill: "none", stroke: acc, "stroke-width": 1.6, opacity: .55 }, s), 1900, 200);
      const hand = (len, w, col) => { const h = svg("line", { x1: 100, y1: 108, x2: 100, y2: 100 - len, stroke: col, "stroke-width": w, "stroke-linecap": "round" }, s); h.style.transformOrigin = "100px 100px"; return h; };
      hand(64, 2, "rgba(255,255,255,.32)").animate([{ transform: "rotate(0deg)" }, { transform: `rotate(${f * 360}deg)` }], { duration: 1900, delay: 200, easing: "ease-in-out", fill: "both" });
      hand(82, .8, acc).animate([{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], { duration: 60000, delay: -(Date.now() % 60000), iterations: Infinity, easing: "steps(60)" });
      svg("circle", { cx: 100, cy: 100, r: 2.6, fill: acc }, s);
    },
    // 속도선이 옆으로 질주. 답을 내면 한 번 더 빨라져 두고 온 것을 뒤로 보냄
    leave(L) {
      const acc = A(); let v = 1;
      const lines = [...Array(innerWidth < 700 ? 40 : 80)].map(() => ({ x: rnd(0, innerWidth), y: rnd(0, innerHeight), l: rnd(60, 320), v: rnd(600, 1800), a: rnd(.05, .3), acc: Math.random() < .25 }));
      const off = film(L, (c, W, H, dt) => {
        for (const p of lines) {
          const h = .5 + p.a * 2.6, l = p.l * (1 + (v - 1) * .4);
          c.globalAlpha = p.a; c.fillStyle = p.acc ? acc : "#fff";
          c.beginPath(); c.moveTo(p.x, p.y - h); c.lineTo(p.x + l, p.y); c.lineTo(p.x, p.y + h); c.fill();
          p.x -= p.v * v * dt;
          if (p.x + l < 0) { p.x = W + rnd(0, 200); p.y = rnd(0, H); }
        }
      });
      return { off, on(t) { if (t === "send") { v = 3; return 460; } } };
    },
    // 능선 사이로 해가 걸려 있고, 다짐을 적는 만큼 올라옴
    vow(L, o) {
      const T = clock(), R = ridge(L, { tone: "dawn", stars: 26, sun: {} });
      if (o.read) T.after(() => R.lift(150), 1500);
      return { off: T.off, on(t, v) { if (t === "type") R.lift(Math.min(110, cut(v.trim()).length * 6)); if (t === "send") { R.lift(150); return 700; } } };
    },
    // 심전도가 흐르고, 보기에 따라 맥이 달라짐
    heart(L, o) {
      const acc = A(), glow = div("pulse", "", L);
      const G = [[.18, .022, .12], [.27, .012, -.14], [.30, .015, 1], [.34, .014, -.28], [.52, .04, .26]];
      const wave = p => G.reduce((s, [m, w, a]) => s + a * Math.exp(-((p - m) ** 2) / (2 * w * w)), 0);
      const MODE = [[1.25, 150, 0], [1, 104, .02], [.75, 132, .24], [.05, 46, .01]], REST = [.85, 72, 0];
      let want = MODE[o.pick] || REST, held = want, amp = REST[0], bpm = REST[1], jit = 0, ph = 0, carry = 0, big = 1; const buf = [];
      const off = film(L, (c, W, H, dt) => {
        const k = Math.min(1, dt * 7), step = 2, speed = 300;
        amp += (want[0] * big - amp) * k; bpm += (want[1] - bpm) * k; jit += (want[2] - jit) * k;
        carry += speed * dt;
        while (carry >= step) {
          carry -= step; const was = ph; ph += bpm / 60 * step / speed;
          if (was < .3 && ph >= .3) glow.animate([{ opacity: Math.min(1, amp) * .7 }, { opacity: 0 }], { duration: 520, easing: "ease-out" });
          if (ph >= 1) ph -= 1;
          buf.push(wave(ph) * amp + (Math.random() - .5) * jit);
        }
        const n = Math.ceil(W / step) + 2; if (buf.length > n) buf.splice(0, buf.length - n);
        const y0 = H * .82, h = H * .17, g = c.createLinearGradient(0, 0, W, 0);
        g.addColorStop(0, acc + "00"); g.addColorStop(.35, acc + "66"); g.addColorStop(1, acc + "cc");
        c.strokeStyle = g; c.lineWidth = 2.4; c.lineJoin = "round"; c.beginPath();
        for (let i = 0; i < buf.length; i++) { const x = W - (buf.length - 1 - i) * step - carry, y = y0 - buf[i] * h; if (i) c.lineTo(x, y); else c.moveTo(x, y); }
        c.stroke();
      });
      return { off, on(t, v) {
        if (t === "hover") want = MODE[v] || held;
        if (t === "pick") { want = held = MODE[v]; big = 1.2; return 950; }
      } };
    },
    // 2027년 달력에 하루씩 가위표. 가만히 두면 3일에서 멈춤
    days(L, o) {
      const T = clock(), acc = A(), s = svg("svg", { viewBox: "0 0 700 640", class: "cal" }, L);
      let g = null, seq = [];
      const month = (m, upto, gap, delay) => {
        if (g) g.remove();
        g = svg("g", {}, s);
        const head = svg("text", { x: 4, y: 44, "font-size": 46, "font-weight": 900, fill: "rgba(255,255,255,.2)" }, g); head.textContent = `${m + 1}월`;
        const first = new Date(2027, m, 1).getDay(), last = new Date(2027, m + 1, 0).getDate();
        for (let d = 1; d <= last; d++) {
          const k = first + d - 1, x = (k % 7) * 100, y = 66 + Math.floor(k / 7) * 95;
          svg("rect", { x: x + 4, y: y + 4, width: 92, height: 87, rx: 8, fill: "none", stroke: "rgba(255,255,255,.1)" }, g);
          svg("text", { x: x + 15, y: y + 30, "font-size": 20, fill: "rgba(255,255,255,.28)" }, g).textContent = d;
          if (d <= upto) {
            const p = svg("path", { d: `M${x + 28} ${y + 26} Q ${x + 48} ${y + 46} ${x + 76} ${y + 76} M${x + 75} ${y + 25} Q ${x + 54} ${y + 48} ${x + 27} ${y + 77}`, fill: "none", stroke: acc, "stroke-width": 5, "stroke-linecap": "round", opacity: .55 }, g);
            if (gap) { drawPath(p, 170, delay + (d - 1) * gap); p.animate([{ visibility: "hidden" }, { visibility: "visible" }], { duration: 1, delay: delay + (d - 1) * gap, fill: "both" }); }
          }
        }
        return (d) => { const k = first + d - 1; return [(k % 7) * 100, 66 + Math.floor(k / 7) * 95]; };
      };
      const play = v => {
        seq.forEach(x => clearTimeout(x)); seq = [];
        if (v === 1) return month(0, 31, 22, 0);
        if (v === 2 || v === 3) {
          const end = v === 2 ? 3 : 11, each = v === 2 ? 170 : 75;
          for (let m = 0; m <= end; m++) seq.push(setTimeout(() => m < end || v === 3 ? month(m, 31, 0, 0) : month(m, 5, 70, 0), m * each));
          return;
        }
        return month(0, 3, 90, 0);
      };
      if (o.pick != null) { month(0, 0, 0, 0); T.after(() => play(o.pick), 1900); }
      else {
        const at = month(0, 3, 520, 2300)(4), t = svg("text", { x: at[0] + 12, y: at[1] + 66, "font-size": 30, fill: acc, opacity: .75, class: "hand" }, g);
        t.textContent = "4일부터는 기록이 없다";
        t.animate([{ opacity: 0 }, { opacity: .75 }], { duration: 700, delay: 4600, fill: "both" });
      }
      return { off() { T.off(); seq.forEach(x => clearTimeout(x)); }, on(t, v) {
        if (t === "hover" && v >= 0) play(v);
        if (t === "pick") { play(v); return 1100; }
      } };
    },
    // 게임오버 화면: 주사선, 붉은 번쩍임, 깨지는 글자
    fine(L) {
      const T = clock();
      div("vignette", "", L);
      const go = div("gameover", "", L); go.textContent = "GAME OVER";
      div("scan", "", L);
      T.every(() => {
        go.animate([{ transform: "translate(-50%,-50%)", opacity: .08 },
          { transform: `translate(calc(-50% + ${rnd(-30, 30)}px),-50%) skewX(${rnd(-20, 20)}deg)`, opacity: .28, textShadow: "8px 0 #ff2a4a,-8px 0 #2affea" },
          { transform: "translate(-50%,-50%)", opacity: .08 }], { duration: 200 });
        if (Math.random() < .4) L.animate([{ backgroundColor: "rgba(255,0,40,.12)" }, { backgroundColor: "rgba(255,0,40,0)" }], { duration: 280 });
      }, 1100);
      return { off: T.off };
    },
    // 1월부터 12월까지 이어지는 길이 그려지고 끝에 목적지가 찍힘
    deal(L) {
      const acc = A(), s = svg("svg", { viewBox: "0 0 1000 600", preserveAspectRatio: "xMidYMid slice", class: "full" }, L), id = "m" + Math.random().toString(36).slice(2, 8);
      const D = "M40 560 C 180 480, 120 380, 280 400 S 430 530, 520 430 S 600 210, 760 260 S 880 130, 930 80";
      const m = svg("mask", { id }, svg("defs", {}, s));
      drawPath(svg("path", { d: D, fill: "none", stroke: "#fff", "stroke-width": 14 }, m), 2600, 300, "linear");
      const road = svg("path", { d: D, fill: "none", stroke: acc, "stroke-width": 3, "stroke-dasharray": "2 12", "stroke-linecap": "round", opacity: .55, mask: `url(#${id})` }, s), len = road.getTotalLength();
      for (let k = 0; k < 12; k++) {
        const p = road.getPointAtLength(len * k / 11), g = svg("g", { opacity: .5 }, s);
        svg("circle", { cx: p.x, cy: p.y, r: 5, fill: acc }, g);
        const t = svg("text", { x: p.x, y: p.y - 14, "text-anchor": "middle", "font-size": 14, "font-weight": 600, fill: acc }, g); t.textContent = `${k + 1}월`;
        g.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: .5, transform: "none" }], { duration: 300, delay: 300 + 2600 * k / 11, fill: "both", easing: OUT });
      }
      const x = svg("path", { d: "M916 50 L944 78 M944 50 L916 78", stroke: acc, "stroke-width": 7, "stroke-linecap": "round", fill: "none" }, s);
      x.style.transformBox = "fill-box"; x.style.transformOrigin = "center";
      x.animate([{ transform: "scale(3)", opacity: 0 }, { transform: "scale(1)", opacity: .8 }], { duration: 380, delay: 2950, easing: HIT, fill: "both" });
    },
    // 무대 조명이 모이고, 카메라 화면 테두리에 녹화 시간이 흐름
    live(L) {
      const T = clock();
      div("floor", "", L);
      [-1, 1].forEach(side => {
        const b = div("beam", side < 0 ? "left:6vw" : "right:6vw", L);
        b.animate([{ transform: `rotate(${-side * 35}deg)`, opacity: 0 }, { transform: `rotate(${side * 32}deg)`, opacity: 1, offset: .55 }, { transform: `rotate(${side * 24}deg)`, opacity: 1 }], { duration: 1300, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" })
          .finished.then(() => b.isConnected && b.animate([{ transform: `rotate(${side * 24}deg)` }, { transform: `rotate(${side * 19}deg)` }], { duration: 2600, iterations: Infinity, direction: "alternate", easing: "ease-in-out" })).catch(() => {});
      });
      const f = div("finder", "", L); f.innerHTML = "<i></i><i></i><i></i><i></i><span><b></b>REC <em>00:00</em></span>";
      f.animate([{ opacity: 0, transform: "scale(1.08)" }, { opacity: .55, transform: "none" }], { duration: 900, delay: 1500, easing: OUT, fill: "both" });
      let n = 0; T.every(() => { n++; f.querySelector("em").textContent = `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`; }, 1000);
      return { off: T.off };
    },
    // 공책 줄이 그어지고 여백에 손글씨가 하나씩 적힘
    note(L, o) {
      const gap = 46;
      for (let i = 1; i < Math.ceil(innerHeight / gap); i++)
        div("rule-line", `top:${i * gap}px`, L).animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 650, delay: i * 55, easing: "ease-out", fill: "both" });
      div("margin-line", "", L).animate([{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }], { duration: 900, delay: 150, easing: "ease-out", fill: "both" });
      if (innerWidth < 900 || o.read) return;
      (o.notes || ["밥은 먹었어?", "올해도 고마웠어", "새해 복 많이 받아", "내년에도 여기 있을게", "벌써 1월 1일이네"]).forEach((t, i) => {
        const d = div("note", `left:${i % 2 ? 72 + rnd(0, 6) : 11 + rnd(0, 4)}vw;top:${10 + i * 17}vh;transform:rotate(${rnd(-4, 3)}deg)`, L);
        d.textContent = t;
        d.animate([{ clipPath: "inset(-20% 100% -20% 0)" }, { clipPath: "inset(-20% 0 -20% 0)" }], { duration: t.length * 90, delay: 2200 + i * 650, easing: "linear", fill: "both" });
      });
    },
    // 모눈종이. 봉인하면 도장 자국이 화면 가운데에 쾅 찍힘
    seal(L) {
      div("grid", "", L).animate([{ opacity: 0, transform: "scale(1.15)" }, { opacity: 1, transform: "none" }], { duration: 1200, easing: "ease-out", fill: "both" });
      return { on(t) {
        if (t !== "send") return;
        setTimeout(() => {
          shake(14, 340); flash(.3, 360);
          const ring = tmp(fxEl("stampring", ""), 2600); ring.innerHTML = "<span>봉인</span>";
          ring.animate([{ transform: "translate(-50%,-50%) scale(1.5) rotate(-20deg)", opacity: 0 }, { transform: "translate(-50%,-50%) scale(.96) rotate(-12deg)", opacity: 1, offset: .08 }, { transform: "translate(-50%,-50%) scale(1) rotate(-12deg)", opacity: 1, offset: .14 }, { transform: "translate(-50%,-50%) scale(1) rotate(-12deg)", opacity: 1, offset: .82 }, { transform: "translate(-50%,-50%) scale(1.04) rotate(-12deg)", opacity: 0 }], { duration: 2500, fill: "both", easing: "ease-out" });
        }, 330);
        return 1300;
      } };
    },
    done(L) { ridge(L, { tone: "night", stars: 60, mist: .1 }); },
    // 맡아 둔 다짐 하나에 추랑이 하나. 새로 도착하면 옆에서 뛰어 들어와 섬
    home(L, o) {
      ridge(L, { tone: "night", stars: 46, mist: .1 });
      if (!o.names) return;
      const T = clock(), M = mob(L, o.names);
      T.every(M.hop, 1200);
      return { off: T.off, on(t, v) { if (t === "arrive") M.put(v.name, v.fly); } };
    },
    // 옥상에서 첫 해를 맞고 불꽃놀이가 이어짐
    open(L) {
      const T = clock(), cols = ["#ffd06a", "#ff9aa8", "#8fcaff", "#9fe0a8", "#ffb3d9"];
      photo(L, "dawn", 1, innerHeight > innerWidth ? "84% 50%" : "50% 50%");
      T.every(() => { if (!document.hidden) fx.firework(rnd(.1, .9) * innerWidth, rnd(.1, .42) * innerHeight, pick(cols)); }, 900);
      return { off: T.off };
    },
    wall(L) { photo(L, "dawn", .42, innerHeight > innerWidth ? "84% 50%" : "50% 50%"); },
    // 응원봉을 든 추랑이들이 가득 모인 광장
    crowd(L) { photo(L, "many", .72); },
    // 붉은 막이 열리고 조명이 자리를 찾음
    stars(L) {
      div("floor", "", L);
      div("spot", "", L).animate([{ left: "18%", top: "30%", opacity: 0 }, { left: "76%", top: "26%", opacity: 1, offset: .35 }, { left: "30%", top: "62%", offset: .68 }, { left: "50%", top: "46%", opacity: 1 }], { duration: 2100, delay: 700, easing: "ease-in-out", fill: "both" });
      ["l", "r"].forEach(s => div("curtain " + s, "", L).animate([{ transform: "translateX(0)" }, { transform: `translateX(${s === "l" ? "-100%" : "100%"})` }], { duration: 1300, delay: 200, easing: "cubic-bezier(.7,0,.2,1)", fill: "both" }));
    },
  };

  // ================= 글자 등장 =================
  // 각 함수는 (글, 글자들, 덧붙임)을 받아 연출을 시작하고, 입력칸이 나와도 되는 시각(ms)을 돌려준다
  const SLOT = {
    name: { words: ["지나가던추랑이", "첫눈추랑이", "잠수중인추랑이", "새벽반추랑이", "귤까는추랑이", "처음온추랑이", "눈팅만하는추랑이"], last: "당신은?" },
    game: { words: ["ACTION", "PUZZLE", "MYSTERY", "SURVIVAL", "TYCOON", "RACING", "RPG", "SPORTS", "HORROR"], last: "GAME" },
  };
  const PEN = '<svg viewBox="0 0 64 64" width="54" height="54"><path d="M4 60 L12 40 L42 10 Q48 5 54 10 Q59 16 54 22 L24 52 Z" fill="#20263f" stroke="#ffd27a" stroke-width="2.4" stroke-linejoin="round"/><path d="M4 60 L12 40 L24 52 Z" fill="#ffd27a"/><path d="M4 60 L15 49" stroke="#20263f" stroke-width="1.8"/><circle cx="16.4" cy="47.6" r="2" fill="#20263f"/><path d="M38 14 L50 26" stroke="#ffd27a" stroke-width="2.4"/></svg>';

  const TEXT_IN = {
    // 조용히 초점이 맞음 (메뉴 화면용, 짧게)
    soft(q, chs) {
      chs.forEach((c, i) => c.animate([{ opacity: 0, transform: "translateY(14px)", filter: "blur(8px)" }, { opacity: 1, transform: "none", filter: "blur(0)" }], { duration: 620, delay: 80 + i * 28, easing: OUT, fill: "both" }));
      return 80 + Math.min(40, chs.length) * 28 + 280;
    },
    // [첫 화면] 채팅 말풍선이 사방에서 날아와 글자가 된다
    type(q, chs) {
      const rs = chs.map(rect), icons = ["새", "해", "복", "ㅋ", "♥", "2", "0", "2", "7"];
      chs.forEach((c, i) => {
        const r = rs[i], sx = Math.random() < .5 ? -80 : innerWidth + 80, sy = rnd(0, innerHeight), d = 200 + i * 45;
        const g = tmp(fxEl("chatdot", ""), d + 900); g.textContent = icons[i % icons.length];
        g.animate([{ transform: `translate(${sx}px,${sy}px) scale(1.2)`, opacity: 0 }, { opacity: 1, offset: .2 }, { transform: `translate(${r.left + r.width / 2 - 14}px,${r.top + r.height / 2 - 12}px) scale(.4)`, opacity: .9 }], { duration: 700, delay: d, easing: "cubic-bezier(.5,0,.3,1)", fill: "both" });
        c.animate([{ opacity: 0, transform: "scale(2.4)" }, { opacity: 1, transform: "none" }], { duration: 320, delay: d + 650, easing: POP, fill: "both" });
        land(c, d + 680, 3);
      });
      return 200 + chs.length * 45 + 900;
    },
    // [갈림길] 문장이 두 갈래로 갈라졌다가 하나로 합쳐짐
    branch(q) {
      const r = rect(q);
      [-1, 0, 1].forEach(s => {
        const w = tmp(fxEl("qtext", `left:${r.left}px;top:${r.top}px;width:${r.width}px;text-align:center`), 2000); w.innerHTML = q.innerHTML;
        w.animate([{ transform: `translate(${s * 34}vw,${s ? s * 12 : -14}vh) scale(.85)`, opacity: 0 }, { opacity: .55, offset: .4 }, { transform: "none", opacity: 0 }], { duration: 1300, delay: 100, easing: INOUT, fill: "both" });
      });
      q.animate([{ opacity: 0 }, { opacity: 0, offset: .8 }, { opacity: 1 }], { duration: 1500, delay: 100, fill: "both" });
      later(() => { flash(.2, 400); centerBurst(q, 36); }, 1360);
      return 1750;
    },
    // [이름·게임] 슬롯처럼 돌다 멈추면 글자가 쾅쾅 박힘
    slot(q, chs, o) {
      const set = o.words && o.words.length ? { words: o.words, last: o.last || o.words[0] } : SLOT[curKey] || SLOT.name;
      const long = Math.max(...set.words.map(w => cut(w).length), cut(set.last).length), w = tmp(big(`min(11vw,${(86 / long).toFixed(2)}vw)`), 3200);
      const total = 1500; let t = 0, gap = 45;
      const spin = () => {
        if (t >= total) {
          w.style.filter = "none"; w.textContent = set.last;
          w.animate([{ transform: "translateY(-50%) scale(1.35)" }, { transform: "translateY(-50%) scale(1)" }], { duration: 300, easing: POP });
          flash(.3); shake(8, 300);
          w.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, delay: 450, fill: "forwards" });
          return;
        }
        w.textContent = pick(set.words); w.style.filter = `blur(${Math.max(0, (1 - t / total) * 6)}px)`;
        t += gap; gap *= 1.13; later(spin, gap);
      };
      spin();
      chs.forEach((c, i) => {
        const d = total + 600 + i * 55;
        c.animate([{ opacity: 0, transform: "translateY(-50px) scale(1.8)" }, { opacity: 1, transform: "none" }], { duration: 380, delay: d, easing: POP, fill: "both" });
        land(c, d + 200, 4);
      });
      return total + 600 + chs.length * 55 + 450;
    },
    // [2026년] 날짜가 1월 1일부터 12월 31일까지 넘어가고 시곗바늘이 한 바퀴 돌며 글자를 드러냄
    flip(q) {
      const w = tmp(big("13vw", "font-variant-numeric:tabular-nums;"), 2600), from = Date.UTC(2026, 0, 1); let d = 0;
      const step = () => {
        const t = new Date(from + Math.min(364, d) * 864e5); w.textContent = `${t.getUTCMonth() + 1}월 ${t.getUTCDate()}일`;
        if (d >= 364) { flash(.25, 300); w.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, delay: 200, fill: "forwards" }); return; }
        d += Math.round(rnd(9, 17)); later(step, 45);
      };
      step();
      q.classList.add("sweep");
      q.animate([{ "--a": "0deg" }, { "--a": "361deg" }], { duration: 1300, delay: 1500, easing: "linear", fill: "both" });
      later(() => q.classList.remove("sweep"), 2850);
      return 2850;
    },
    // [두고 갈 것] 2026년 막차가 불 켜진 창을 달고 지나간 자리에 글자가 남음
    train(q, chs) {
      const r = rect(q), rs = chs.map(rect), W = innerWidth, H = Math.max(120, Math.min(r.height + 76, innerHeight * .42));
      const n = Math.ceil(W * .9 / 150), len = n * 150 + 60, dur = 1700, d0 = 250, span = W + len + 80;
      const t = tmp(fxEl("train", `left:0;top:${r.top + r.height / 2 - H / 2}px;width:${len}px;height:${H}px`), d0 + dur + 100);
      t.innerHTML = "<i></i>".repeat(n);
      t.animate([{ transform: `translateX(${-len - 40}px)` }, { transform: `translateX(${W + 40}px)` }], { duration: dur, delay: d0, easing: "linear", fill: "both" });
      later(() => shake(3, 900), d0 + 300);
      chs.forEach((c, i) => {
        const x = rs[i].left + rs[i].width / 2, d = d0 + (x + len + 40) / span * dur;
        c.animate([{ opacity: 0, transform: "translateX(46px) skewX(-18deg)" }, { opacity: 1, transform: "none" }], { duration: 420, delay: d, easing: OUT, fill: "both" });
        if (i % 3 === 0) land(c, d + 160, 3);
      });
      return d0 + dur + 300;
    },
    // [다짐] 새벽 빛줄기가 지나가는 자리마다 안개 속 글자가 선명해짐
    rise(q, chs) {
      const r = rect(q), rs = chs.map(rect), dur = 1400, d0 = 400;
      const bar = tmp(fxEl("", `left:0;top:${r.top - 30}px;width:140px;height:${r.height + 60}px;background:linear-gradient(90deg,transparent,${A()}66,#fff8,${A()}66,transparent);mix-blend-mode:screen;filter:blur(6px)`), 2200);
      bar.animate([{ transform: `translateX(${r.left - 160}px)`, opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: 1, offset: .85 }, { transform: `translateX(${r.right + 40}px)`, opacity: 0 }], { duration: dur, delay: d0, easing: "linear", fill: "both" });
      chs.forEach((c, i) => {
        const f = Math.min(1, Math.max(0, (rs[i].left + rs[i].width / 2 - r.left) / r.width));
        c.animate([{ opacity: 0, transform: "translateY(40px)", filter: "blur(20px)" }, { opacity: 1, transform: "none", filter: "blur(0)" }], { duration: 900, delay: d0 + f * dur, easing: OUT, fill: "both" });
      });
      return d0 + dur + 500;
    },
    // [진심] 심전도가 화면을 가로지르고 맥이 뛸 때마다 글자가 튀어 오름
    beat(q, chs) {
      const r = rect(q), rs = chs.map(rect), W = innerWidth, y = r.top + r.height / 2, amp = Math.min(150, innerHeight * .2), k = Math.min(14, W * .012), dur = 1600, d0 = 250, at = [.24, .5, .76];
      const s = svg("svg", { viewBox: `0 0 ${W} ${innerHeight}`, class: "fixed-fx" }, document.body); s.style.cssText = `inset:0;width:100%;height:100%;filter:drop-shadow(0 0 8px ${A()})`; tmp(s, d0 + dur + 700);
      let d = `M0 ${y}`;
      at.forEach(p => { const x = p * W; d += [[-6, 0], [-4.7, -.1], [-3.4, 0], [-1.7, 0], [-.9, .14], [0, -1], [1, .34], [1.9, 0], [4, 0], [5.4, -.18], [6.8, 0]].map(([a, b]) => ` L${(x + a * k).toFixed(1)} ${(y + b * amp).toFixed(1)}`).join(""); });
      svg("path", { d: d + ` L${W} ${y}`, fill: "none", stroke: A(), "stroke-width": 3.5, "stroke-linejoin": "round" }, s);
      s.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }], { duration: dur, delay: d0, easing: "linear", fill: "both" });
      s.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, delay: d0 + dur, fill: "forwards" });
      at.forEach(p => later(() => { shake(7, 220); flash(.1, 320, A()); q.animate([{ scale: 1 }, { scale: 1.06 }, { scale: 1 }], { duration: 260, easing: "ease-out" }); }, d0 + p * dur));
      chs.forEach((c, i) => {
        const dl = d0 + (rs[i].left + rs[i].width / 2) / W * dur;
        c.animate([{ opacity: 0, transform: "scale(.2)" }, { opacity: 1, transform: "scale(1.35)", offset: .5 }, { opacity: 1, transform: "none" }], { duration: 360, delay: dl, easing: "ease-out", fill: "both" });
        if (i % 2 === 0) land(c, dl + 160, 2);
      });
      return d0 + dur + 350;
    },
    // [며칠] 1일째, 2일째, 3일째까지 쌓이다가 무너짐
    count(q, chs) {
      const w = tmp(big("max(11vw,64px)", "transform-origin:30% 100%;"), 2400);
      ["1일째", "2일째", "3일째"].forEach((t, i) => later(() => {
        w.textContent = t; shake(4 + i * 3, 180);
        w.animate([{ transform: "translateY(-50%) scale(1.5)", opacity: .2 }, { transform: "translateY(-50%) scale(1)", opacity: 1 }], { duration: 260, easing: POP, fill: "both" });
      }, 200 + i * 400));
      later(() => w.animate([{ transform: "translateY(-50%) rotate(0deg)", opacity: 1 }, { transform: "translateY(-46%) rotate(7deg)", opacity: 1, offset: .4 }, { transform: "translateY(80vh) rotate(24deg)", opacity: 0 }], { duration: 700, easing: "cubic-bezier(.6,0,.9,.5)", fill: "forwards" }), 1480);
      const d0 = 2000;
      chs.forEach((c, i) => {
        c.animate([{ opacity: 0, transform: "translateY(-60px) rotate(-8deg)" }, { opacity: 1, transform: "translateY(0) scale(1.12,.86)", offset: .7 }, { opacity: 1, transform: "none" }], { duration: 420, delay: d0 + i * 45, easing: "ease-in", fill: "both" });
        land(c, d0 + i * 45 + 290, 3);
      });
      return d0 + chs.length * 45 + 450;
    },
    // [벌칙] 다짐 실패 화면이 지나간 뒤 질문이 지직거리며 나타남
    glitch(q) {
      const dark = tmp(fxEl("", "inset:0;background:radial-gradient(circle,rgba(40,0,0,.3),rgba(0,0,0,.96))"), 2500);
      dark.animate([{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 1, offset: .8 }, { opacity: 0 }], { duration: 2300, fill: "both" });
      const t = tmp(fxEl("died", ""), 2500); t.textContent = "다짐 실패";
      t.animate([{ opacity: 0, transform: "translateY(-50%) scale(.9)" }, { opacity: 1, offset: .22 }, { opacity: 1, transform: "translateY(-50%) scale(1.07)", offset: .8 }, { opacity: 0, transform: "translateY(-50%) scale(1.12)" }], { duration: 2200, fill: "both" });
      const split = "5px 0 #ff2a4a,-5px 0 #2affea";
      const hide = q.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1900, fill: "forwards" });
      later(() => {
        hide.cancel(); shake(9, 300);
        q.animate([{ opacity: 1, transform: "translateX(-10px)", textShadow: split, clipPath: "inset(10% 0 60% 0)" }, { opacity: .3, transform: "translateX(8px)", textShadow: split, clipPath: "inset(55% 0 15% 0)" }, { opacity: 1, transform: "translateX(-4px) skewX(10deg)", textShadow: "-4px 0 #ff2a4a,4px 0 #2affea", clipPath: "inset(0 0 40% 0)" }, { opacity: .6, transform: "translateX(3px)", textShadow: split, clipPath: "inset(30% 0 0 0)" }, { opacity: 1, transform: "translateX(-2px)", textShadow: "2px 0 #ff2a4a,-2px 0 #2affea", clipPath: "inset(-10% 0 -10% 0)" }, { opacity: 1, transform: "none", textShadow: "0 0 transparent", clipPath: "inset(-10% 0 -10% 0)" }], { duration: 800, easing: "steps(1)" });
      }, 1900);
      return 2800;
    },
    // [약속] 퀘스트 띠가 지나간 뒤 두루마리가 펼쳐지고 인장이 찍힘
    unroll(q, chs, o) {
      const band = tmp(fxEl("band", `background:linear-gradient(90deg,transparent,${A()}ee 18%,${A()}ee 82%,transparent)`), 1500);
      band.textContent = o.band || "라그에게 보낼 퀘스트";
      band.animate([{ transform: "scaleY(0)", opacity: 0 }, { transform: "scaleY(1)", opacity: 1, offset: .16 }, { transform: "scaleY(1)", opacity: 1, offset: .78 }, { transform: "scaleY(0)", opacity: 0 }], { duration: 1400, fill: "both", easing: "ease-out" });
      later(() => { flash(.2, 300); shake(8, 250); }, 200);
      q.classList.add("parchment");
      q.animate([{ clipPath: "inset(-40px 50% -60px 50%)" }, { clipPath: "inset(-40px -40px -60px -40px)" }], { duration: 900, delay: 1350, easing: INOUT, fill: "both" });
      chs.forEach((c, i) => c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, delay: 1700 + i * 35, fill: "both" }));
      const end = 1700 + chs.length * 35, wax = div("wax", "", q); wax.textContent = "약속";
      wax.animate([{ transform: "scale(3.5) rotate(14deg)", opacity: 0 }, { transform: "scale(1) rotate(-8deg)", opacity: 1 }], { duration: 300, delay: end, easing: HIT, fill: "both" });
      later(() => shake(5, 200), end + 280);
      return end + 600;
    },
    // [방송] 셋, 둘, 하나 신호 뒤에 화면이 켜짐
    onair(q) {
      const r = rect(q), s = svg("svg", { viewBox: "0 0 200 200", class: "fixed-fx" }, document.body), t0 = 200, each = 440, on = t0 + each * 3;
      s.style.cssText = "left:50%;top:50%;width:min(56vmin,440px);height:min(56vmin,440px);margin:calc(min(56vmin,440px) / -2) 0 0 calc(min(56vmin,440px) / -2)"; tmp(s, on + 400);
      svg("path", { d: "M100 0 V200 M0 100 H200", stroke: "rgba(255,255,255,.14)", "stroke-width": 1 }, s);
      svg("circle", { cx: 100, cy: 100, r: 84, fill: "none", stroke: "rgba(255,255,255,.18)", "stroke-width": 3 }, s);
      const arc = svg("circle", { cx: 100, cy: 100, r: 84, fill: "none", stroke: A(), "stroke-width": 6, transform: "rotate(-90 100 100)" }, s);
      const num = svg("text", { x: 100, y: 102, "text-anchor": "middle", "dominant-baseline": "central", "font-size": 104, "font-weight": 900, fill: A() }, s);
      num.style.transformOrigin = "100px 100px";
      [3, 2, 1].forEach((n, i) => later(() => { num.textContent = n; num.animate([{ transform: "scale(1.4)", opacity: .3 }, { transform: "scale(1)", opacity: 1 }], { duration: 220, easing: OUT, fill: "both" }); drawPath(arc, each - 20, 0, "linear"); }, t0 + i * each));
      s.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, delay: on, fill: "forwards" });
      later(() => { flash(.28, 420); shake(6, 240); const h = q.parentNode.querySelector(".hero"), hr = h && rect(h), tag = tmp(fxEl("onair", h ? `left:${hr.right + 54}px;top:${hr.top + 4}px` : `left:${r.left + r.width / 2}px;top:${Math.max(14, r.top - 92)}px`), 2600); tag.innerHTML = "<b></b>LIVE"; tag.animate([{ transform: "translateX(-50%) scale(1.8)", opacity: 0 }, { transform: "translateX(-50%) scale(1)", opacity: 1, offset: .14 }, { transform: "translateX(-50%) scale(1)", opacity: 1, offset: .8 }, { transform: "translateX(-50%) scale(1)", opacity: 0 }], { duration: 2500, fill: "both", easing: "ease-out" }); }, on);
      q.animate([{ clipPath: "inset(49% -5% 49% -5%)", opacity: 0, filter: "brightness(5)" }, { clipPath: "inset(46% -5% 46% -5%)", opacity: 1, filter: "brightness(5)", offset: .28 }, { clipPath: "inset(-20% -5% -20% -5%)", opacity: 1, filter: "brightness(1)" }], { duration: 620, delay: on, easing: "ease-out", fill: "both" });
      return on + 750;
    },
    // [한마디] 펜이 지나가며 한 글자씩 적음
    write(q, chs) {
      const rs = chs.map(rect), n = chs.length, step = Math.min(85, 2600 / Math.max(1, n)), start = 350;
      chs.forEach((c, i) => c.animate([{ clipPath: "inset(-20% 100% -20% 0)" }, { clipPath: "inset(-20% -10% -20% 0)" }], { duration: step, delay: start + i * step, easing: "linear", fill: "both" }));
      if (n > 1) {
        const pen = tmp(fxEl("", "left:0;top:0;width:54px;height:54px"), start + n * step + 500); pen.innerHTML = PEN;
        pen.animate(rs.map((r, i) => ({ transform: `translate(${r.right - 4}px,${r.top + r.height * .74 - 50 + (i % 2 ? -4 : 3)}px)`, offset: i / (n - 1) })), { duration: n * step, delay: start, easing: "linear", fill: "both" });
        pen.animate([{ opacity: 0 }, { opacity: 1, offset: .05 }, { opacity: 1, offset: .93 }, { opacity: 0 }], { duration: n * step + 400, delay: start - 100, fill: "both" });
      }
      return start + n * step + 350;
    },
    // [확인] 한 글자씩 도장처럼 쾅쾅 찍힘
    stamp(q, chs) {
      chs.forEach((c, i) => {
        const d = 250 + i * 110;
        c.animate([{ opacity: 0, transform: `scale(3.4) rotate(${rnd(-25, 25)}deg)` }, { opacity: 1, transform: "scale(.94)", offset: .72 }, { opacity: 1, transform: "none" }], { duration: 300, delay: d, easing: HIT, fill: "both" });
        later(() => { shake(4, 130); centerBurst(c, 5); }, d + 230);
      });
      return 250 + chs.length * 110 + 400;
    },
    // [봉인 완료] 편지가 봉투에 들어가고 덮개가 닫힌 뒤 인장이 찍힘
    lock(q, chs) {
      const e = envelope(7, 2700);
      e.animate([{ transform: "translateY(-12vh) scale(.7)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 300, easing: POP, fill: "both" });
      [[6, 420], [5, 520], [4, 620], [3, 900], [0, 1060]].forEach(([f, t]) => later(() => e.show(f), t));
      later(() => { shake(11, 300); flash(.24, 380); centerBurst(e, 34); e.animate([{ scale: "1.18 .86" }, { scale: ".96 1.05", offset: .5 }, { scale: "1 1" }], { duration: 300, easing: "ease-out" }); }, 1060);
      e.animate([{ translate: "0 0", opacity: 1 }, { translate: "0 -18vh", scale: .45, opacity: 0 }], { duration: 460, delay: 1900, easing: "ease-in", fill: "forwards" });
      chs.forEach((c, i) => { c.animate([{ opacity: 0, transform: "translateY(24px)" }, { opacity: 1, transform: "none" }], { duration: 600, delay: 2200 + i * 60, easing: OUT, fill: "both" }); land(c, 2350 + i * 60, 3); });
      return 2200 + chs.length * 60 + 450;
    },
    // [다짐 열기] 봉투가 떨어져 낑낑대다가 인장이 뜯기고, 편지가 올라온 자리에 이름이 나타남
    unseal(q, chs) {
      const e = envelope(0, 2300);
      e.animate([{ transform: "translateY(-80vh) rotate(-16deg)" }, { transform: "translateY(2vh) rotate(3deg)", offset: .7 }, { transform: "translateY(-1vh) rotate(-1deg)", offset: .86 }, { transform: "none" }], { duration: 460, easing: "ease-in", fill: "backwards" });
      e.animate([{ rotate: "0deg" }, { rotate: "-3.5deg" }, { rotate: "3.5deg" }, { rotate: "0deg" }], { duration: 95, delay: 520, iterations: 3 });
      [[1, 620], [2, 820], [3, 1000], [4, 1080], [5, 1170], [6, 1260], [7, 1350]].forEach(([f, t]) => later(() => e.show(f), t));
      later(() => { shake(10, 280); flash(.24, 340); centerBurst(e, 28); }, 820);
      e.animate([{ scale: 1, opacity: 1 }, { scale: 1.5, opacity: 0 }], { duration: 360, delay: 1680, easing: "ease-in", fill: "forwards" });
      chs.forEach((c, i) => { const d = 1820 + i * 55; c.animate([{ opacity: 0, transform: "translateY(-46px) scale(1.8)" }, { opacity: 1, transform: "none" }], { duration: 380, delay: d, easing: POP, fill: "both" }); land(c, d + 200, 4); });
      return 1820 + chs.length * 55 + 420;
    },
    // [별점] 가챠 연출: 빛기둥, 검은 실루엣, 번쩍, 별이 하나씩 켜짐
    spot(q, chs, o) {
      const r = rect(q), n = o.stars || 5;
      const pillar = tmp(fxEl("", `left:50%;top:0;width:26vw;height:100vh;margin-left:-13vw;background:linear-gradient(90deg,transparent,${A()}aa,#fff,${A()}aa,transparent);mix-blend-mode:screen`), 2700);
      pillar.animate([{ transform: "scaleX(0)", opacity: 0 }, { transform: "scaleX(.25)", opacity: .9, offset: .3 }, { transform: "scaleX(.25)", opacity: .9, offset: .7 }, { transform: "scaleX(1.7)", opacity: 0 }], { duration: 2300, fill: "both" });
      q.animate([{ filter: "brightness(0)" }, { filter: "brightness(0)", offset: .6 }, { filter: "brightness(4)", offset: .7 }, { filter: "brightness(1)" }], { duration: 2000, delay: 300, fill: "both" });
      later(() => { flash(.5, 650); shake(10, 400); centerBurst(q, 60); }, 1700);
      const h = q.parentNode.querySelector(".hero"), hr = h && rect(h), row = tmp(fxEl("starrow", `left:${r.left + r.width / 2}px;top:${h ? hr.top + hr.height / 2 - 18 : Math.max(10, r.top - 104)}px`), h ? 3100 : 4600);
      for (let i = 0; i < 5; i++) {
        const s = document.createElement("span"); s.textContent = "★"; if (i >= n) s.className = "off"; row.appendChild(s);
        s.animate([{ transform: "scale(0) rotate(-90deg)", opacity: 0 }, { transform: "scale(1.7)", opacity: 1, offset: .6 }, { transform: "none", opacity: 1 }], { duration: 420, delay: 1800 + i * 170, easing: "ease-out", fill: "both" });
      }
      return 3000;
    },
    // [추랑이들] 글자가 양옆에서 걸어 들어옴
    gather(q, chs) {
      chs.forEach((c, i) => {
        const d = 150 + i * 60;
        c.animate([{ transform: `translateX(${i % 2 ? -65 : 65}vw)`, opacity: 0 }, { opacity: 1, offset: .1 }, { transform: "translateX(0) translateY(-16px)", offset: .55 }, { transform: "translateX(0) scale(1.18,.78)", offset: .82 }, { transform: "none" }], { duration: 850, delay: d, easing: "ease-in-out", fill: "both" });
        later(() => centerBurst(c, 2), d + 750);
      });
      return 150 + chs.length * 60 + 900;
    },
    // [새해] 불꽃놀이가 터지며 글자가 솟아오름
    rollup(q, chs) {
      q.querySelectorAll(".word").forEach(w => w.classList.add("roll"));
      for (let k = 0; k < 8; k++) later(() => { fx.firework(rnd(.12, .88) * innerWidth, rnd(.1, .5) * innerHeight); flash(.06, 300, A()); }, 150 + k * 340);
      chs.forEach((c, i) => c.animate([{ transform: "translateY(115%)" }, { transform: "none" }], { duration: 700, delay: 300 + i * 60, easing: OUT, fill: "both" }));
      return 300 + chs.length * 60 + 900;
    },
  };

  // ================= 장면 전환 =================
  let layer = null, bg = {}, busy = false, now = null;

  function setScene(key, opt) {
    curKey = key;
    const t = SCENES[key], st = document.body.style;
    st.setProperty("--bg1", t.bg1); st.setProperty("--bg2", t.bg2); st.setProperty("--accent", t.accent); st.setProperty("--veil", t.veil || 1);
    if (layer) {
      const L = layer, off = bg.off;
      L.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, fill: "forwards" }).onfinish = () => { if (off) off(); L.remove(); };
    }
    layer = div("bglayer", "", $("bg"));
    layer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, fill: "both" });
    bg = {};
    try { bg = BG[key](layer, opt) || {}; } catch (e) { console.warn("배경 연출", key, e); }
  }
  const react = (type, value) => { try { return bg.on && bg.on(type, value) || 0; } catch (e) { console.warn("배경 반응", curKey, e); return 0; } };

  function revealPieces(el, after) {
    el.querySelectorAll(".pc0").forEach(p => p.animate([{ opacity: 0, letterSpacing: "9px" }, { opacity: 1 }], { duration: 700, fill: "backwards", easing: "ease-out" }));
    el.querySelectorAll(".pc1").forEach(p => p.animate([{ opacity: 0, transform: "translateY(-14px)" }, { opacity: 1, transform: "none" }], { duration: 380, fill: "backwards", easing: OUT }));
    // 큰 그림은 글이 다 나온 뒤 통통 튀어나와 한 번 반응한다
    el.querySelectorAll(".hero").forEach(p => {
      p.animate([{ opacity: 0, transform: "translateY(34%) scale(.5)" }, { opacity: 1, transform: "translateY(-13%) scale(.96,1.06)", offset: .52 }, { opacity: 1, transform: "translateY(0) scale(1.08,.9)", offset: .76 }, { opacity: 1, transform: "none" }], { duration: 560, delay: after, easing: "ease-out", fill: "backwards" });
      later(() => window.PIC.act(p), after + 760); later(() => window.PIC.act(p, false), after + 1900);
    });
    el.querySelectorAll(".pc").forEach((p, k) => p.animate([{ opacity: 0, transform: "translateY(18px)" }, { transform: "none" }], { duration: 500, delay: after + Math.min(k, 14) * 70, easing: OUT, fill: "backwards" }));
  }
  const focus = el => {
    if (!el.isConnected) return;
    const f = el.querySelector("input.answer:not([readonly]), textarea.answer"), b = el.querySelector("[data-main]");
    if (f) { if (matchMedia("(pointer: fine)").matches) f.focus({ preventScroll: true }); } else if (b) b.focus({ preventScroll: true });
  };
  // 연출이 끝나기 전에 누르면 다 나온 모습으로 바로 넘긴다
  const settle = () => {
    const m = now; if (!m || m.done || performance.now() - m.t < 300) return false;
    m.done = true; stopText();
    m.el.getAnimations({ subtree: true }).forEach(a => { if (!/^CSS/.test(a.constructor.name)) a.cancel(); });
    m.q.classList.remove("sweep"); m.el.querySelectorAll(".shine").forEach(x => x.remove());
    setTimeout(() => { m.el.classList.remove("entering"); focus(m.el); }, 120);
    return true;
  };
  addEventListener("pointerdown", () => settle());
  addEventListener("keydown", e => { if (!e.repeat && ["Enter", " ", "ArrowRight", "Escape"].includes(e.key) && now && !now.done && settle()) e.preventDefault(); });

  const fonts = el => document.fonts && document.fonts.load ? Promise.race([document.fonts.load(el.querySelector(".letter") ? '40px "Nanum Pen Script"' : '700 40px "Pretendard Variable"', el.textContent).catch(() => {}), wait(900)]) : null;

  // 화면에 나올 그림을 먼저 받아 둔다. 늦으면 기다리지 않는다
  const art = el => Promise.race([Promise.all([...el.querySelectorAll(".pic")].map(p => window.PIC.load(window.PIC.url(p.dataset.pic)))), wait(1200)]);

  async function go(build, key, opt = {}) {
    if (busy) return false;
    busy = true;
    try {
      const el = build(), old = stage.querySelector(".slide");
      if (now) now.done = true;
      stopText();
      let fade = null;
      if (old) { old.classList.add("entering"); fade = Promise.race([old.animate([{ opacity: 1, filter: "blur(0)", transform: "none" }, { opacity: 0, filter: "blur(10px)", transform: "scale(.96)" }], { duration: 350, easing: "ease-in", fill: "forwards" }).finished.catch(() => {}), wait(700)]); }
      await Promise.all([fade, fonts(el), art(el)]);
      if (old) old.remove();
      document.body.classList.remove("counting");
      setScene(key, opt);
      el.classList.add("entering");
      stage.appendChild(el); stage.scrollTop = 0;
      const q = el.querySelector(".qtext"), m = now = { el, q, t: performance.now(), done: false };
      let raw = 0;
      const how = calm ? "soft" : opt.text || SCENES[key].text;
      try { raw = TEXT_IN[how](q, [...q.querySelectorAll(".ch")], opt) || 0; }
      catch (e) { console.warn("글자 연출", how, e); stopText(); el.getAnimations({ subtree: true }).forEach(a => a.cancel()); }
      const ms = Math.min(raw, 4200);
      revealPieces(el, ms);
      if (!calm) shine(q, raw + 150);
      later(() => { if (m.done) return; m.done = true; el.classList.remove("entering"); focus(el); }, ms + 300);
      return true;
    } finally { busy = false; }
  }
  const slide = (html, cls = "") => { const d = document.createElement("div"); d.className = "slide " + cls; d.innerHTML = html; return d; };
  const bar = f => { $("progress").style.width = Math.round(f * 1000) / 10 + "%"; };

  // 약속했을 때 떨어지는 색종이
  function confetti(n = 70) {
    if (calm) return;
    const colors = [A(), "#ffffff", "#ffb3d9", "#8fcaff", "#9fe0a8"];
    for (let i = 0; i < n; i++) {
      const s = fxEl("", `left:${rnd(0, 100)}vw;top:-20px;width:9px;height:9px;border-radius:2px;background:${colors[i % colors.length]}`);
      s.animate([{ transform: "translateY(0) rotate(0)" }, { transform: `translate(${rnd(-80, 80)}px, 110vh) rotate(${rnd(360, 900)}deg)`, opacity: .2 }], { duration: rnd(1400, 2400), delay: rnd(0, 400), easing: "ease-in", fill: "both" }).onfinish = () => s.remove();
    }
  }
  // 새해까지 마지막 10초
  function bigCount(n) {
    document.body.classList.add("counting");
    const w = big("34vmin", "opacity:.9;"); w.textContent = n; setTimeout(() => w.remove(), 980);
    w.animate([{ transform: "translateY(-50%) scale(1.6)", opacity: 0 }, { transform: "translateY(-50%) scale(1)", opacity: .9, offset: .2 }, { transform: "translateY(-50%) scale(.96)", opacity: .7, offset: .7 }, { transform: "translateY(-50%) scale(.8)", opacity: 0 }], { duration: 960, easing: "ease-out", fill: "both" });
  }

  return { SCENES, go, slide, bar, chars, cut, esc, react, shake, flash, slam, confetti, bigCount, burst: fx.burst, wait, pick, isBusy: () => busy };
})();
