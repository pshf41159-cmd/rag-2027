// 답에 어울리는 그림을 고르고 움직인다. 그림은 모두 전에 만들어 둔 추랑이와 라그 그림이다.
//  assets/pic/<이름>.webp  두 동작이 나란히 (왼쪽 평소, 오른쪽 반응)
//  assets/face.webp        얼굴 36가지 (9칸 4줄, WORDS.who 차례)
//  assets/crowd.webp       작은 온몸 36가지, 두 동작씩 (12칸 6줄)
window.PIC = (() => {
  "use strict";
  const W = window.WORDS, had = new Map();
  const url = id => `assets/pic/${id}.webp`;
  const load = src => { if (!had.has(src)) had.set(src, new Promise(ok => { const i = new Image(); i.onload = i.onerror = () => ok(); i.src = src; })); return had.get(src); };
  const ready = ids => ids.forEach(id => id && load(url(id)));

  // 이름마다 정해진 추랑이. 이름이 같으면 추랑이 화면에서도 라그 화면에서도 같은 추랑이가 나온다
  const num = name => { let h = 7; for (const c of String(name).trim()) h = (h * 33 + c.codePointAt(0)) % 1000003; return h % W.who.length; };
  const face = (name, cls = "") => {
    const n = num(name); return `<i class="face ${cls}" style="background-position:${n % 9 * 12.5}% ${Math.floor(n / 9) * 100 / 3}%"></i>`;
  };
  const mini = name => { const n = num(name) * 2; return `--c:${n % 12};--r:${Math.floor(n / 12)}`; };
  const img = (id, cls = "") => `<i class="pic ${cls}" data-pic="${id}" style="background-image:url(${url(id)})"></i>`;

  // 질문과 답에 맞는 그림
  const of = (q, v) => {
    const t = String(v || "").trim();
    if (q.id === "name") return t ? W.who[num(t)] : q.pic;
    if (q.pics) return q.pics[Math.max(0, q.options.indexOf(t))];
    if (t && !q.fix) for (const [word, id] of q.id === "word" ? [...W.feel, ...W.look] : W.look) if (word.test(t)) return id;
    return q.pic;
  };

  // 바뀔 때 통통, 반응할 때 폴짝
  const pop = el => el.animate([{ transform: "scale(.72)" }, { transform: "scale(1.1,.92)", offset: .45 }, { transform: "scale(.96,1.05)", offset: .72 }, { transform: "none" }], { duration: 420, easing: "ease-out" });
  const act = (el, on = true) => {
    if (!el || el.classList.contains("act") === on) return;
    el.classList.toggle("act", on);
    if (on) el.animate([{ transform: "scale(1.08,.9)" }, { transform: "translateY(-13%) scale(.95,1.07)", offset: .4 }, { transform: "translateY(0) scale(1.07,.93)", offset: .76 }, { transform: "none" }], { duration: 460, easing: "ease-out" });
  };
  const swap = async (el, id) => {
    if (!el || (el.dataset.want || el.dataset.pic) === id) return;
    el.dataset.want = id; await load(url(id));
    if (el.dataset.want !== id) return;
    el.classList.remove("act"); el.dataset.pic = id; el.style.backgroundImage = `url(${url(id)})`; pop(el);
  };
  const rag = (cls = "") => `<i class="face rag ${cls}"></i>`;
  // 가만히 두어도 하나씩 돌아가며 반응한다. 화면이 넘어가면 멈춘다
  const live = root => {
    let on = false;
    const id = setInterval(() => {
      if (root.isConnected) on = true; else { if (on) clearInterval(id); return; }
      const all = root.querySelectorAll(".pic"), p = all[Math.floor(Math.random() * all.length)]; if (!p || document.hidden) return;
      act(p); setTimeout(() => act(p, false), 900);
    }, 2100);
    return root;
  };
  return { url, load, ready, num, face, rag, mini, img, of, act, swap, live };
})();
