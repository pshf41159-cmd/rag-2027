// 화면 흐름. 링크로 들어온 추랑이마다 자기 창에서 적고 봉인하는 길 / 라그가 링크를 만들고 맡아 두는 길 / 1월 1일에 여는 길
(() => {
  "use strict";
  const F = window.FILM, P = window.POST, W = window.WORDS, I = window.PIC;
  const { go, slide, bar, chars, esc, react, wait } = F;

  // ================= 도구 =================
  const num = n => n.toLocaleString("ko-KR");
  const head = (meta, text, who = "", cls = "", over = "") => `
    <div class="meta pc0">${meta}</div>${over}
    <h1 class="qtext ${cls}" aria-label="${esc(text)}">${chars(text)}</h1>
    ${who ? `<div class="who pc">${who}</div>` : ""}`;
  const btn = (act, text, cls = "go", more = "") => `<button type="button" class="${cls} pc" data-act="${act}" ${more}>${text}</button>`;
  const chip = (act, text, cls = "") => `<button type="button" class="chip pc ${cls}" data-act="${act}">${text}</button>`;
  const seg = (act, names, on) => `<div class="seg" role="group">${names.map((t, k) => `<button type="button" data-act="${act}" data-k="${k}"${k === +on ? ' class="on"' : ""}>${t}</button>`).join("")}</div>`;
  const hero = id => I.img(id, "hero");
  const note = `<div class="err" role="alert"></div>`;
  const wire = (el, acts) => { el.addEventListener("click", e => { const b = e.target.closest("[data-act]"); if (b && el.contains(b) && acts[b.dataset.act]) acts[b.dataset.act](b); }); return el; };
  const say = (el, text, ok) => { const e = el.querySelector(".err"); if (e) { e.textContent = text; e.classList.toggle("ok", !!ok); } };
  const onEnter = (box, fn, ok = () => true) => box.addEventListener("keydown", e => { if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229 && ok(e)) { e.preventDefault(); fn(); } });
  const copy = async t => {
    try { await navigator.clipboard.writeText(t); return true; } catch {
      const a = document.createElement("textarea"); a.value = t; a.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(a); a.select();
      let ok = false; try { ok = document.execCommand("copy"); } catch { /* 복사가 막힌 브라우저 */ } a.remove(); return ok;
    }
  };
  const copyBtn = (el, get) => async b => { const ok = await copy(get(b)); say(el, ok ? "복사했습니다." : "복사하지 못했습니다. 링크를 길게 눌러 직접 복사해 주세요.", ok); };

  // 무엇을 물었고 뭐라고 답했는지 그림과 함께 한 칸에 보이는 카드. 객관식은 보기를 모두 보여 주고 고른 것만 칠한다
  const cards = (list, ans, o = {}) => `<div class="qa scroll pc">${list.map((q, k) => {
    const v = ans[q.id] || "";
    if (q.id === o.skip || (!v && !o.edit)) return "";
    const said = v && q.options ? `<div class="opts">${q.options.map(t => `<span${t === v ? ' class="on"' : ""}>${esc(t)}</span>`).join("")}</div>` : `<div class="a">${v ? esc(v) : "아직 비어 있음"}</div>`;
    const inner = `${I.img(I.of(q, v))}<div class="txt"><div class="q"><b>${k + 1}</b>${esc(q.ask)}</div>${said}${o.tail ? o.tail(q) : ""}</div>`, cls = `card${q.kind === "note" ? " long" : ""}`;
    return o.edit ? `<button type="button" class="${cls}" data-act="edit" data-k="${k}">${inner}</button>` : `<div class="${cls}">${inner}</div>`;
  }).join("")}</div>`;

  // 사람이 아주 많아도 버벅이지 않게 보이는 만큼만 그리고, 내려가면 이어서 그린다
  const rolling = (box, draw, per = 120) => {
    let list = [], n = 0;
    const more = () => { const part = list.slice(n, n + per); n += part.length; box.insertAdjacentHTML("beforeend", part.map(draw).join("")); };
    box.addEventListener("scroll", () => { if (n < list.length && box.scrollTop + box.clientHeight > box.scrollHeight - 300) more(); }, { passive: true });
    return {
      fill(next, none = "") { list = next; n = 0; box.innerHTML = next.length ? "" : `<p class="none">${none}</p>`; box.scrollTop = 0; more(); },
      to(top) { while (n < list.length && box.scrollHeight < top + box.clientHeight) more(); box.scrollTop = top; },
    };
  };
  const guy = (x, act, cls = "") => `<button type="button" class="chip guy ${cls}" data-act="${act}" data-id="${esc(x.id)}">${I.face(x.name)}${esc(x.name)}${x.late ? "<small>지각</small>" : ""}${x.care ? "<small>먼저 혼자 보기</small>" : ""}</button>`;

  let demo = null;      // 미리 보기 중이면 연습용 다짐이 들어 있다. at은 미리 보기에서 0시가 되는 때
  const left = () => Math.max(0, Math.ceil((demo && demo.at ? demo.at - Date.now() : P.UNLOCK - P.now()) / 1000));
  const clock = s => { const d = Math.floor(s / 86400), two = n => String(n).padStart(2, "0"); return (d ? `${d}일 ` : "") + `${Math.floor(s % 86400 / 3600)}시간 ${two(Math.floor(s % 3600 / 60))}분 ${two(s % 60)}초`; };
  const countdown = el => {
    const out = el.querySelector("[data-left]"); if (!out) return el;
    let on = false; const show = () => { out.textContent = clock(left()); };
    const id = setInterval(() => { if (el.isConnected) on = true; else if (on) return clearInterval(id); show(); }, 200);
    show(); return el;
  };

  // 장면 넘기기. dawn은 새해가 되는 순간 이 화면이 할 일
  let dawn = null;
  const to = (build, key, opt) => { if (F.isBusy()) return Promise.resolve(false); dawn = null; return go(build, key, opt); };
  const newYearWatch = () => {
    let last = left();
    setInterval(() => {
      const s = left();
      if (s > 0) { if (s <= 10 && dawn && s !== last) F.bigCount(s); last = s; return; }
      if (!last || F.isBusy()) return;      // 이미 0시가 지났거나 장면이 바뀌는 중
      last = 0; if (dawn) dawn();
    }, 200);
  };

  // ================= 질문에 답하기 (추랑이와 라그가 같이 쓴다) =================
  const RAG_NOTES = ["지각은 몇 번 했어?", "그 게임은 켰어?", "밥은 먹고 하자", "추랑이들은 잘 있지?", "벌써 1년이네"];
  const firstEmpty = run => { const k = run.list.findIndex(q => !run.ans[q.id]); return k < 0 ? run.list.length : k; };
  const ask = run => {
    if (run.i >= run.list.length) return confirm(run);
    const q = run.list[run.i], next = run.list[run.i + 1];
    if (next) I.ready(next.pics || [next.pic]);
    return to(() => askSlide(run, q), q.scene, { band: q.band && q.band[0], notes: run.side === "rag" ? RAG_NOTES : null });
  };

  function askSlide(run, q) {
    const n = run.list.length, was = run.ans[q.id] || "", obj = q.kind === "pick", naming = run.side === "churang" && q.id === "name";
    bar(run.i / n);
    const field = obj
      ? `<div class="picks n${q.options.length}">${q.options.map((o, k) => `<button type="button" class="pick pc${o === was ? " on" : ""}" data-act="pick" data-k="${k}">${I.img(q.pics[k])}<span>${esc(o)}</span></button>`).join("")}</div>`
      : q.kind === "note"
        ? `<textarea class="answer pc" maxlength="${q.max}" placeholder="${esc(q.hint)}" aria-label="${esc(q.ask)}">${esc(was)}</textarea><div class="count pc" aria-hidden="true"></div>`
        : `<input class="answer pc" type="text" maxlength="${q.max}" value="${esc(was)}" placeholder="${esc(q.hint)}" aria-label="${esc(q.ask)}" autocomplete="off" enterkeyhint="done">`;
    const el = slide(`
      ${head(`${run.i + 1} / ${n} · ${esc(q.label)} · <b>${obj ? "객관식" : "주관식"}</b>`, q.ask, `<span class="help">${esc(q.help)}</span>`, "", obj ? "" : hero(I.of(q, was)))}
      ${field}
      <div class="row">${obj ? "" : btn("ok", "확인")}${run.edit ? btn("stay", "그대로 두기", "link") : run.i ? btn("back", "앞 질문으로", "link") : ""}</div>
      ${note}`);
    const box = el.querySelector(".answer"), pic = el.querySelector(".hero"); let sent = false;

    const next = async (value, hold) => {
      run.ans[q.id] = value; P.set(run.key, run.ans);
      if (naming) { here.name(run.at.room, run.slot, value); badge(value); }
      await wait(hold);
      if (run.edit) { run.edit = false; return confirm(run); }
      run.i++; ask(run);
    };
    const submit = () => {
      if (sent) return;
      const v = F.cut(box.value.replace(/[^\S\n]+/g, " ").trim()).slice(0, q.max).join("");
      if (!v) { say(el, "답을 입력하세요."); box.focus(); return; }
      if (W.block.test(v)) { say(el, "금칙어가 들어 있습니다. 다시 적어 주세요."); box.focus(); return; }
      sent = true;
      const hold = Math.max(720, react("send", v));
      I.act(pic, false); I.act(pic);
      if (q.scene === "leave") { box.classList.add("leaving"); setTimeout(() => pic.classList.add("leaving"), 470); }     // 두고 갈 것을 싣고 떠난다
      next(v, hold);
    };
    wire(el, {
      ok: submit,
      back() { if (!sent) { run.i--; ask(run); } },
      stay() { if (!sent) { run.edit = false; confirm(run); } },
      pick(b) {
        if (sent) return; sent = true;
        const k = +b.dataset.k, p = b.querySelector(".pic"); b.classList.add("chosen"); b.parentNode.classList.add("picked"); I.act(p, false); I.act(p);
        next(q.options[k], Math.max(780, react("pick", k)));
      },
    });
    if (box) {
      const count = el.querySelector(".count");
      const typed = () => { react("type", box.value); I.swap(pic, I.of(q, box.value)); if (naming) badge(box.value.trim()); if (count) count.textContent = `${F.cut(box.value).length} / ${q.max}`; };
      box.addEventListener("input", () => { say(el, ""); typed(); });
      onEnter(box, submit, e => q.kind !== "note" || e.ctrlKey || e.metaKey);
      if (count) count.textContent = `${F.cut(was).length} / ${q.max}`;
      if (was) setTimeout(() => { if (el.isConnected) typed(); }, 1600);
      I.live(el);
    } else el.querySelectorAll(".pick").forEach((c, k) => {
      const p = c.querySelector(".pic"), look = v => { if (!sent) { react("hover", v); I.act(p, v >= 0); } };
      c.addEventListener("pointerenter", () => look(k)); c.addEventListener("pointerleave", () => look(-1)); c.addEventListener("focus", () => look(k)); c.addEventListener("blur", () => look(-1));
    });
    return el;
  }

  // 묻고 답한 것을 한눈에 보고 봉인한다. 도장 찍는 추랑이가 단추 옆에서 기다린다
  function confirm(run) {
    const mine = run.side === "rag";
    return to(() => {
      bar(1);
      const el = slide(`
        ${head("확인", "이대로 봉인할까요?", `고칠 답은 눌러서 바꿀 수 있습니다.${mine ? "" : " 봉인한 다짐은 라그의 열쇠로만 열립니다."}`, "mid")}
        ${cards(run.list, run.ans, { edit: true })}
        <div class="row sealrow"><i class="stamper pc"></i>${btn("seal", "봉인하기", "go", "data-main")}</div>
        ${note}`, "wide"), guyEl = el.querySelector(".stamper");
      let sealing = false;
      return wire(I.live(el), {
        edit(b) { if (sealing) return; run.i = +b.dataset.k; run.edit = true; ask(run); },
        async seal(b) {
          if (sealing) return;
          const hole = firstEmpty(run); if (hole < run.list.length) { run.i = hole; run.edit = true; return ask(run); }
          sealing = true; b.disabled = true; b.textContent = "봉인하는 중"; say(el, "");
          guyEl.classList.add("hit"); setTimeout(() => guyEl.classList.add("wipe"), 900);
          const show = wait(react("send") + 500);
          try {
            if (mine) await P.own("rag", run.ans); else await P.seal(run.at.to, run.at.room, run.slot, run.ans.name, run.ans);
          } catch (e) {
            console.warn("봉인 실패", e); sealing = false; b.disabled = false; b.textContent = "다시 봉인하기"; guyEl.classList.remove("hit", "wipe");
            return say(el, "지금은 보관 서버에 닿지 않습니다. 적은 답은 이 기기에 남아 있으니 잠시 뒤에 다시 눌러 주세요.");
          }
          if (mine) P.set("mine", run.ans);
          P.set(run.key, null);
          await show; done(run);
        },
      });
    }, "seal");
  }

  function done(run) {
    const mine = run.side === "rag", late = P.open();
    return to(() => {
      bar(1);
      const el = slide(`
        ${head("봉인 완료", "봉인했습니다", late ? "" : "새해까지 <b data-left></b>", "", hero(mine ? "rag-smug" : "stamped"))}
        <div class="who pc">${late ? (mine ? "이제 바로 열어 볼 수 있습니다." : "라그에게 전해졌습니다. 지각이지만 괜찮습니다.") : mine ? "1월 1일 0시에 추랑이들의 다짐과 함께 열립니다." : "1월 1일 0시부터 라그가 열 수 있습니다. 그 전에는 라그 화면에서도 열리지 않습니다."}</div>
        ${mine ? btn("home", "보관함으로", "go", "data-main") : btn("own", "내 창 보기", "go", "data-main")}`);
      if (!late) dawn = mine ? opening : () => fanMorning(run);
      return countdown(wire(el, { home, own: () => desk(run.at, { slot: run.slot, name: run.ans.name }) }));
    }, "done");
  }

  // ================= 추랑이. 링크는 하나지만 들어온 사람마다 자기 창이 뜬다 =================
  // 들어오는 순간 그 브라우저에 표시를 남겨 두고, 다음에 오면 표시를 보고 그 사람의 창을 띄운다
  const here = {
    list(room) {
      const w = P.get("who:" + room); if (Array.isArray(w) && w.length) return w;
      const a = (P.get("letter:" + room) || {}).answers || P.get("draft:" + room);
      return a ? [{ slot: room, name: a.name || "" }] : [];
    },
    // 새 자리. 앉았다가 아무것도 안 적고 간 자리가 있으면 그것을 쓴다
    add(room) {
      const l = here.list(room), idle = l.find(w => !w.name && !P.get("draft:" + w.slot) && !P.get("letter:" + w.slot)); if (idle) return idle;
      const w = { slot: l.length ? `${room}~${Date.now().toString(36)}` : room, name: "" }; P.set("who:" + room, [...l, w]); return w;
    },
    name(room, slot, name) { P.set("who:" + room, here.list(room).map(w => w.slot === slot ? { ...w, name } : w)); },
  };
  const badgeEl = document.getElementById("me");
  const badge = name => { badgeEl.hidden = false; badgeEl.innerHTML = `${I.face(name || "처음 온 추랑이")}<span>${name ? `<b>${esc(name)}</b>` : ""}나만 보는 창</span>`; };

  const fan = at => {
    const all = here.list(at.room), known = all.filter(w => w.name);
    return known.length > 1 ? choose(at, known) : desk(at, known[0] || all[0] || here.add(at.room));
  };
  // 한 브라우저를 여럿이 쓰는 집
  const choose = (at, known) => to(() => { bar(0); return wire(slide(`
    ${head("새해 다짐 보관함", "누구의 창을 열까요?", "이 브라우저로 들어왔던 추랑이들입니다.")}
    <div class="chips">${known.map((w, k) => `<button type="button" class="chip guy pc" data-act="who" data-k="${k}">${I.face(w.name)}${esc(w.name)}</button>`).join("")}${chip("fresh", "처음 왔어요")}</div>`), { who: b => desk(at, known[+b.dataset.k]), fresh: () => desk(at, here.add(at.room)) }); }, "gate");

  // 그 사람의 자리. 봉인했으면 적은 다짐, 적던 중이면 이어 쓰기, 처음이면 인사
  function desk(at, w) {
    const r = P.sealed(w.slot), draft = P.get("draft:" + w.slot);
    const run = { side: "churang", list: W.churang, ans: draft || (r ? { ...r.answers } : {}), i: 0, at, slot: w.slot, key: "draft:" + w.slot };
    badge(w.name); P.again(w.slot);
    return r ? own(run) : greet(run, !!draft);
  }
  const MANY = { 8: "여덟", 9: "아홉", 10: "열", 11: "열한", 12: "열두" };
  const greet = (run, back) => to(() => {
    bar(0);
    const late = P.open(), n = run.list.length, k = run.list.filter(q => run.ans[q.id]).length;
    if (back) return wire(slide(`
      ${head("새해 다짐 보관함", run.ans.name ? `${run.ans.name} 님, 이어서 적어 볼까요?` : "이어서 적어 볼까요?", `질문 ${n}개 가운데 ${k}개에 답해 두었습니다.`)}
      <div class="row">${btn("start", "이어서 쓰기", "go", "data-main")}${btn("over", "처음부터 쓰기", "go sub")}</div>`), {
      start() { run.i = firstEmpty(run); ask(run); }, over() { run.ans = {}; run.i = 0; P.set(run.key, null); ask(run); },
    });
    return wire(slide(`
      ${head("새해 다짐 보관함", late ? "조금 늦은 새해 다짐을 적어 주세요" : "라그에게 맡길 새해 다짐을 적어 주세요", late ? "지금 적어도 라그에게 전해집니다. 대신 지각이라고 표시됩니다." : `질문은 ${MANY[n] || n} 개입니다. 다 적으면 봉인되고 1월 1일에 라그가 엽니다.`)}
      ${btn("start", "시작", "go", "data-main")}
      <div class="tip pc">이 창은 나만 봅니다. 같은 브라우저로 다시 들어오면 내 창이 그대로 뜨고, 다른 사람이 들어오면 그 사람의 창이 뜹니다.</div>`), { start: () => ask(run) });
  }, "intro");

  // 봉인한 사람의 창. 무슨 질문에 뭐라고 답했는지 그대로 보여 준다
  function own(run) {
    const a = P.sealed(run.slot).answers, late = P.open();
    return to(() => {
      bar(1);
      const el = slide(`
        ${head("나만 보는 창", `${a.name} 님의 새해 다짐`, late ? "새해가 되어 이제 라그가 열 수 있습니다." : "봉인된 채로 새해를 기다리고 있습니다. <b data-left></b>", "mid", I.face(a.name, "lg pc"))}
        ${cards(run.list, a, { skip: "name" })}
        <div class="row">${btn("again", "다짐 고쳐 쓰기", "go sub")}${btn("other", "다른 추랑이로 쓰기", "link")}</div>`, "wide");
      if (!late) dawn = () => fanMorning(run);
      return countdown(wire(I.live(el), { again: () => confirm(run), other: () => desk(run.at, here.add(run.at.room)) }));
    }, "home");
  }
  const fanMorning = run => to(() => { bar(1); return wire(slide(`${head("2027년 1월 1일", "새해가 밝았습니다", "이제 라그가 다짐을 열 수 있습니다. 새해 복 많이 받으세요.")}${btn("own", "내 창 보기", "go", "data-main")}`), { own: () => own(run) }); }, "open");

  // ================= 라그의 보관함 =================
  let homeEl = null;
  const gate = () => to(() => { bar(0); return wire(I.live(slide(`${head("새해 다짐 보관함", "누가 오셨나요?")}<div class="picks n2">${[["rag", "rag-stand", "라그입니다"], ["fan", "party", "추랑이입니다"]].map(([act, id, t]) => `<button type="button" class="pick pc" data-act="${act}">${I.img(id)}<span>${t}</span></button>`).join("")}</div>`)), { rag: setup, fan: lost }); }, "gate");
  const lost = () => to(() => wire(slide(`${head("추랑이 입구", "추랑이는 라그가 준 링크로 들어와야 해요", "방송이나 공지에 올라온 링크를 찾아 주세요.", "", hero("lost"))}${btn("back", "돌아가기", "go sub")}`), { back: gate }), "crowd");
  const setup = () => to(() => {
    const el = slide(`${head("라그의 보관함", "추랑이들의 새해 다짐을 맡아 둘게요", "열쇠는 지금 쓰는 이 브라우저에 생깁니다. 1월 1일에도 같은 브라우저로 들어오면 됩니다.")}${btn("make", "보관함 만들기", "go", "data-main")}${note}`);
    return wire(el, { async make(b) { b.disabled = true; try { await P.makeKey(); if (!P.hasKey()) throw new Error("브라우저가 저장을 막음"); await P.watch(onBox); home(); } catch (e) { console.warn(e); b.disabled = false; say(el, "보관함을 만들지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요."); } } });
  }, "intro");

  const title = n => n ? `모인 다짐 ${num(n)}통` : "아직 도착한 다짐이 없어요";
  const latest = () => [...P.box.letters.values()].sort((a, b) => b.at - a.at).slice(0, 40).map(L => L.name);
  const home = () => to(() => {
    bar(0);
    const n = P.box.letters.size, open = P.open(), mine = !!P.box.mine;
    const menu = [chip("open", "다짐 열기", open ? "on" : "wait"), chip("link", P.links().length ? "추랑이 링크" : "추랑이 링크 만들기"), !open || !mine ? chip("mine", mine ? "내 다짐 고쳐 쓰기" : "내 다짐 쓰기") : ""];
    if (!open) menu.push(menu.shift());
    const el = slide(`
      ${head("라그의 보관함", title(n), open ? "2027년이 되었습니다. 이제 열 수 있습니다." : "새해까지 <b data-left></b>")}
      <div class="chips">${menu.join("")}</div>
      ${note}
      <div class="row">${btn("names", "누가 보냈는지 보기", "link", n ? "" : "hidden")}${btn("key", "열쇠 챙기기", "link")}${open ? "" : btn("demo", "1월 1일 미리 보기", "link")}</div>`);
    if (!open) dawn = opening;
    homeEl = el;
    return countdown(wire(el, {
      link: () => P.links().length ? linksSlide() : linkSlide(), names: namesSlide, key: keySlide, demo: startDemo,
      mine() { const d = P.get("draft:rag"), m = P.get("mine"), run = { side: "rag", list: W.rag, ans: d || m || {}, i: 0, key: "draft:rag" }; if (d) run.i = firstEmpty(run); return m && !d ? confirm(run) : ask(run); },
      open() { if (P.open()) return keep.get("began") ? wall() : opening(); F.shake(8, 300); say(el, "아직 2026년입니다. 1월 1일 0시가 되면 열립니다."); },
    }));
  }, "home", { names: latest() });

  // 다짐이 도착하면 통 수가 오르고 추랑이가 뛰어 들어온다. 몰려올 때는 한꺼번에 묶어 알린다
  let fresh = [], landing = 0;
  const onBox = (type, L, live) => { stale(); if (type !== "letter") return; fresh.push({ name: L.name, live }); if (!landing) landing = setTimeout(land, 260); };
  const land = () => {
    const got = fresh, live = got.filter(x => x.live); fresh = []; landing = 0;
    if (!homeEl || !homeEl.isConnected) return;
    const text = title(P.box.letters.size), q = homeEl.querySelector(".qtext");
    if (q.getAttribute("aria-label") !== text) {
      q.setAttribute("aria-label", text); q.innerHTML = chars(text); homeEl.querySelector('[data-act="names"]').hidden = false;
      const el = homeEl; got.slice(-6).forEach((x, k) => setTimeout(() => { if (el.isConnected) react("arrive", { name: x.name, fly: x.live }); }, k * 160));
    }
    if (live.length) { const last = live[live.length - 1].name; q.animate([{ scale: 1.12 }, { scale: 1 }], { duration: 420, easing: "cubic-bezier(.34,1.56,.64,1)" }); say(homeEl, live.length > 1 ? `${last} 님 외 ${live.length - 1}명의 다짐이 도착했습니다.` : `${last} 님의 다짐이 도착했습니다.`, true); }
  };

  const linkSlide = () => to(() => {
    const el = slide(`
      ${head("추랑이 링크", "링크 하나로 추랑이 모두가 들어옵니다", "들어온 사람마다 자기 창이 따로 뜨니 링크는 하나면 됩니다. 이름은 나중에 알아보려고 붙입니다.")}
      <input class="answer pc" type="text" maxlength="20" placeholder="예: 2027 새해 다짐" aria-label="링크 이름" autocomplete="off" enterkeyhint="done">
      <div class="row">${btn("ok", "링크 만들기")}${btn("home", "돌아가기", "link")}</div>
      ${note}`), box = el.querySelector(".answer");
    let sent = false;
    const make = async () => {
      if (sent) return; const v = box.value.trim(); if (!v) { say(el, "링크 이름을 입력하세요."); box.focus(); return; }
      sent = true; try { made(await P.newLink(v)); } catch (e) { console.warn(e); sent = false; say(el, "링크를 만들지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요."); }
    };
    onEnter(box, make);
    return wire(el, { ok: make, home });
  }, "crowd");
  const localNote = () => P.local ? "지금은 이 컴퓨터에서만 열리는 링크입니다. 사이트를 게시하면 누구나 열 수 있는 링크가 나옵니다." : "";
  const made = url => to(() => {
    const el = slide(`
      ${head("추랑이 링크", "링크가 나왔습니다", "이 링크 하나를 방송이나 공지에 올리면 됩니다. 몇 명이 들어와도 사람마다 자기 창이 따로 뜨고, 적은 다짐은 라그만 열 수 있습니다.")}
      <input class="answer link-out pc" type="text" readonly value="${esc(url)}" aria-label="추랑이에게 줄 링크">
      <div class="row">${btn("copy", "링크 복사", "go", "data-main")}${btn("home", "보관함으로", "go sub")}</div>
      ${note}`);
    say(el, localNote());
    el.querySelector(".link-out").addEventListener("focus", e => e.target.select());
    return wire(el, { copy: copyBtn(el, () => url), home });
  }, "crowd", { text: "soft" });
  const linksSlide = () => to(() => {
    const all = [...P.box.letters.values()];
    const el = slide(`
      ${head("추랑이 링크", "누르면 링크가 복사됩니다", "링크 하나로 몇 명이든 들어올 수 있습니다. 사람마다 자기 창이 따로 뜹니다.")}
      <div class="list scroll pc">${P.links().map(l => `<button type="button" class="item" data-act="copy" data-room="${esc(l.room)}"><span>${esc(l.label || "이름 없는 링크")}</span><small>다짐 ${num(all.filter(L => L.room === l.room).length)}통</small></button>`).join("")}</div>
      ${note}
      <div class="row">${btn("home", "보관함으로", "go", "data-main")}${btn("more", "링크 하나 더 만들기", "link")}</div>`);
    say(el, localNote());
    return wire(el, { copy: copyBtn(el, b => P.fanLink(b.dataset.room)), more: linkSlide, home });
  }, "crowd", { text: "soft" });
  const namesSlide = () => to(() => {
    const all = [...P.box.letters.values()].sort((a, b) => b.at - a.at);
    const el = slide(`
      ${head("라그의 보관함", `다짐을 맡긴 추랑이 ${num(all.length)}명`, P.open() ? "" : "이름만 볼 수 있습니다. 내용은 1월 1일에 열립니다.", "mid")}
      <div class="tools pc"><input class="find" type="search" placeholder="이름으로 찾기" aria-label="이름으로 찾기"></div>
      <div class="people scroll pc"></div>
      ${btn("home", "돌아가기", "go sub", "data-main")}`, "wide");
    const grid = rolling(el.querySelector(".people"), L => `<span class="chip guy">${I.face(L.name)}${esc(L.name)}</span>`), find = el.querySelector(".find");
    const paint = () => { const t = find.value.trim().toLowerCase(); grid.fill(all.filter(L => L.name.toLowerCase().includes(t)), "그런 이름은 없습니다."); };
    find.addEventListener("input", paint); paint();
    return wire(el, { home });
  }, "crowd", { text: "soft" });
  const keySlide = () => to(() => {
    const el = slide(`
      ${head("열쇠", "다른 기기에서도 열려면 열쇠가 필요해요", "열쇠 링크를 가진 사람은 모든 다짐을 읽을 수 있습니다. 방송에 띄우거나 남에게 보내지 마세요.")}
      ${btn("copy", "열쇠 링크 복사")}
      ${note}
      ${btn("home", "돌아가기", "link")}`);
    return wire(el, { copy: copyBtn(el, () => P.keyLink()), home });
  }, "home", { names: latest() });

  // ================= 1월 1일 =================
  // 미리 보기 중에는 연 표시와 약속을 기기에 남기지 않는다
  const keep = { get: k => demo ? demo.mem[k] : P.get("open:" + k), set: (k, v) => { if (demo) demo.mem[k] = v; else P.set("open:" + k, v); } };
  const marks = k => new Set(keep.get(k) || []);
  const mark = (k, id) => { const s = marks(k); s.add(id); keep.set(k, [...s]); };
  const replies = () => keep.get("replies") || {};
  const answer = (x, q, k) => {      // 라그의 대답. 같은 것을 다시 누르면 지운다
    const all = { ...replies() }, id = x.id + q.id, same = all[id] && all[id].text === q.reply[k];
    if (same) delete all[id]; else all[id] = { text: q.reply[k], yes: k === 0, name: x.name, what: x.a[q.id], label: q.label };
    keep.set("replies", all); return !same;
  };
  const cache = new Map();
  const inside = x => { if (x.a) return x.a; const k = x.id + x.at; if (!cache.has(k)) { const a = P.read(x); if (!a && !P.open()) return null; cache.set(k, a); } return cache.get(k); };
  // 0시가 되면 수천 통도 멈추지 않게 조금씩 미리 열어 둔다
  const warm = async () => { let t = performance.now(); if (!demo) for (const x of [...P.box.letters.values()]) { inside(x); if (performance.now() - t > 12) { await wait(0); t = performance.now(); } } };
  // 도착한 차례대로. 라그가 먼저 혼자 볼 것은 맨 뒤로, 숨긴 것은 뺀다
  let sorted = null;
  const stale = () => { sorted = null; };
  const shelf = () => {
    if (sorted) return sorted;
    const hide = marks("hidden");
    return sorted = (demo ? demo.letters : [...P.box.letters.values()]).map(x => ({ ...x, a: inside(x) })).filter(x => x.a && !hide.has(x.id))
      .map(x => { const text = [x.name, ...Object.values(x.a)].join("\n"); return { ...x, text: text.toLowerCase(), care: W.careful.test(text) }; }).sort((p, q) => p.care - q.care || p.at - q.at);
  };
  const byId = id => shelf().find(x => x.id === id);
  const ragOwn = () => { const m = demo ? demo.mine : P.box.mine; if (!m) return null; const a = inside(m); return a && { ...m, a }; };

  // 1월 1일 미리 보기. 연습용 다짐으로 0시 직전부터 실제와 똑같이 흘러간다
  const extras = () => {
    const E = W.extras, at = (a, i) => a[i % a.length], opt = id => W.churang.find(q => q.id === id).options;
    return E.name.map((name, i) => ({ name, past: at(opt("past"), i * 3 + (i >> 3)), drop: at(E.drop, i), vow: at(E.vow, i * 5 + 2), heart: at(opt("heart"), i + (i >> 2)), span: at(opt("span"), (i >> 1) + i % 3),
      fine: at(E.fine, i * 7 + 3), deal: at(E.deal, i * 5 + 1), show: at(E.show, i * 7), word: at(E.word, i * 3) }));
  };
  const ticket = document.getElementById("demo");
  const startDemo = () => to(() => {
    const base = Math.floor(Date.now() / 1000);
    demo = { at: 0, mem: {}, mine: { id: "rag", name: "라그", at: 0, a: W.sampleRag }, letters: [...W.samples, ...extras()].map((a, k) => ({ id: a.name + k, name: a.name, at: base + k, late: false, a })) };
    stale(); ticket.hidden = false; bar(0);
    return wire(slide(`
      ${head("1월 1일 미리 보기", "1월 1일 0시로 가 볼까요?", `연습용 다짐 ${demo.letters.length}통으로 보여 드립니다. 누르면 10초를 세고 새해가 됩니다.`, "", hero("alarm"))}
      ${btn("go", "0시 직전으로 가기", "go", "data-main")}`), { go: eve });
  }, "year");
  // 0시 직전에 보관함을 켜 두면 보이는 화면
  const eve = () => to(() => {
    demo.at = Date.now() + 12500; dawn = opening;
    return countdown(slide(head("라그의 보관함", title(demo.letters.length), "새해까지 <b data-left></b>")));
  }, "home", { names: demo.letters.map(x => x.name) });
  ticket.querySelector("button").addEventListener("click", () => {
    if (F.isBusy()) return;
    demo = null; stale(); Object.assign(view, { q: "", only: false, all: false, top: 0 }); ticket.hidden = true; history.replaceState(null, "", location.pathname);
    if (P.hasKey()) enter(); else gate();
  });

  // 해가 뜨고, 단추를 누르면 라그가 망치로 봉인을 깬다
  const opening = () => {
    const n = demo ? demo.letters.length : P.box.letters.size, any = n || ragOwn();
    warm(); I.load("assets/bg/smash.webp");
    return to(() => {
      bar(0);
      return wire(slide(`
        ${head("2027년 1월 1일", "새해가 밝았습니다", any ? `맡아 둔 다짐 ${num(n)}통을 열 차례입니다.` : "맡아 둔 다짐이 없습니다.")}
        ${any ? btn("go", "다짐 열기", "go", "data-main") : btn("home", "돌아가기", "go sub")}`), {
        async go(b) { if (b.disabled) return; b.disabled = true; keep.set("began", 1); await F.slam("assets/bg/smash.webp"); wall(); }, home,
      });
    }, "open");
  };

  // 모인 다짐 목록. 찾는 말, 안 본 것만, 여는 방식, 보던 자리는 다른 화면에 다녀와도 그대로다
  const view = { q: "", only: false, all: false, top: 0 };
  const wall = async () => {
    const L = shelf(), mine = ragOwn(), seen = marks("seen"), rest = L.filter(x => !seen.has(x.id) && !x.care), hidden = marks("hidden").size, vows = Object.values(replies()).filter(r => r.yes).length;
    const found = () => { const t = view.q.trim().toLowerCase(); return L.filter(x => (!view.only || !seen.has(x.id)) && (!t || x.text.includes(t))); };
    let box, grid;
    const ok = await to(() => {
      bar(L.length ? (L.length - rest.length) / L.length : 0);
      const el = slide(`
        ${head(`다짐 ${num(L.length)}통 · <b>${num(L.length - rest.length)}통 열어 봄</b>`, !L.length ? "도착한 다짐이 없습니다" : rest.length ? "누구의 다짐부터 볼까요?" : "다짐을 모두 열어 보았습니다", "", "mid")}
        <div class="tools pc"><input class="find" type="search" value="${esc(view.q)}" placeholder="이름이나 답으로 찾기" aria-label="이름이나 답으로 찾기">${seg("only", ["전체", "안 본 것"], view.only)}${seg("mode", ["한 장씩", "한눈에"], view.all)}</div>
        <div class="people scroll pc"></div>
        <div class="row">${rest.length ? btn("any", "아무나 뽑기", "go", "data-main") : ""}${btn("topics", "질문별로 보기", "go sub")}${btn("wishes", "바란 콘텐츠 모아 보기", "go sub")}</div>
        <div class="row">${mine ? btn("mine", "라그의 다짐", "link") : ""}${vows ? btn("vows", `라그가 하기로 한 것 ${num(vows)}개`, "link") : ""}${btn("text", "글로 저장", "link")}${btn("table", "표로 저장", "link")}${hidden ? btn("unhide", `숨긴 다짐 ${num(hidden)}통 되돌리기`, "link") : ""}${demo ? "" : btn("home", "처음으로", "link")}</div>`, "wide");
      const find = el.querySelector(".find"), paint = () => grid.fill(found(), view.q.trim() ? "찾는 말이 든 다짐이 없습니다." : "안 본 다짐이 없습니다.");
      const turn = (key, b) => { view[key] = b.dataset.k === "1"; [...b.parentNode.children].forEach(c => c.classList.toggle("on", c === b)); };
      box = el.querySelector(".people"); grid = rolling(box, x => guy(x, "read", seen.has(x.id) ? "seen" : "")); paint();
      find.addEventListener("input", () => { view.q = find.value; paint(); });
      box.addEventListener("scroll", () => { if (el.isConnected) view.top = box.scrollTop; }, { passive: true });
      return wire(el, {
        only(b) { turn("only", b); paint(); }, mode(b) { turn("all", b); },
        read(b) { const x = byId(b.dataset.id); if (view.all) sheet(x); else read(x, 0); },
        any() { const pool = found().filter(x => rest.includes(x)); read(F.pick(pool.length ? pool : rest), 0, true); },
        mine: () => view.all ? sheet(mine) : read(mine, 0), topics, wishes: () => topic(W.churang.find(q => q.id === "show")), vows: vowList, text: saveText, table: saveTable, home,
        unhide() { keep.set("hidden", []); stale(); wall(); },
      });
    }, "wall");
    if (ok) grid.to(view.top);
    return ok;
  };

  // 다짐 한 통을 한 장씩. 질문을 먼저 띄우고, 답과 그 답에 맞는 그림을 크게 보여 준다
  function read(x, i, draw) {
    const rag = x.id === "rag", list = rag ? W.rag : W.churang, steps = list.filter(q => x.a[q.id]);
    if (i >= steps.length) return sheet(x);
    const q = steps[i], v = x.a[q.id], k = q.options ? q.options.indexOf(v) : -1, was = (replies()[x.id + q.id] || {}).text, first = q.id === "name";
    const opt = { read: true, pick: k < 0 ? null : k, stars: k + 1, band: q.band && q.band[1] };
    if (steps[i + 1]) I.ready([I.of(steps[i + 1], x.a[steps[i + 1].id])]);
    let meta = `${rag ? I.rag() : I.face(x.name)}<span>${esc(x.name)}</span><b>${i + 1} / ${steps.length}</b>`, who = q.read;
    if (first) {
      const from = P.links().length > 1 && P.links().find(l => l.room === x.room);
      if (draw) { const names = shelf().map(y => y.name).sort(() => Math.random() - .5).slice(0, 40); opt.words = names.length > 3 ? names : [...names, "지나가던추랑이", "첫눈추랑이", "새벽반추랑이"]; opt.last = v; } else { opt.words = [v]; opt.text = "unseal"; }
      meta = draw ? "이번에 뽑힌 다짐" : "이번에 여는 다짐"; who = x.late ? "새해가 지나고 도착한 지각 다짐입니다." : from ? `'${from.label}' 링크로 도착했습니다.` : "봉인을 뜯었습니다.";
    }
    return to(() => {
      bar((i + 1) / (steps.length + 1));
      let sent = false;
      return wire(I.live(slide(`
        ${head(meta, v, "", q.kind === "note" ? "letter" : "big", `${first ? "" : `<div class="asked pc1"><b>질문</b>${esc(q.ask)}</div>`}${hero(I.of(q, v))}`)}
        ${q.options ? `<div class="opts pc">${q.options.map(t => `<span${t === v ? ' class="on"' : ""}>${esc(t)}</span>`).join("")}</div>` : who ? `<div class="who pc">${esc(who)}</div>` : ""}
        ${q.reply ? `<div class="chips">${q.reply.map((r, n) => `<button type="button" class="chip pc${r === was ? " on" : ""}" data-act="reply" data-k="${n}">${r}</button>`).join("")}</div>` : btn("next", "다음", "go", "data-main data-next")}
        <div class="row">${i ? btn("prev", "이전", "link") : ""}${q.reply ? btn("next", "대답 없이 넘기기", "link", "data-next") : ""}${btn("all", "한눈에 보기", "link")}${btn("wall", "목록으로", "link")}</div>`)), {
        next: () => read(x, i + 1), prev: () => read(x, i - 1), all: () => sheet(x), wall,
        reply(b) {
          if (sent) return; sent = true;
          const n = +b.dataset.k; b.classList.add("chosen"); b.parentNode.classList.add("picked");
          if (was !== q.reply[n]) answer(x, q, n);
          if (n === 0) F.confetti(60);
          setTimeout(() => read(x, i + 1), n === 0 ? 1300 : 500);
        },
      });
    }, q.scene, opt);
  }

  // 다짐 한 통을 한눈에. 약속과 콘텐츠에는 그 자리에서 대답할 수 있다
  function sheet(x) {
    const rag = x.id === "rag", list = rag ? W.rag : W.churang; mark("seen", x.id);
    const seen = marks("seen"), all = shelf(), rest = all.filter(y => !seen.has(y.id) && !y.care), at = all.findIndex(y => y.id === x.id);
    const next = view.all ? all.find((y, k) => k > at && !y.care && !seen.has(y.id)) || rest[0] : null;
    const says = q => { const now = (replies()[x.id + q.id] || {}).text; return q.reply ? `<div class="says">${q.reply.map((r, k) => `<button type="button" data-act="reply" data-q="${q.id}" data-k="${k}"${r === now ? ' class="on"' : ""}>${r}</button>`).join("")}</div>` : ""; };
    return to(() => {
      bar(1);
      return wire(I.live(slide(`
        ${head(`2027년 다짐장${x.late ? " · <b>지각</b>" : ""}`, rag ? "라그의 새해 다짐" : `${x.name}의 새해 다짐`, "", "mid", rag ? I.rag("lg pc") : I.face(x.name, "lg pc"))}
        ${cards(list, x.a, { skip: "name", tail: says })}
        <div class="row">${rest.length ? btn("next", view.all ? "다음 다짐" : "다음 다짐 뽑기", "go", "data-main data-next") : ""}${btn("wall", "목록으로", "go sub")}</div>
        <div class="row">${btn("again", "한 장씩 보기", "link")}${rag ? "" : btn("hide", "이 다짐 숨기기", "link")}</div>`, "wide")), {
        next: () => next ? sheet(next) : read(F.pick(rest), 0, true), wall, again: () => read(x, 0), hide() { mark("hidden", x.id); stale(); wall(); },
        reply(b) { const on = answer(x, list.find(q => q.id === b.dataset.q), +b.dataset.k); [...b.parentNode.children].forEach(c => c.classList.toggle("on", on && c === b)); if (on && b.dataset.k === "0") F.confetti(40); },
      });
    }, "wall");
  }

  // 질문 하나를 골라 모두의 답을 모아 본다. 객관식은 몇 명이 골랐는지, 주관식은 답을 죽 늘어놓는다
  const count = (L, q) => q.options.map((o, k) => ({ o, k, who: L.filter(x => x.a[q.id] === o) }));
  function topics() {
    const L = shelf();
    return to(() => { bar(0); return wire(I.live(slide(`
      ${head(`다짐 ${num(L.length)}통`, "어느 질문의 답을 모아 볼까요?", "", "mid")}
      <div class="qa scroll pc">${W.churang.map((q, n) => {
        if (q.id === "name") return "";
        const top = q.options && count(L, q).sort((a, b) => b.who.length - a.who.length)[0];
        return `<button type="button" class="card" data-act="open" data-q="${q.id}">${I.img(top ? q.pics[top.k] : q.pic)}<div class="txt"><div class="q"><b>${n + 1}</b>${esc(q.label)}</div><div class="a">${esc(q.ask)}</div><div class="sub">${top ? `가장 많은 답 '${esc(top.o)}' ${num(top.who.length)}명` : `답 ${num(L.filter(x => x.a[q.id]).length)}개`}</div></div></button>`;
      }).join("")}</div>
      ${btn("wall", "목록으로", "go sub")}`, "wide")), { open: b => topic(W.churang.find(q => q.id === b.dataset.q)), wall }); }, "wall");
  }
  function topic(q) {
    const L = shelf().filter(x => x.a[q.id]), wish = q.id === "show", yes = x => q.reply && (replies()[x.id + q.id] || {}).yes;
    const row = x => `<button type="button" class="item${yes(x) ? " on" : ""}" data-act="tap" data-id="${esc(x.id)}">${I.face(x.name)}<span>${esc(x.a[q.id])}</span><small>${yes(x) ? `${q.reply[0]} · ` : ""}${esc(x.name)}</small></button>`;
    return to(() => {
      bar(0);
      const votes = q.options && count(L, q), part = t => L.length ? Math.round(t.who.length / L.length * 100) : 0;
      const el = slide(`
        ${head(`${esc(q.label)} · <b>답 ${num(L.length)}개</b>`, wish ? "추랑이들이 보고 싶은 콘텐츠" : q.ask, !L.length ? "아직 적힌 답이 없습니다." : votes ? "누르면 누가 골랐는지 나옵니다." : q.reply ? `해 볼 만한 것을 누르면 '${q.reply[0]}'로 표시됩니다.` : "누르면 그 추랑이의 다짐이 열립니다.", "mid")}
        ${votes ? `<div class="votes pc">${votes.map(t => `<button type="button" class="vote" data-act="who" data-k="${t.k}">${I.img(q.pics[t.k])}<div class="txt"><div class="a">${esc(t.o)}</div><div class="meter"><i style="width:${part(t)}%"></i></div></div><div class="n">${num(t.who.length)}명<small>${part(t)}%</small></div></button>`).join("")}</div><div class="people scroll short-list" hidden></div>` : `<div class="list scroll pc"></div>${note}`}
        <div class="row">${L.length && !votes ? btn("copy", "목록 복사") : ""}${btn("topics", "다른 질문 보기", "go sub")}${btn("wall", "목록으로", "go sub")}</div>`, "wide");
      const box = el.querySelector(votes ? ".people" : ".list"), grid = rolling(box, votes ? x => guy(x, "tap") : row);
      if (!votes) grid.fill(L);
      return wire(I.live(el), {
        wall, topics, copy: copyBtn(el, () => L.map(x => `${x.a[q.id]} (${x.name})`).join("\n")),
        who(b) { [...b.parentNode.children].forEach(c => c.classList.toggle("on", c === b)); box.hidden = false; grid.fill(votes[+b.dataset.k].who, "고른 추랑이가 없습니다."); },
        tap(b) { const x = byId(b.dataset.id); if (!q.reply) return sheet(x); answer(x, q, 0); b.outerHTML = row(x); },
      });
    }, wish ? "wish" : "wall", { text: "soft", words: wish ? L.map(x => x.a.show) : null });
  }
  function vowList() {
    const V = Object.values(replies()).filter(r => r.yes);
    return to(() => {
      const el = slide(`
        ${head("2027년 라그", `라그가 하기로 한 것 ${num(V.length)}개`, "추랑이들 앞에서 대답한 것만 모았습니다.", "mid", hero("rag-fist"))}
        <div class="list scroll pc">${V.map(r => `<div class="item">${I.face(r.name)}<span>${esc(r.what)}</span><small>${esc(r.name)}</small></div>`).join("")}</div>
        ${note}
        <div class="row">${btn("copy", "목록 복사")}${btn("wall", "목록으로", "go sub")}</div>`);
      return wire(el, { wall, copy: copyBtn(el, () => V.map(r => `${r.what} (${r.name})`).join("\n")) });
    }, "wish", { words: V.map(r => r.what) });
  }

  // ================= 저장 =================
  const download = (name, text) => {
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + text], { type: "text/plain;charset=utf-8" })); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  function saveText() {
    const R = replies(), lines = (x, list) => list.filter(q => x.a[q.id] && q.id !== "name").map(q => `${q.ask}\n  ${x.a[q.id].replace(/\n/g, "\n  ")}${R[x.id + q.id] ? `\n  라그: ${R[x.id + q.id].text}` : ""}`).join("\n");
    const mine = ragOwn();
    download("2027 새해 다짐.txt", [mine ? `[라그]\n${lines(mine, W.rag)}` : "", ...shelf().map(x => `[${x.name}]${x.late ? " 지각" : ""}\n${lines(x, W.churang)}`)].filter(Boolean).join("\n\n"));
  }
  // 한 줄에 한 사람, 한 칸에 질문 하나. 엑셀이 수식으로 읽을 수 있는 글자로 시작하면 앞에 따옴표를 붙인다
  function saveTable() {
    const R = replies(), cell = v => `"${String(v || "").replace(/^(?=[=+\-@\t])/, "'").replace(/"/g, '""')}"`, Q = W.churang, talk = Q.filter(q => q.reply);
    const rows = [["도착", ...Q.map(q => q.ask), ...talk.map(q => `라그의 대답: ${q.label}`)], ...shelf().map(x => [new Date(x.at * 1000).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }), ...Q.map(q => q.id === "name" ? x.name : x.a[q.id]), ...talk.map(q => (R[x.id + q.id] || {}).text)])];
    download("2027 새해 다짐.csv", rows.map(r => r.map(cell).join(",")).join("\r\n"));
  }

  // 방송 중에 방향키로도 넘긴다
  addEventListener("keydown", e => { if (e.key !== "ArrowRight" || e.repeat || e.defaultPrevented || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return; const b = document.querySelector(".slide:not(.entering) [data-next]"); if (b) b.click(); });
  // 화면 높이에 맞춰 그림과 글자 크기를 정한다. 휴대폰 자판이 올라오면 남은 자리에 맞춰 줄인다
  const root = document.documentElement, st = document.getElementById("stage").style, v = window.visualViewport;
  const fit = () => {
    if (v && v.scale > 1.05) return;
    const h = v ? v.height : innerHeight; root.style.setProperty("--h", h / 100 + "px"); root.classList.toggle("short", h < 500);
    if (v) { st.top = v.offsetTop + "px"; st.height = h + "px"; st.bottom = "auto"; }
  };
  fit(); (v || window).addEventListener("resize", fit); if (v) v.addEventListener("scroll", fit);

  // ================= 시작 =================
  const enter = async () => {
    try { await P.watch(onBox); home(); I.load("assets/bg/many.webp"); I.load("assets/bg/dawn.webp"); } catch (e) {
      console.warn(e);
      to(() => wire(slide(`${head("라그의 보관함", "보관함을 열지 못했어요", "인터넷 연결을 확인하고 다시 눌러 주세요. 맡아 둔 다짐은 그대로 있습니다.", "", hero("rag-sleep"))}${btn("retry", "다시 열기")}`), { retry: () => location.reload() }), "home");
    }
  };
  (async () => {
    const at = P.where();
    if (at.what === "key") history.replaceState(null, "", location.pathname);    // 열쇠는 주소창에 남기지 않는다
    addEventListener("hashchange", () => location.reload());
    await Promise.race([Promise.all([P.sync(), I.load("assets/crowd.webp"), I.load("assets/face.webp")]), wait(2500)]);
    newYearWatch();
    if (at.what === "preview") return startDemo();
    if (at.what === "fan") return fan(at);
    if (at.what === "key") {
      if (!P.hasKey() || P.get("key") === at.key) { P.useKey(at.key); return enter(); }
      return to(() => wire(slide(`${head("열쇠", "이 브라우저에는 다른 열쇠가 있어요", "바꾸면 지금 있던 보관함은 이 브라우저에서 더 열 수 없습니다.")}<div class="row">${btn("keep", "그대로 두기")}${btn("swap", "새 열쇠로 바꾸기", "go sub")}</div>`), { keep: enter, swap() { P.useKey(at.key); enter(); } }), "home");
    }
    return P.hasKey() ? enter() : gate();
  })();
})();
