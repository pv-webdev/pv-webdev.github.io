"use strict";
// Contact links: fill in when the profiles are ready. Empty ones are not shown.
const CONTACT = { useme: "https://useme.com/pl/roles/contractor/pv-webdev,739271/", upwork: "https://www.upwork.com/freelancers/~01355da070db4a523e", email: "", github: "https://github.com/pv-webdev" };
const USER = "pv-webdev";

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const LANGS = Object.keys(I18N);
let lang = (() => {
  try { const s = localStorage.getItem("hub-lang"); if (LANGS.includes(s)) return s; } catch {}
  for (const l of navigator.languages || []) { const c = l.slice(0, 2).toLowerCase(); if (LANGS.includes(c)) return c; }
  return "pl";
})();
const t = k => I18N[lang][k] ?? I18N.pl[k] ?? k;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

$$("[data-href]").forEach(a => {
  const [kind, repo] = a.dataset.href.split(":");
  // demo: relative, so it works on GitHub Pages (pv-webdev.github.io/<repo>/) and with serve.py locally
  a.href = kind === "demo" ? `${repo}/` : `https://github.com/${USER}/${repo}`;
});

// demo buttons open their project through the 3D portal (plain link when 3D is off or with Ctrl/Cmd click)
document.addEventListener("click", async e => {
  const a = e.target.closest('a[data-href^="demo:"]');
  if (!a || !window.hubPortal || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  // a slow graphics card must not hold the link back
  await Promise.race([window.hubPortal(a.dataset.href.split(":")[1], a), new Promise(r => setTimeout(r, 1600))]);
  location.href = a.href;
});

function applyLang(code) {
  lang = code;
  try { localStorage.setItem("hub-lang", code); } catch {}
  document.documentElement.lang = code;
  document.title = t("meta.title");
  $("#lang").value = code;
  $$("[data-i18n]").forEach(el => (el.textContent = t(el.dataset.i18n)));
  $$("[data-i18n-attr]").forEach(el => el.dataset.i18nAttr.split(",").forEach(p => { const [a, k] = p.split(":"); el.setAttribute(a, t(k)); }));
  const icons = { useme: "ph-briefcase", upwork: "ph-briefcase", email: "ph-envelope-simple", github: "ph-github-logo" };
  $("[data-contacts]").innerHTML = Object.entries(CONTACT).filter(([, v]) => v).map(([k, v], i) =>
    `<a class="btn ${i ? "btn-line" : "btn-accent"}" href="${k === "email" ? "mailto:" + v : v}"${k === "email" ? "" : ' target="_blank" rel="noopener"'}><i class="ph ${icons[k]}" aria-hidden="true"></i>${t("c." + k)}</a>`).join("");
}
$("#lang").addEventListener("change", e => applyLang(e.target.value));

/* header turns solid once the headline scrolls away */
new IntersectionObserver(([e]) => $("[data-top]").classList.toggle("solid", !e.isIntersecting), { rootMargin: "-80px 0px 0px 0px" }).observe($(".hero h1"));

/* hero screenshots follow the pointer (mouse only, motion allowed) */
const shots = $("[data-shots]");
if (matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) {
  let raf = 0;
  window.addEventListener("pointermove", e => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      shots.style.setProperty("--mx", ((e.clientX / innerWidth) - .5) * 2);
      shots.style.setProperty("--my", ((e.clientY / innerHeight) - .5) * 2);
    });
  }, { passive: true });
}

const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .15 });
$$(".reveal").forEach(el => io.observe(el));
applyLang(lang);

/* projects: the page inside each frame moves as you scroll past it. Wide screens pin the scene, phones just pass by */
const scenes = $$(".scene").map(el => ({ el, frame: el.querySelector(".frame"), img: el.querySelector(".frame img") }));
const pinned = matchMedia("(min-width: 1061px) and (min-height: 600px)");
let panRaf = 0;
const pan = () => {
  panRaf = 0;
  for (const { el, frame, img } of scenes) {
    const r = el.getBoundingClientRect();
    if (r.bottom < -200 || r.top > innerHeight + 200) continue;
    const p = pinned.matches ? -r.top / (r.height - innerHeight) : (innerHeight * 0.75 - r.top) / r.height;
    img.style.transform = `translateY(${-Math.min(1, Math.max(0, p)) * Math.max(0, img.offsetHeight - frame.clientHeight)}px)`;
  }
};
const askPan = () => { if (!panRaf) panRaf = requestAnimationFrame(pan); };
addEventListener("scroll", askPan, { passive: true });
addEventListener("resize", askPan);
scenes.forEach(x => x.img.addEventListener("load", askPan));
askPan();

/* the phone menu closes once a section is picked */
$("#menu").addEventListener("click", e => { if (e.target.closest("a") && $("#menu").matches(":popover-open")) $("#menu").hidePopover(); });

/* the torch: only with a mouse; the bits are scattered over the whole page so they scroll with it */
if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
  const torch = document.createElement("div");
  torch.className = "torch";
  torch.setAttribute("aria-hidden", "true");
  document.body.prepend(torch);
  const BITS = ["Pizza z ognia w 90 s", "=SUMPRODUCT(D2:D480)", "£49.90 ▼ 12.4%", "07:00 cron ✓", "wa.me/?text=Zamówienie", "new THREE.Mesh()", 
    "GET /robots.txt 200", "zamówienie #1042", "1 234,50 zł → 1234.5", "<canvas data-3d>", "git push origin main", "await api.get('/orders')",
    "SELECT min(price) FROM history", "Raport_sprzedazy.xlsx", "lerp: 0.085", "450°C · 48 h", "fetch(\"report-pl.xlsx\")", "font: Unbounded 700",
    "Δ +32 drożej", "row 472 · OK", "UTF-8 / Windows-1250", "useme.com ✓ faktura", "perspective(1400px)", "#ff9a6c", "IntersectionObserver", "const portal = …"];
  const scatter = () => {
    const H = document.documentElement.scrollHeight, W = innerWidth;
    let html = "";
    for (let y = 120, i = 0; y < H; y += 90 + ((i * 53) % 80), i++) {
      const x = ((i * 337) % 100) / 100 * (W - 220) + 20;
      html += i % 4 === 3 ? `<i style="left:${x}px;top:${y}px"></i>` : `<span class="${i % 3 ? "" : "k"}" style="left:${x}px;top:${y}px">${BITS[i % BITS.length]}</span>`;
    }
    torch.innerHTML = html;
  };
  let cx = -999, cy = -999, raf = 0;
  const paint = () => { raf = 0; torch.style.setProperty("--tx", `${cx}px`); torch.style.setProperty("--ty", `${cy + scrollY}px`); };
  const ask = () => { if (!raf) raf = requestAnimationFrame(paint); };
  addEventListener("pointermove", e => { if (e.pointerType !== "mouse") return; cx = e.clientX; cy = e.clientY; torch.classList.add("on"); ask(); }, { passive: true });
  addEventListener("scroll", ask, { passive: true });
  document.addEventListener("pointerleave", () => torch.classList.remove("on"));
  addEventListener("load", scatter);
  addEventListener("resize", () => { clearTimeout(scatter.t); scatter.t = setTimeout(scatter, 200); });
  scatter();
}
