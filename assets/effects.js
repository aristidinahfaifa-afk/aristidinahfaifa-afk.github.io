/* Effets du modèle « aris », inspirés de portfolio-master :
   nom qui apparaît lettre par lettre, disciplines qui défilent, sphère animée (WebGL),
   apparitions au défilement, lueur sur les cartes.
   Tout reste lisible sans JavaScript et respecte « réduire les animations ». */
(function () {
  "use strict";
  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Nom : les lettres montent doucement, l'une après l'autre.
  var js = "IntersectionObserver" in window && !reduce;
  if (js) root.classList.add("js-fx");
  document.querySelectorAll("[data-split]").forEach(function (el) {
    var words = el.textContent.trim().split(/\s+/);
    var i = 0;
    el.innerHTML = words.map(function (w, wi) {
      return '<span class="w w' + wi + '">' + w.split("").map(function (c) {
        return '<span class="ch" style="--i:' + (i++) + '">' + c + "</span>";
      }).join("") + "</span>";
    }).join(" ");
  });

  // Disciplines : un mot glisse vers le haut, le suivant arrive par le bas.
  var rot = document.querySelector("[data-rotator]");
  if (rot && !reduce) {
    var words = rot.getAttribute("data-rotator").split("|");
    var k = 0;
    setInterval(function () {
      var cur = rot.querySelector(".rot-word.is-in");
      k = (k + 1) % words.length;
      var next = document.createElement("span");
      next.className = "rot-word is-pre";
      next.textContent = words[k];
      rot.appendChild(next);
      next.getBoundingClientRect();
      next.className = "rot-word is-in";
      if (cur) {
        cur.className = "rot-word is-out";
        setTimeout(function () { if (cur.parentNode) cur.parentNode.removeChild(cur); }, 800);
      }
    }, 2800);
  }

  // Filtres par domaine (projets, notes).
  document.querySelectorAll("[data-domain-filters]").forEach(function (box) {
    var grid = document.querySelector('[data-domain-grid="' + box.getAttribute("data-domain-filters") + '"]');
    if (!grid) return;
    box.addEventListener("click", function (e) {
      var b = e.target.closest("[data-domain]");
      if (!b) return;
      var v = b.getAttribute("data-domain");
      box.querySelectorAll("[data-domain]").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      Array.prototype.forEach.call(grid.children, function (card) {
        var d = (card.getAttribute("data-domains") || "").split(" ");
        card.hidden = !(v === "all" || d.indexOf(v) !== -1);
        if (!card.hidden) card.classList.add("in");
      });
    });
  });

  // Sélecteur de palette (temporaire, le temps de choisir).
  var picker = document.querySelector("[data-palette-picker]");
  if (picker) {
    var sync = function () {
      var p = root.getAttribute("data-palette");
      picker.querySelectorAll("[data-set-palette]").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-set-palette") === p ? "true" : "false"); });
    };
    sync();
    picker.addEventListener("click", function (e) {
      var b = e.target.closest("[data-set-palette]");
      if (!b) return;
      root.setAttribute("data-palette", b.getAttribute("data-set-palette"));
      try { localStorage.setItem("palette", b.getAttribute("data-set-palette")); } catch (err) { /* stockage indisponible */ }
      sync();
    });
  }

  // Apparition des blocs au défilement, avec un léger décalage entre voisins.
  var revealables = document.querySelectorAll("[data-reveal]");
  if (js && revealables.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var sibs = e.target.parentNode ? Array.prototype.indexOf.call(e.target.parentNode.children, e.target) : 0;
        e.target.style.setProperty("--d", Math.min(sibs, 5) * 0.08 + "s");
        e.target.classList.add("in");
        io.unobserve(e.target);
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    revealables.forEach(function (el) { io.observe(el); });
  }

  // Publications : filtre par type et copie BibTeX (repris du modèle RB).
  var box = document.querySelector("[data-pub-filters]");
  if (box) {
    var items = document.querySelectorAll("[data-pub-type]");
    box.addEventListener("click", function (e) {
      var b = e.target.closest("[data-pub-filter]");
      if (!b) return;
      var v = b.getAttribute("data-pub-filter");
      box.querySelectorAll("[data-pub-filter]").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      items.forEach(function (it) { it.hidden = !(v === "all" || it.getAttribute("data-pub-type") === v); });
    });
  }
  document.querySelectorAll("[data-copy]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var code = btn.parentNode.querySelector("code");
      if (!code || !navigator.clipboard) return;
      navigator.clipboard.writeText(code.textContent).then(function () {
        var old = btn.textContent; btn.textContent = btn.getAttribute("data-done");
        setTimeout(function () { btn.textContent = old; }, 1600);
      });
    });
  });

  // Email affiché sans apparaître en clair dans le code (moins de spam).
  document.querySelectorAll("[data-mail-u]").forEach(function (el) {
    var addr = el.getAttribute("data-mail-u") + "@" + el.getAttribute("data-mail-d");
    if (el.tagName === "A") el.setAttribute("href", "mailto:" + addr);
    if (el.hasAttribute("data-mail-show")) el.textContent = addr;
  });

  // Ouvrir / fermer le choix des couleurs.
  var palBtn = document.querySelector("[data-palette-toggle]");
  if (palBtn && picker) {
    palBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = picker.hasAttribute("hidden");
      if (open) picker.removeAttribute("hidden"); else picker.setAttribute("hidden", "");
      palBtn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    document.addEventListener("click", function (e) {
      if (!picker.hasAttribute("hidden") && !picker.contains(e.target) && e.target !== palBtn) { picker.setAttribute("hidden", ""); palBtn.setAttribute("aria-expanded", "false"); }
    });
  }

  // Cellules qui se regroupent par type, comme une carte de cellules uniques
  // (scRNA-seq) : chaque cellule a une membrane et un noyau, les groupes se
  // forment, se dispersent puis se reforment autrement. La souris les écarte.
  var canvas = document.querySelector("[data-clusters]");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var stage = canvas.parentNode;
  var W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
  var photo = document.querySelector(".hero-photo");
  var hole = { x: 0, y: 0, r: 0 }, minX = 0, maxX = 0;
  var heroText = document.querySelector(".hero-text"), heroBox = stage.parentNode;
  function resize() {
    W = stage.clientWidth; H = stage.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + "px"; canvas.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var cr = canvas.getBoundingClientRect();
    if (photo) {
      var pr = photo.getBoundingClientRect();
      hole = { x: pr.left - cr.left + pr.width / 2, y: pr.top - cr.top + pr.height / 2, r: pr.width / 2 + 10 };
    } else hole = { x: W * 0.55, y: H * 0.5, r: 0 };
    // Zone libre : à droite du texte, à l'intérieur du cadre.
    minX = 10; maxX = W - 10;
    if (heroText && window.innerWidth > 860) minX = Math.max(10, heroText.getBoundingClientRect().right - cr.left + 20);
    if (heroBox) maxX = Math.min(W - 10, heroBox.getBoundingClientRect().right - cr.left - 10);
  }
  resize();

  var colors = [];
  function readColors() {
    var cs = getComputedStyle(root);
    var dark = root.getAttribute("data-theme") === "dark";
    var a1 = cs.getPropertyValue("--accent-rgb").trim() || "35, 64, 142", a2 = cs.getPropertyValue("--accent2-rgb").trim() || "217, 83, 58";
    colors = [a1, dark ? "240, 130, 175" : "190, 60, 110", dark ? "175, 155, 255" : "110, 80, 200", dark ? "110, 220, 190" : "30, 140, 120", dark ? "240, 200, 110" : "180, 130, 30"];
  }
  readColors();
  new MutationObserver(readColors).observe(root, { attributes: true, attributeFilter: ["data-theme", "data-palette"] });

  function gauss() { var u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

  var N = W < 500 ? 55 : 110;
  var cells = [];
  for (var i = 0; i < N; i++) {
    cells.push({ x: Math.random() * W, y: Math.random() * H, tx: 0, ty: 0, vx: 0, vy: 0, c: i % 5,
      r: (W < 500 ? 3.5 : 5) + Math.random() * (W < 500 ? 3 : 5), ph: Math.random() * 6.28, nx: (Math.random() - .5) * .5, ny: (Math.random() - .5) * .5 });
  }
  var phase = "cluster", k = 4, phaseStart = performance.now(), mix = 0;
  function place() {
    var centers = [], off = Math.random() * Math.PI * 2, ring = hole.r + Math.min(W, H) * 0.16;
    for (var j = 0; j < k; j++) {
      var a = off + j * 2 * Math.PI / k + (Math.random() - .5) * .4;
      centers.push({ x: Math.max(minX + 50, Math.min(maxX - 50, hole.x + Math.cos(a) * ring)), y: hole.y + Math.sin(a) * ring * 0.9, s: Math.min(W, H) * (0.045 + Math.random() * .025) });
    }
    cells.forEach(function (p, idx) {
      if (phase === "cluster") {
        p.c = idx % k;
        var ce = centers[p.c];
        p.tx = ce.x + gauss() * ce.s; p.ty = ce.y + gauss() * ce.s;
      } else {
        p.tx = minX + Math.random() * (maxX - minX); p.ty = H * 0.05 + Math.random() * H * 0.9;
      }
      p.tx = Math.max(minX + p.r, Math.min(maxX - p.r, p.tx));
    });
  }
  place();
  function next(now) {
    if (phase === "cluster") phase = "scatter";
    else { phase = "cluster"; k = 3 + Math.floor(Math.random() * 3); }
    phaseStart = now; place();
  }

  var mouse = { x: -9999, y: -9999 };
  window.addEventListener("pointermove", function (e) {
    var r = canvas.getBoundingClientRect();
    mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
  }, { passive: true });
  window.addEventListener("resize", function () { resize(); place(); });

  function drawCell(p, now) {
    var col = colors[p.c % colors.length];
    var wob = 1 + 0.06 * Math.sin(now / 700 + p.ph);
    var rx = p.r * wob, ry = p.r * (2 - wob);
    var sat = phase === "cluster" ? 0.4 + 0.6 * mix : 1 - 0.6 * mix;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.ph);
    // Cytoplasme : dégradé doux vers la membrane.
    var g = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(rx, ry));
    g.addColorStop(0, "rgba(" + col + "," + (0.10 + 0.12 * sat) + ")");
    g.addColorStop(0.75, "rgba(" + col + "," + (0.16 + 0.18 * sat) + ")");
    g.addColorStop(1, "rgba(" + col + "," + (0.05 + 0.08 * sat) + ")");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    // Membrane.
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(" + col + "," + (0.35 + 0.45 * sat) + ")";
    ctx.stroke();
    // Noyau.
    ctx.fillStyle = "rgba(" + col + "," + (0.55 + 0.4 * sat) + ")";
    ctx.beginPath(); ctx.arc(p.nx * p.r, p.ny * p.r, p.r * 0.36, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function step(now, dt) {
    var held = now - phaseStart;
    if ((phase === "cluster" && held > 6500) || (phase === "scatter" && held > 2800)) next(now);
    mix = Math.min(1, (now - phaseStart) / 1800);
    for (var a = 0; a < cells.length; a++) {
      var p = cells[a];
      var ax = (p.tx - p.x) * 0.01, ay = (p.ty - p.y) * 0.01;
      // Les cellules se touchent sans se chevaucher (comme un tissu).
      for (var b = a + 1; b < cells.length; b++) {
        var q = cells[b], dx = q.x - p.x, dy = q.y - p.y, min = p.r + q.r + 1.5, d2 = dx * dx + dy * dy;
        if (d2 < min * min && d2 > 0.01) {
          var d = Math.sqrt(d2), push = (min - d) / d * 0.25;
          p.vx -= dx * push; p.vy -= dy * push; q.vx += dx * push; q.vy += dy * push;
        }
      }
      // La photo reste dégagée.
      var hx = p.x - hole.x, hy = p.y - hole.y, hd = Math.sqrt(hx * hx + hy * hy) || 1, hr = hole.r + p.r;
      if (hd < hr) { ax += hx / hd * (hr - hd) * 0.08; ay += hy / hd * (hr - hd) * 0.08; }
      if (p.x < minX + p.r) ax += (minX + p.r - p.x) * 0.05;
      if (p.x > maxX - p.r) ax -= (p.x - maxX + p.r) * 0.05;
      // La souris écarte les cellules.
      var mx = p.x - mouse.x, my = p.y - mouse.y, m2 = mx * mx + my * my;
      if (m2 < 8000) { var md = Math.sqrt(m2) || 1, f = (8000 - m2) / 8000 * 1.5; ax += mx / md * f; ay += my / md * f; }
      p.vx = (p.vx + ax * dt) * 0.86; p.vy = (p.vy + ay * dt) * 0.86;
    }
    cells.forEach(function (p) {
      p.x += p.vx * dt + Math.sin(now / 900 + p.ph * 3) * 0.06;
      p.y += p.vy * dt + Math.cos(now / 1100 + p.ph * 2) * 0.06;
      p.ph += 0.002 * dt;
      if (p.x < minX + p.r) { p.x += (minX + p.r - p.x) * 0.2; p.vx = Math.abs(p.vx) * 0.5; }
      if (p.x > maxX - p.r) { p.x -= (p.x - maxX + p.r) * 0.2; p.vx = -Math.abs(p.vx) * 0.5; }
    });
  }

  function draw(now) {
    ctx.clearRect(0, 0, W, H);
    cells.forEach(function (p) { drawCell(p, now); });
  }

  if (reduce) { cells.forEach(function (p) { p.x = p.tx; p.y = p.ty; }); mix = 1; draw(performance.now()); canvas.classList.add("is-ready"); return; }
  var visible = true;
  if ("IntersectionObserver" in window) new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }).observe(stage);
  var last = performance.now();
  function loop(now) {
    requestAnimationFrame(loop);
    if (!visible) { phaseStart += now - last; last = now; return; }
    var dt = Math.min(48, now - last) / 16.7; last = now;
    step(now, dt); draw(now);
  }
  requestAnimationFrame(loop);
  requestAnimationFrame(function () { canvas.classList.add("is-ready"); });
})();

/* Menu « priorité » : sur grand écran, les rubriques qui ne tiennent pas vont dans les trois traits */
(function () {
  var nav = document.getElementById("site-menu");
  var ul = nav && nav.querySelector(":scope > ul");
  if (!ul) return;
  var toggleIcon = document.querySelector("[data-menu-toggle] .when-closed");
  var more = document.createElement("div");
  more.className = "nav-more"; more.hidden = true;
  more.innerHTML = '<button class="nav-more-btn" type="button" aria-expanded="false" aria-label="Plus de rubriques" title="Plus de rubriques">' + (toggleIcon ? toggleIcon.innerHTML : "☰") + '</button><ul class="nav-more-list" hidden></ul>';
  nav.appendChild(more);
  var btn = more.querySelector("button"), list = more.querySelector("ul");
  var items = Array.prototype.slice.call(ul.children);
  function close() { list.hidden = true; btn.setAttribute("aria-expanded", "false"); }
  btn.addEventListener("click", function (e) { e.stopPropagation(); var open = list.hidden; list.hidden = !open; btn.setAttribute("aria-expanded", open ? "true" : "false"); });
  document.addEventListener("click", function (e) { if (!more.contains(e.target)) close(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
  list.addEventListener("click", function (e) { if (e.target.closest("a")) close(); });
  function layout() {
    items.forEach(function (li) { ul.appendChild(li); });
    more.hidden = true; close();
    if (window.innerWidth <= 760) return;
    var avail = nav.clientWidth;
    if (ul.scrollWidth <= avail) return;
    more.hidden = false;
    var room = avail - more.offsetWidth - 8;
    var moved = [];
    for (var i = items.length - 1; i > 0 && ul.scrollWidth > room; i--) { moved.unshift(items[i]); ul.removeChild(items[i]); }
    moved.forEach(function (li) { list.appendChild(li); });
  }
  var t; window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(layout, 80); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
  window.addEventListener("load", layout);
  layout();
})();
