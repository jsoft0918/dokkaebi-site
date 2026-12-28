(function () {
  "use strict";
  // 영상이 있는 페이지: 보일 때만 소리 없이 돈다
  document.querySelectorAll("video").forEach(function (v) {
    v.muted = true;
    new IntersectionObserver(function (e) {
      if (e[0].isIntersecting) v.play().catch(function () {}); else v.pause();
    }, { threshold: 0.2 }).observe(v);
  });

  // 15초 도깨비 잡기: 빨간 도깨비 +1, 파란 도깨비 -1 (게임의 "두더지 잡기"와 같은 규칙, 0 밑으로는 안 내려간다)
  var toy = document.querySelector(".toy");
  if (!toy) return;
  function q(s) { return toy.querySelector(s); }
  var TIME = 15, d = toy.dataset, board = q(".board"), startBox = q(".toy-start"), endBox = q(".toy-end");
  var go = startBox.querySelector("button"), cd = q(".toy-cd"), counter = q(".toy-n"), clock = q(".clock"), bar = q(".toy-bar i");
  var playing = false, counting = false, left, score, wait, last, away;
  var holes = [].map.call(toy.querySelectorAll(".hole"), function (el, i) {
    return { el: el, img: el.querySelector("img"), n: i + 1, up: false, fake: false, stay: 0, rest: 0 };
  });
  ["dokkaebi", "fake"].forEach(function (n) { new Image().src = d.img + n + ".png"; });

  function label(h) { h.el.setAttribute("aria-label", d.hole + " " + h.n + (h.up ? " " + (h.fake ? d.blue : d.red) : "")); }
  function hide(h) { h.up = false; h.rest = 0.3; h.el.classList.remove("up"); label(h); }
  function show(h, fake, stay) {
    h.fake = fake; h.stay = stay; h.up = true;
    h.img.src = d.img + (fake ? "fake" : "dokkaebi") + ".png";
    h.el.classList.remove("hit"); h.el.classList.add("up"); label(h);
  }
  function pop(h, text, bad) {
    var p = document.createElement("span");
    p.className = "pop" + (bad ? " bad" : "");
    p.textContent = text;
    h.el.appendChild(p);
    setTimeout(function () { p.remove(); }, 700);
  }
  function tap(h) {
    if (!playing || !h.up) return;
    hide(h); h.el.classList.add("hit");
    setTimeout(function () { h.el.classList.remove("hit"); }, 180);
    if (h.fake) {
      score = Math.max(0, score - 1);
      pop(h, d.miss, true);
      board.classList.remove("oops"); void board.offsetWidth; board.classList.add("oops");
    } else {
      score++;
      pop(h, d.hit);
      if (navigator.vibrate) navigator.vibrate(20);
    }
    counter.textContent = score;
  }
  holes.forEach(function (h) {
    label(h);
    // 누르는 순간 잡는다. 키보드는 click(detail 0)으로 온다
    h.el.addEventListener("pointerdown", function (e) { if (playing) e.preventDefault(); tap(h); });
    h.el.addEventListener("click", function (e) { if (e.detail === 0) tap(h); });
  });

  function spawn() {
    var free = holes.filter(function (h) { return !h.up && h.rest <= 0; });
    if (!free.length) return;
    var t = 1 - left / TIME;   // 뒤로 갈수록 빨라진다
    show(free[Math.floor(Math.random() * free.length)], t > 0.2 && Math.random() < 0.22, 1.15 - 0.4 * t);
    wait = 0.62 - 0.24 * t;
  }
  function frame(now) {
    if (!playing) return;
    var dt = Math.max(0, now - last) / 1000;   // 실제로 흐른 시간: 화면이 느려도 한 판은 15초
    last = Math.max(last, now); left -= dt; wait -= dt;
    clock.textContent = Math.max(0, Math.ceil(left));
    bar.style.transform = "scaleX(" + Math.max(0, left / TIME) + ")";
    toy.classList.toggle("hurry", left < 5);
    if (left <= 0) return finish();
    holes.forEach(function (h) { if (h.up) { h.stay -= dt; if (h.stay <= 0) hide(h); } else h.rest -= dt; });
    if (wait <= 0) spawn();
    requestAnimationFrame(frame);
  }
  function start() {
    holes.forEach(hide);
    left = TIME; score = 0; wait = 0.35;
    counter.textContent = "0";
    startBox.hidden = endBox.hidden = true;
    playing = true; last = away = performance.now();
    requestAnimationFrame(frame);
  }
  // 다른 탭에 가 있던 시간은 세지 않는다
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) away = performance.now(); else if (playing) last += performance.now() - away;
  });
  function ready() {
    if (playing || counting) return;
    counting = true;
    endBox.hidden = true; startBox.hidden = false; go.hidden = true; cd.hidden = false;
    clock.textContent = TIME; bar.style.transform = ""; counter.textContent = "0"; toy.classList.remove("hurry");
    var n = 3;
    (function tick() {
      if (!n) { counting = false; go.hidden = false; cd.hidden = true; start(); return; }
      cd.textContent = n--;
      setTimeout(tick, 700);
    })();
  }
  function finish() {
    playing = false;
    toy.classList.remove("hurry");
    holes.forEach(hide);
    var best = score;
    try { best = Math.max(score, +localStorage.getItem("dk-best") || 0); localStorage.setItem("dk-best", best); } catch (e) {}
    q(".e-n").textContent = score;
    q(".e-b").textContent = best;
    // 연타하던 손가락이 바로 단추를 누르지 않게 잠깐 뒤에 보여 준다
    setTimeout(function () { endBox.hidden = false; }, 450);
  }
  go.addEventListener("click", ready);
  q(".again").addEventListener("click", ready);
  // 공유: 휴대폰은 공유 창, 없거나 실패하면 글과 주소를 복사 (이용자가 닫은 것은 실패가 아니다)
  q(".share").addEventListener("click", function () {
    var b = this, text = d.share.replace("{n}", score);
    function copy() {
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(text + " " + d.url).then(function () {
        var old = b.dataset.name || (b.dataset.name = b.textContent);
        b.textContent = d.copied;
        setTimeout(function () { b.textContent = old; }, 1800);
      }).catch(function () {});
    }
    if (!navigator.share) return copy();
    navigator.share({ text: text, url: d.url }).catch(function (e) { if (e.name !== "AbortError") copy(); });
  });

  // 시작 전에는 두 마리가 나와 있다
  show(holes[0], false, 0); show(holes[2], true, 0);
})();
