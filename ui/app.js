/* PeripheralsForAll · interfaz (JS plano, sin build).
   Habla con el backend Rust a través de Tauri (window.__TAURI__, withGlobalTauri):
     invoke("comando", {args})  → los mismos comandos de src-tauri/src/commands.rs
     eventos: app-log, dongle-keepalive-status, tft-upload-progress
   Toda la vista se dibuja desde el estado S con render(); las acciones van por atributos data-a. */

const TA = window.__TAURI__;
const call = (cmd, args) => TA.core.invoke(cmd, args);
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const hex = (r, g, b) => "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, v | 0)).toString(16).padStart(2, "0")).join("");
const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const pad2 = (n) => String(n).padStart(2, "0");
const fechaIn = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const horaIn = (d) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;

/* ---------- vistas: número de tecla, ruta de la barra de título y grupo ---------- */
const VISTAS = [
  { id: "home", ruta: "~/pfa", grupo: null },
  { id: "lighting", ruta: "~/ak820/lighting", grupo: "kb" },
  { id: "perkey", ruta: "~/ak820/per-key", grupo: "kb" },
  { id: "tft", ruta: "~/ak820/tft", grupo: "kb" },
  { id: "macros", ruta: "~/ak820/macros", grupo: "kb" },
  { id: "device", ruta: "~/ak820/dongle", grupo: "kb" },
  { id: "scyrox", ruta: "~/scyrox", grupo: "mouse" },
  { id: "settings", ruta: "~/pfa/settings", grupo: "app" },
  { id: "logs", ruta: "tail -f pfa.log", grupo: "app" },
];

/* ---------- estado ---------- */
const S = {
  vista: "home", listo: false,
  cfg: null, cfgPath: "", ak: null, sx: null, sxCfg: null, ka: null, diag: null,
  keys: Array.from({ length: 144 }, (_, i) => ({ key_index: i, r: 51, g: 128, b: 204 })),
  macros: [], gal: [], logs: [],
  tftPath: "", tftUrl: null, up: null,
  opts: { fit_mode: "crop", brightness_pct: 100, speed_multiplier: 1, rotation_deg: 0 },
  sys: null, fecha: fechaIn(new Date()), hora: horaIn(new Date()),
  macroSel: 0, grabando: false, nuevaTecla: "", nuevoRetardo: 40,
  tool: "brush", brush: "#7f9db1",
  dpiSel: 0, dpiDraft: 800, dpiColor: "#7f9db1", debounce: 4,
  ocupado: {}, arrastre: false, abrirVersion: "v0.3.0",
  pres: { ak820pro: false, scyrox: false },
};

/* ¿Se muestra cada dispositivo? Solo si está conectado (USB/dongle visto en sysfs),
   salvo que el usuario elija «todos los compatibles» en el inicio. */
const verAk = () => !!(S.cfg?.app.show_all_devices || S.pres.ak820pro || S.ak?.connected || S.ak?.detected);
const verSx = () => !!(S.cfg?.app.show_all_devices || S.pres.scyrox || S.sx?.detected);
/* vistas visibles ahora, en orden: de aquí salen los números 1-9 */
const vistasVisibles = () => VISTAS.filter((v) => (v.grupo !== "kb" || verAk()) && (v.grupo !== "mouse" || verSx()));

/* ---------- avisos ---------- */
let toastT = 0;
function aviso(tipo, texto) {
  const el = $("#toast");
  el.className = "px on " + tipo;
  el.innerHTML = `<span class="lv">${{ success: "ok", error: "err", warning: "warn", info: "info" }[tipo] || tipo}</span>${esc(texto)}`;
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("on"), 4200);
}
async function intentar(fn, okMsg) {
  try { const r = await fn(); if (okMsg) aviso("success", okMsg); return r; }
  catch (e) { aviso("error", String(e)); throw e; }
}
async function ocupado(clave, fn) {
  if (S.ocupado[clave]) return;
  S.ocupado[clave] = true; render();
  try { return await fn(); } catch (_) {} finally { S.ocupado[clave] = false; render(); }
}

/* ---------- tema ---------- */
const TEMAS = { manga: "#7f9db1", terminal: "#ecb08b" };
function aplicarTema() {
  const th = S.cfg?.ui_theme || {};
  const preset = th.preset === "terminal" ? "terminal" : "manga";
  document.documentElement.dataset.tema = preset;
  const accent = /^#[0-9a-f]{6}$/i.test(th.accent || "") && th.accent.toLowerCase() !== TEMAS[preset === "manga" ? "terminal" : "manga"] ? th.accent : TEMAS[preset];
  document.documentElement.style.setProperty("--acc", accent);
}
function guardarConfig(msg) { return intentar(() => call("save_config", { config: S.cfg }), msg); }

/* ---------- pequeños bloques de HTML ---------- */
const box = (titulo, cuerpo, extra = "", r = "") => `<section class="box ${extra}"><h3>${titulo}</h3>${r ? `<span class="r">${r}</span>` : ""}${cuerpo}</section>`;
const btn = (a, texto, { v = "", cls = "", dis = false, title = "" } = {}) =>
  `<button class="btn ${cls}" data-a="${a}" data-v="${esc(v)}"${dis ? " disabled" : ""}${title ? ` title="${esc(title)}"` : ""}>${texto}</button>`;
const opts = (a, lista, actual, { cls = "", dis = false } = {}) => `<div class="opts ${cls}">` + lista.map(([v, txt]) =>
  `<button class="opt${String(v) === String(actual) ? " sel" : ""}" data-a="${a}" data-v="${esc(v)}"${dis ? " disabled" : ""}>${txt}</button>`).join("") + `</div>`;
const chk = (a, texto, on, cls = "") => `<label class="chk ${cls}"><input type="checkbox" data-a="${a}"${on ? " checked" : ""}>${texto}</label>`;
const segsel = (a, min, max, val) => `<div class="segsel">` + Array.from({ length: max - min + 1 }, (_, i) =>
  `<i class="${i + min <= val ? "on" : ""}" data-a="${a}" data-v="${i + min}" title="${i + min}"></i>`).join("") + `</div>`;
const rng = (a, min, max, step, val) => `<input type="range" class="rng" data-a="${a}" min="${min}" max="${max}" step="${step}" value="${val}" style="--p:${((val - min) / (max - min)) * 100}%">`;
const segs = (pct, n = 20, color = "") => `<div class="segs"${color ? ` style="--c:${color}"` : ""}>` + Array.from({ length: n }, (_, i) => `<i class="${(i + 0.5) / n * 100 <= pct ? "on" : ""}"></i>`).join("") + `</div>`;
const dot = (est) => `<i class="dot ${est}"></i>`;
const copiable = (cmd) => `<pre class="cmd">${esc(cmd)}</pre><div class="fila" style="margin-top:8px">${btn("copiar", t("copy"), { v: cmd, cls: "chico" })}</div>`;

/* anillo de 60 segmentos (como el pomodoro de stream-base), lleno según pct */
function anillo(pct, centro, pie, mini = false) {
  const n = 60, on = pct == null ? 0 : Math.round((pct / 100) * n);
  const cls = pct == null ? "apagado" : pct <= 20 ? "bajo" : pct <= 40 ? "medio" : "";
  let ticks = "";
  for (let i = 0; i < n; i++) ticks += `<div class="tick${i % 5 === 0 ? " mj" : ""}" style="transform:rotate(${i * 6}deg)"><div class="seg${i < on ? " on" : ""}"></div></div>`;
  return `<div class="ring${mini ? " mini" : ""} ${cls}">${ticks}<div class="track"></div><div class="t"><b>${centro}</b>${pie ? `<small>${pie}</small>` : ""}</div></div>`;
}

/* ---------- estados resumidos ---------- */
function estAk() {
  const d = S.ak;
  if (d?.connected) return ["ok", d.connection_summary || t("connected")];
  if (d?.needs_udev) return ["warn", t("needs_udev")];
  return ["", t("not_connected")];
}
function estSx() {
  const s = S.sx;
  if (s?.mouse_online) return ["ok", s.battery_percent != null ? `${s.battery_percent}%` : s.connection_type_label];
  if (s?.needs_udev) return ["warn", t("needs_udev")];
  if (s?.detected) return ["acc", t("sleeping")];
  return ["", t("not_connected")];
}
function estKa() {
  const st = S.ka?.state;
  if (st === "active") return ["ok", t("ka_active")];
  if (st === "waiting_for_dongle") return ["acc", t("ka_waiting")];
  if (st === "permission_denied") return ["warn", t("ka_perm")];
  if (st === "error") return ["bad", t("ka_off")];
  return ["", t("ka_off")];
}

/* =====================================================================================
   VISTAS
   ===================================================================================== */
const V = {};

V.home = () => {
  const all = S.cfg?.app.show_all_devices;
  const akVivo = S.ak?.connected, akVisto = verAk();
  const sxVisto = verSx();
  const udev = S.ak?.needs_udev || S.sx?.needs_udev || S.ka?.state === "permission_denied";
  const [ea, ta] = estAk(), [es, ts] = estSx();
  const bat = S.sx?.battery_percent;
  let tarjetas = "";
  if (all || akVisto) tarjetas += `<section class="box dev${akVivo ? " vivo" : ""}" data-a="ir" data-v="lighting"><h3>ajazz ak820 pro</h3><span class="r">0c45</span>
      <div class="ico">⌨</div><div class="meta"><div class="nom">AK820 Pro</div><div class="s">${dot(ea)} ${esc(ta)}</div>
      <div class="mini-kb">${[13, 14, 13, 10].map((n) => `<div>${"<i></i>".repeat(n)}</div>`).join("")}</div></div><span class="m">→</span></section>`;
  if (all || sxVisto) tarjetas += `<section class="box dev${S.sx?.mouse_online ? " vivo" : ""}" data-a="ir" data-v="scyrox"><h3>scyrox v8 / v6</h3><span class="r">3554</span>
      ${anillo(bat, bat != null ? bat + "%" : "—", "", true)}<div class="meta"><div class="nom">${esc(S.sx?.model_name || "Scyrox V8")}</div>
      <div class="s">${dot(es)} ${esc(ts)}${S.sx?.charging ? ` · <span class="okc">${t("charging")}</span>` : ""}</div>${segs(bat ?? 0, 20, bat != null && bat <= 20 ? "var(--bad)" : "")}</div><span class="m">→</span></section>`;
  return `<div class="cab"><h2>${t("home_title")}</h2><div class="r">
      ${opts("filtro", [[0, t("home_only_connected")], [1, t("home_all")]], all ? 1 : 0)}
      ${btn("escanear", (S.ocupado.escanear ? `<span class="girar">◐</span> ` : "") + t("rescan"), { cls: "acc", dis: S.ocupado.escanear })}</div></div>
    <p class="s">${t("home_sub")}</p>
    ${udev ? box("udev", `<p class="s">${t("udev_banner")}</p><div class="fila" style="margin-top:10px">${btn("udev", t("install_udev"), { cls: "acc", dis: S.ocupado.udev })}</div>`, "warn") : ""}
    ${tarjetas ? `<div class="devs">${tarjetas}</div>` : box(t("home_title"), `<p class="s">${t("home_empty")}</p>`)}
    ${all ? box(t("catalog"), `<table class="diag"><tr><th>device</th><th>vid:pid</th><th></th><th></th></tr>
        <tr><td>Ajazz AK820 Pro</td><td class="m">0c45:8009 / 800a / fdfd</td><td>${dot(ea)} ${esc(ta)}</td><td>${btn("ir", t("open"), { v: "lighting", cls: "chico" })}</td></tr>
        <tr><td>Scyrox V8 / V6</td><td class="m">3554:f5f7 / f5f4 / f5f6</td><td>${dot(es)} ${esc(ts)}</td><td>${btn("ir", t("open"), { v: "scyrox", cls: "chico" })}</td></tr></table>`) : ""}`;
};

V.lighting = () => {
  const k = S.cfg.keyboard, dirs = MODO_DIRS[k.mode], h = hex(k.keyboard_rgb.r, k.keyboard_rgb.g, k.keyboard_rgb.b);
  const pal = ["#7f9db1", "#a9c0cf", "#9cb08a", "#ecb08b", "#d8b878", "#d98880", "#c39bd3", "#38bdf8", "#f472b6", "#ffffff"];
  return `<div class="cab"><h2>AK820 Pro<span class="sub">${t("nav_lighting")}</span></h2><div class="r">
      ${btn("luz-arcoiris", t("rainbow_on"))}${btn("luz-apagar", t("leds_off"))}${btn("luz-aplicar", t("apply_lighting"), { cls: "acc", dis: S.ocupado.luz })}</div></div>
    <div id="kbPrev">${tecladoHTML(S.tftUrl)}</div>
    ${box(t("effect"), opts("modo", Array.from({ length: 20 }, (_, i) => [i, `<span class="n">${pad2(i)}</span>${t("lm_" + i)}`]), k.mode, { cls: "rejilla" }), "", "20 modes")}
    <div class="cols">
      ${box(t("color"), `${chk("arcoiris", t("rainbow"), k.rainbow)}
        <div class="${k.rainbow ? "bloqueado" : ""}"><div class="fila" style="margin-top:12px"><input type="color" class="swatch" data-a="color-luz" value="${h}">
        <span><b>${h.toUpperCase()}</b> <span class="m">rgb(${k.keyboard_rgb.r}, ${k.keyboard_rgb.g}, ${k.keyboard_rgb.b})</span></span></div>
        <div class="pal" style="margin-top:12px">${pal.map((c) => `<i style="--c:${c}" class="${c === h ? "sel" : ""}" data-a="pal-luz" data-v="${c}"></i>`).join("")}</div></div>`)}
      ${box(`${t("brightness")} · ${t("speed")}`, `<div class="lbl">${t("brightness")}<b>${k.brightness} / 5</b></div>${segsel("brillo", 0, 5, k.brightness)}
        <div class="lbl" style="margin-top:14px">${t("speed")}<b>${k.speed} / 5</b></div>${segsel("velocidad", 0, 5, k.speed)}
        ${dirs ? `<div class="lbl" style="margin-top:14px">${t("direction")}</div>${opts("direccion", dirs.map((d) => [d, t("dir_" + d)]), k.direction)}` : ""}
        <div class="lbl" style="margin-top:14px">${t("auto_sleep")}</div>${opts("sueno", [0, 1, 2, 3].map((d) => [d, t("sleep_" + d)]), k.sleep_delay)}`)}
    </div>`;
};

V.perkey = () => {
  const pal = ["#7f9db1", "#ef4444", "#f97316", "#facc15", "#22c55e", "#14b8a6", "#6366f1", "#a855f7", "#ec4899", "#ffffff"];
  return `<div class="cab"><h2>AK820 Pro<span class="sub">${t("nav_perkey")}</span></h2><div class="r">${btn("matriz", t("upload_matrix"), { cls: "acc", dis: S.ocupado.matriz })}</div></div>
    <p class="s">${t("perkey_sub")}</p>
    <div class="cols">
      ${box(t("brush"), `${opts("tool", [["brush", t("brush")], ["eraser", t("eraser")], ["picker", t("picker")]], S.tool)}
        <div class="fila" style="margin-top:12px"><input type="color" class="swatch" data-a="pincel" value="${S.brush}"><b>${S.brush.toUpperCase()}</b></div>
        <div class="pal" style="margin-top:12px">${pal.map((c) => `<i style="--c:${c}" class="${c === S.brush ? "sel" : ""}" data-a="pal-pincel" data-v="${c}"></i>`).join("")}</div>`)}
      ${box(t("groups"), `<div class="fila">${btn("grupo", "WASD", { v: "wasd" })}${btn("grupo", t("arrows"), { v: "flechas" })}${btn("grupo", "F1–F12", { v: "frow" })}${btn("grupo", "1–=", { v: "numeros" })}</div>
        <div class="fila">${btn("llenar", t("fill_all"))}${btn("vaciar", t("clear_all"), { cls: "bad" })}</div>`)}
    </div>
    <div id="kbPaint">${tecladoHTML(S.tftUrl)}</div>
    ${box(t("palettes"), `<div class="fila">${[["fps", "FPS"], ["cyberpunk", "Cyberpunk"], ["ocean", "Ocean"], ["sunset", "Sunset"]].map(([v, n]) => btn("paleta", n, { v })).join("")}</div>`)}`;
};

V.tft = () => {
  const d = S.ak, listo = d?.display_available && d?.wired, up = S.up, subiendo = up?.uploading, o = S.opts, sys = S.sys;
  const fit = { crop: "cover", contain: "contain", stretch: "fill" }[o.fit_mode];
  const resp = sys.response_level === 1 ? t("hw_fastest") : sys.response_level === 5 ? t("hw_safest") : t("hw_balanced");
  return `<div class="cab"><h2>AK820 Pro<span class="sub">${t("nav_tft")}</span></h2><div class="r"><span class="s">${dot(listo ? "ok" : "warn")} ${listo ? t("tft_ready") : t("not_connected")}</span></div></div>
    ${listo ? "" : box("usb", `<p class="s">${t("tft_need_usb")}</p>`, "warn")}
    ${box(t("artwork"), `<div class="tft-wrap">
        <div class="tft-prev px${S.arrastre ? " drop" : ""}" data-a="examinar">${S.tftUrl ? `<img src="${S.tftUrl}" style="object-fit:${fit};filter:brightness(${o.brightness_pct}%);transform:rotate(${o.rotation_deg}deg)">` : `<div class="vacio">${t("drop_hint")}</div>`}</div>
        <div style="flex:1;min-width:280px">
          ${S.tftPath ? `<div class="m" style="overflow-wrap:anywhere;margin-bottom:10px">${esc(S.tftPath)}</div>` : ""}
          <div class="lbl">${t("fit")}</div>${opts("fit", [["crop", t("fit_crop")], ["contain", t("fit_contain")], ["stretch", t("fit_stretch")]], o.fit_mode)}
          <div class="lbl" style="margin-top:12px">${t("rotation")}</div>${opts("rot", [0, 90, 180, 270].map((r) => [r, r + "°"]), o.rotation_deg)}
          <div class="lbl" style="margin-top:12px">${t("img_brightness")}<b>${o.brightness_pct}%</b></div>${rng("brillo-img", 30, 150, 5, o.brightness_pct)}
          <div class="lbl" style="margin-top:12px">${t("gif_speed")}</div>${opts("gifvel", [0.5, 0.75, 1, 1.5, 2].map((s) => [s, s + "×"]), o.speed_multiplier)}
          ${subiendo ? `<div class="lbl" style="margin-top:14px">${t("uploading")}<b>${up.current_chunk} / ${up.total_chunks} · ${Math.round(up.progress * 100)}%</b></div>${segs(up.progress * 100, 40, "var(--acc)")}` : ""}
          <div class="fila" style="margin-top:16px">${btn("examinar", t("browse"), { dis: subiendo })}${btn("subir", t("flash"), { cls: "acc", dis: subiendo || !S.tftPath })}${btn("negro", t("blank"), { dis: subiendo || !d?.display_available })}</div>
          <p class="m" style="margin-top:12px">${t("fn_hint")}</p>
        </div></div>`, "", "slot 1 · rgb565")}
    <div class="cols">
      ${box(t("clock"), `<div class="lbl">PC<b id="ahora">${new Date().toLocaleString()}</b></div>
        <div class="fila">${btn("reloj", t("sync_clock"), { cls: "acc" })}</div>
        <div style="margin-top:10px">${chk("autoreloj", t("auto_sync"), S.cfg.app.auto_sync_clock)}</div>
        <div class="lbl" style="margin-top:14px">${t("custom_clock")}<span>${btn("hora-delta", "-1h", { v: -1, cls: "chico" })} ${btn("hora-delta", "+1h", { v: 1, cls: "chico" })} ${btn("hora-ahora", t("now"), { cls: "chico" })}</span></div>
        <div class="fila"><input type="date" class="inp" data-a="fecha" value="${S.fecha}"><input type="time" step="1" class="inp" data-a="hora" value="${S.hora}">${btn("reloj-manual", t("apply_clock"))}</div>
        <p class="m" style="margin-top:10px">${t("clock_note")}</p>`)}
      ${box(t("hw"), `${chk("sys-block_win", t("hw_block_win"), sys.block_win, "sw")}${chk("sys-block_alt_f4", t("hw_block_altf4"), sys.block_alt_f4, "sw")}
        ${chk("sys-block_alt_tab", t("hw_block_alttab"), sys.block_alt_tab, "sw")}${chk("sys-fn_toggle", t("hw_fn_toggle"), sys.fn_toggle, "sw")}
        <div class="lbl" style="margin-top:12px">${t("auto_sleep")}</div>${opts("sys-sueno", [0, 1, 2, 3].map((d) => [d, t("sleep_" + d)]), sys.sleep_delay)}
        <div class="lbl" style="margin-top:12px">${t("hw_response")}<b>${sys.response_level} / 5 · ${resp}</b></div>${segsel("sys-resp", 1, 5, sys.response_level)}
        <div class="fila" style="margin-top:14px">${btn("sys-aplicar", t("apply"), { cls: "acc" })}</div>`)}
    </div>
    ${box(t("gallery"), S.gal.length ? `<p class="m" style="margin-bottom:12px">${t("gallery_note")}</p><div class="gal">${S.gal.map((g, i) => `
        <div class="it${g.path === S.tftPath ? " sel" : ""}"><img src="${g.data_url}" alt=""><div class="nm" title="${esc(g.filename)}">${g.is_gif ? '<span class="accc">gif</span> ' : ""}${esc(g.filename)}</div>
        <div class="m" style="font-size:11px">${(g.size_bytes / 1024).toFixed(1)} KB</div>
        <div class="fila">${btn("gal-elegir", t("select"), { v: i, cls: "chico" })}${btn("gal-subir", "↑", { v: i, cls: "chico", dis: subiendo, title: t("flash") })}${btn("gal-borrar", "×", { v: i, cls: "chico bad", title: t("delete") })}</div></div>`).join("")}</div>`
      : `<p class="s">${t("gallery_empty")}</p>`, "", btn("gal-refrescar", "↻", { cls: "chico" }))}`;
};

V.macros = () => {
  const m = S.macros[S.macroSel];
  return `<div class="cab"><h2>AK820 Pro<span class="sub">${t("nav_macros")}</span></h2><div class="r">${btn("macros-guardar", t("save_macros"), { cls: "acc" })}</div></div>
    <div class="macros">
      ${box(t("macros_saved"), `<div class="mlist">${S.macros.map((x, i) => `<button class="${i === S.macroSel ? "sel" : ""}" data-a="macro-sel" data-v="${i}">${esc(x.name)} <span class="m">${x.actions.length}</span><span class="tk">${esc(x.trigger_key)}</span></button>`).join("")}</div>
        <div class="fila" style="margin-top:12px">${btn("macro-nueva", t("macro_new"), { cls: "chico" })}${btn("macro-borrar", t("delete"), { cls: "chico bad", dis: !S.macros.length })}</div>`)}
      ${m ? box(esc(m.name), `<div class="fila"><label class="s">${t("macro_name")}</label><input class="inp" data-a="macro-nombre" value="${esc(m.name)}" style="flex:1">
          <label class="s">${t("macro_trigger")}</label><input class="inp" data-a="macro-tecla" value="${esc(m.trigger_key)}" style="width:90px"></div>
        <div class="fila" style="margin-top:14px">${btn("grabar", S.grabando ? t("stop") : t("record"), { cls: S.grabando ? "rec" : "" })}${btn("pasos-limpiar", t("clear_steps"))}
          ${S.grabando ? `<span class="warnc">${t("recording_hint")}</span>` : ""}</div>
        <div class="pasos" style="margin-top:14px">${m.actions.length ? m.actions.map((p, i) => `<div class="paso"><span class="n">#${i + 1}</span><span class="${p.is_down ? "dn" : "up"}">${p.is_down ? "▼ " + t("down") : "▲ " + t("up")}</span><b>${esc(p.key)}</b><span class="m">${p.delay_ms} ms</span><span class="x" data-a="paso-borrar" data-v="${i}">×</span></div>`).join("") : `<span class="m">${t("no_steps")}<span class="caret"></span></span>`}</div>
        <div class="fila" style="margin-top:14px"><input class="inp" data-a="nueva-tecla" placeholder="W, Space, F1…" value="${esc(S.nuevaTecla)}" style="flex:1">
          <input class="inp" type="number" min="1" max="5000" data-a="nuevo-retardo" value="${S.nuevoRetardo}" style="width:90px"><span class="m">ms</span>${btn("pulso", t("add_pulse"))}</div>`, "", `${m.actions.length} ${t("steps")}`)
      : box(t("nav_macros"), `<p class="s">${t("no_steps")}</p>`)}
    </div>`;
};

V.device = () => {
  const d = S.ak, k = S.ka, g = S.diag, [ek, tk] = estKa();
  const UDEV = `printf 'SUBSYSTEM=="hidraw", ATTRS{idVendor}=="0c45", MODE="0666", TAG+="uaccess"\\nSUBSYSTEM=="usb", ATTRS{idVendor}=="0c45", MODE="0666", TAG+="uaccess"\\nSUBSYSTEM=="hidraw", ATTRS{idVendor}=="3554", MODE="0666", TAG+="uaccess"\\nSUBSYSTEM=="usb", ATTRS{idVendor}=="3554", MODE="0666", TAG+="uaccess"\\n' | sudo tee /etc/udev/rules.d/99-peripherals-for-all.rules && sudo udevadm control --reload-rules && sudo udevadm trigger`;
  const QUIRKS = [["GRUB_CMDLINE_LINUX", "usbhid.quirks=0x0c45:0xfdfd:0x00000400"], ["Fedora (grubby)", 'sudo grubby --update-kernel=ALL --args="usbhid.quirks=0x0c45:0xfdfd:0x00000400"'], ["Bazzite / Atomic", "rpm-ostree kargs --append=usbhid.quirks=0x0c45:0xfdfd:0x00000400"]];
  return `<div class="cab"><h2>AK820 Pro<span class="sub">${t("nav_device")}</span></h2></div>
    <div class="cols">
      ${box(t("hw_conn"), `<dl class="kv"><dt>status</dt><dd>${dot(d?.connected ? "ok" : "bad")} ${esc(d?.connection_summary || t("disconnected"))}</dd>
          <dt>vid:pid</dt><dd>0c45:${d?.connected ? esc(d.pid_hex) : "----"}</dd><dt>wired</dt><dd>${esc(d?.wired_path || "—")}</dd>
          <dt>2.4g</dt><dd>${esc(d?.wireless_path || "—")}</dd><dt>tft</dt><dd class="${d?.display_available ? "okc" : "warnc"}">${esc(d?.disp_path || "—")}</dd></dl>
        ${!d?.connected && d?.last_error ? `<p class="badc" style="margin-top:10px">${esc(d.last_error)}</p>` : ""}
        <div class="fila" style="margin-top:14px">${btn("reconectar", (S.ocupado.reconectar ? '<span class="girar">◐</span> ' : "") + t("rescan"), { dis: S.ocupado.reconectar })}</div>`)}
      ${box(t("udev_title"), `<p class="s">${t("udev_desc")}</p>${copiable(UDEV)}<div class="fila" style="margin-top:8px">${btn("udev", t("install_udev"), { cls: "acc", dis: S.ocupado.udev })}</div>`, "",
        g ? (g.udev_permissions_installed ? `<span class="okc">${t("installed")}</span>` : `<span class="warnc">${t("not_installed")}</span>`) : "")}
    </div>
    ${box(t("fix_title"), `<p class="s">${t("fix_why")}</p>
      <div class="cols" style="margin-top:24px">
        ${box(t("fix_inapp"), `${chk("keepalive", `${dot(ek)} ${tk}`, k?.enabled)}<p class="s" style="margin-top:8px">${esc(k?.detail || "—")}</p>
          <dl class="kv" style="margin-top:10px"><dt>${t("held")}</dt><dd>${esc(k?.held_nodes?.join(", ") || "—")}</dd><dt>${t("drained")}</dt><dd>${k?.packets_drained ?? 0}</dd>
          ${k?.last_report_hex ? `<dt>${esc(k.last_report_time)}</dt><dd class="m">${esc(k.last_report_hex)}</dd>` : ""}</dl>`)}
        ${box(t("fix_system"), `<p class="s">${t("fix_system_desc")}</p><div class="fila" style="margin-top:12px">${btn("fix-instalar", t("install_fix"), { cls: "acc", dis: S.ocupado.fix })}
          ${g?.systemd_fix_installed ? btn("fix-quitar", t("uninstall_fix"), { cls: "bad", dis: S.ocupado.fix }) : ""}</div>`, "",
          g ? (g.systemd_fix_installed ? `<span class="okc">${t("installed")}</span>` : t("not_installed")) : "")}
      </div>`, "acc", `<a href="#" data-a="url" data-v="https://github.com/druby-luke/ak820-dongle-linux-fix">github ↗</a>`)}
    ${box(t("diag"), `${g ? `<p class="m">kernel ${esc(g.kernel)}${g.kernel_quirk_active ? ' · <span class="okc">HID_QUIRK_ALWAYS_POLL</span>' : ""}</p>` : ""}
      ${!g || !g.devices.length ? `<p class="s" style="margin-top:8px">${t("diag_none")}</p>` : g.devices.map((dv) => `
        <div style="margin-top:14px"><b>usb ${esc(dv.usb_id)}</b> <span class="s">${esc(dv.vid)}:${esc(dv.pid)} "${esc(dv.product)}" bcd ${esc(dv.bcd_device)}</span>
        <span class="${dv.is_target_dongle ? "okc" : "m"}"> · ${esc(dv.target_check_reason)}</span>
        <table class="diag"><tr><th>if</th><th>hidraw</th><th>descriptor</th><th>user r/w</th><th>systemd</th></tr>${dv.interfaces.map((f) => `
          <tr><td>${esc(f.interface_id)}</td><td>${esc(f.hidraw_node || "—")}</td><td class="${f.is_vendor_target ? "accc" : "m"}">${esc(f.descriptor_hex)}${f.is_vendor_target ? " · vendor" : ""}</td>
          <td class="${f.user_readable ? "okc" : "warnc"}">${f.user_readable ? "yes" : "no"}</td><td class="${f.systemd_keepalive_state === "active" ? "okc" : "m"}">${esc(f.systemd_keepalive_state)}</td></tr>`).join("")}</table></div>`).join("")}`,
      "", btn("diagnostico", "↻", { cls: "chico" }))}
    ${box(t("quirk"), `<p class="s">${t("quirk_desc")}</p>${QUIRKS.map(([n, c]) => `<div class="lbl" style="margin-top:14px">${n}</div>${copiable(c)}`).join("")}`)}`;
};

V.scyrox = () => {
  const s = S.sx, c = S.sxCfg, vivo = s?.mouse_online, bat = s?.battery_percent, max = s?.max_polling_hz || 8000;
  const UDEV = `printf 'SUBSYSTEM=="hidraw", ATTRS{idVendor}=="3554", MODE="0666", TAG+="uaccess"\\nSUBSYSTEM=="usb", ATTRS{idVendor}=="3554", MODE="0666", TAG+="uaccess"\\n' | sudo tee /etc/udev/rules.d/99-scyrox-v8.rules && sudo udevadm control --reload-rules && sudo udevadm trigger`;
  const etapas = (c?.dpi_stages || []).slice(0, c?.dpi_count || 4);
  return `<div class="cab"><h2>${esc(s?.model_name || "Scyrox V8")}<span class="sub">${t("nav_scyrox")}</span></h2><div class="r">
      ${btn("bateria", t("refresh"))}${btn("leer-mouse", (S.ocupado.leer ? '<span class="girar">◐</span> ' : "") + t("read_mouse"), { cls: "acc", dis: S.ocupado.leer || !vivo })}</div></div>
    ${s?.needs_udev ? box("udev", `<p class="s">${t("mouse_udev")}</p>${copiable(UDEV)}<div class="fila" style="margin-top:8px">${btn("udev", t("install_udev"), { cls: "acc", dis: S.ocupado.udev })}</div>`, "warn") : ""}
    ${s?.detected && !s?.needs_udev && !vivo ? box(t("sleeping"), `<p class="s">${t("mouse_sleep")}</p>`, "warn") : ""}
    ${box(t("battery"), `<div class="fila" style="gap:28px;align-items:center">
        ${anillo(bat, bat != null ? bat + "%" : "—", s?.charging ? t("charging") : vivo ? t("on_battery") : (s?.connection_type_label || t("disconnected")))}
        <dl class="kv" style="flex:1"><dt>${t("connected")}</dt><dd>${esc(s?.connection_type_label || "—")}</dd>
          <dt>voltage</dt><dd>${s?.voltage_mv != null ? (s.voltage_mv / 1000).toFixed(2) + " V" : "—"}</dd>
          <dt>mouse fw</dt><dd>${esc(s?.mouse_fw || "—")}</dd><dt>dongle fw</dt><dd>${esc(s?.dongle_fw || "—")}</dd>
          <dt>hidraw</dt><dd>${esc(s?.device_path || "—")}</dd><dt>updated</dt><dd>${esc(s?.last_updated || "—")}</dd></dl></div>
        <div style="margin-top:14px">${segs(bat ?? 0, 50, bat != null && bat <= 20 ? "var(--bad)" : "")}</div>`, vivo ? "acc" : "")}
    <div class="vista${vivo ? "" : " bloqueado"}" style="padding:0">
      <div class="cols">
        ${box(t("profile"), opts("perfil", [0, 1, 2, 3].map((p) => [p, "P" + (p + 1)]), c?.profile_index ?? 0))}
        ${box(t("polling"), `<div class="opts">${[125, 250, 500, 1000, 2000, 4000, 8000].map((hz) => `<button class="opt${(c?.polling_rate_hz ?? 1000) === hz ? " sel" : ""}" data-a="polling" data-v="${hz}"${hz > max ? " disabled" : ""}>${hz >= 1000 ? hz / 1000 + "K" : hz}</button>`).join("")}</div>`, "", `max ${max} Hz`)}
      </div>
      ${box(t("dpi"), `<div class="opts">${etapas.map((e, i) => `<button class="opt${S.dpiSel === i ? " sel" : ""}" data-a="dpi-sel" data-v="${i}" style="min-width:90px">
          <i class="dot" style="background:${hex(...e.color)}"></i> <span class="${(c?.current_dpi_index ?? 0) === i ? "" : "m"}">#${i + 1}</span> <b>${e.value}</b></button>`).join("") || `<span class="m">—</span>`}</div>
        <div class="lbl" style="margin-top:16px">${t("edit_stage")} #${S.dpiSel + 1}<b>${S.dpiDraft} DPI</b></div>
        <div class="fila">${rng("dpi-draft", 50, 26000, 50, S.dpiDraft)}</div>
        <div class="fila"><input type="number" class="inp" data-a="dpi-num" min="50" max="26000" step="50" value="${S.dpiDraft}" style="width:110px">
          <input type="color" class="swatch" data-a="dpi-color" value="${S.dpiColor}">${btn("dpi-aplicar", t("apply_stage"), { cls: "acc" })}</div>`, "",
        `${t("dpi_count")} <select class="inp" data-a="dpi-count" style="padding:0 6px">${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<option${(c?.dpi_count ?? 4) === n ? " selected" : ""}>${n}</option>`).join("")}</select>`)}
      ${box(t("sensor"), `<div class="cols" style="gap:18px">
          <div><div class="lbl">${t("lod")}</div>${opts("lod", [[0.7, "0.7 mm"], [1, "1.0 mm"], [2, "2.0 mm"]], [0.7, 1, 2].find((v) => Math.abs((c?.lod_mm ?? 1) - v) < 0.1) ?? 1)}
            <div class="lbl" style="margin-top:12px">${t("debounce")}<b>${S.debounce} ms</b></div>${rng("debounce", 0, 30, 1, S.debounce)}
            <div class="lbl" style="margin-top:12px">${t("sleep_timeout")}</div>${opts("sx-sueno", [[1, "10s"], [3, "30s"], [6, "1m"], [30, "5m"], [60, "10m"], [180, "30m"]], c?.sleep_time_code ?? 6)}</div>
          <div>${[["motion_sync", "Motion Sync"], ["angle_snap", "Angle Snapping"], ["ripple_control", "Ripple Control"], ["sensor_20k", "20K FPS sensor mode"], ["performance_mode", "Competitive mode"], ["sensor_mode_hp", "High-performance sensor (HP)"]]
            .map(([k, n]) => chk("sx-" + k, n, c?.[k] ?? (k === "sensor_mode_hp"), "sw")).join("")}
            ${c?.long_range_mode != null ? chk("sx-largo", "Long-range RF mode", c.long_range_mode, "sw") : ""}</div></div>`)}
    </div>`;
};

const RELEASES = [
  ["v0.3.0", "No Node: native Rust window, new terminal-desktop UI", "Sin Node: ventana nativa en Rust, interfaz nueva estilo escritorio de terminal",
    ["Removed npm, Vite, React and the Node Tauri CLI (source of the “Bus error (core dumped)” on `npm run tauri dev`). Build and run with `cargo run --release` only.",
     "Rebuilt the interface in plain HTML/CSS/JS (no build step), embedded in the binary: tiled windows with pixel borders, btop-style boxes, live event log as a terminal, metrics bar.",
     "Themes «manga» (blue slate) and «terminal» (amber) with custom accent; keys 1-9 switch views."],
    ["Se quitaron npm, Vite, React y el CLI de Tauri para Node (origen del «Bus error (core dumped)» en `npm run tauri dev`). Se compila y abre solo con `cargo run --release`.",
     "Interfaz rehecha en HTML/CSS/JS plano (sin build) e incluida en el binario: ventanas en mosaico con borde pixel, cajas estilo btop, registro de eventos como terminal y barra de métricas.",
     "Temas «manga» (azul pizarra) y «terminal» (ámbar) con acento propio; las teclas 1-9 cambian de vista."]],
  ["v0.2.0", "Multi-device home hub & Scyrox V8 Linux driver", "Inicio multidispositivo y driver Linux para Scyrox V8",
    ["Home device hub with live status and battery telemetry.", "Native Rust HID driver for Scyrox V8/V6 (CompX 0x3554): battery, charging, voltage, firmware, polling 125–8000 Hz, DPI stages, PAW3950 settings.",
     "Universal 99-peripherals-for-all.rules for Ajazz (0x0c45) and Scyrox (0x3554).", "TFT tab: manual date/time, auto clock sync, fit/rotation/brightness/GIF speed, blank slot, 0x17 hardware settings."],
    ["Pantalla de inicio con estado y batería en vivo.", "Driver HID nativo en Rust para Scyrox V8/V6 (CompX 0x3554): batería, carga, voltaje, firmware, polling 125–8000 Hz, etapas DPI, sensor PAW3950.",
     "Regla universal 99-peripherals-for-all.rules para Ajazz (0x0c45) y Scyrox (0x3554).", "Pestaña TFT: fecha/hora manual, sincronización automática, ajuste/rotación/brillo/velocidad GIF, pantalla negra y ajustes de hardware 0x17."]],
  ["v0.1.0", "Full Rust + Tauri v2 rewrite & 2.4GHz dongle fix", "Reescritura en Rust + Tauri v2 y fix del dongle 2.4GHz",
    ["C++ backend rewritten in Rust (HID driver, RGB565/GIF encoder, config, logger).", "Integrated druby-luke's ak820-dongle-linux-fix: built-in keepalive + persistent systemd/udev installer and diagnostics.",
     "Wireless per-key RGB, fixed WASD/arrow indices, persistent macros and per-key layouts."],
    ["Backend C++ reescrito en Rust (driver HID, codificador RGB565/GIF, configuración, registro).", "Integración de ak820-dongle-linux-fix de druby-luke: keepalive integrado + instalador systemd/udev y diagnóstico.",
     "LEDs por tecla en inalámbrico, índices WASD/flechas corregidos, macros y perfiles persistentes."]],
  ["v0.0.2", "TFT reliability & GIF timing (legacy C++)", "Estabilidad TFT y tiempos GIF (C++ anterior)",
    ["Handshake after START/IMAGE/SAVE packets; GIF delay in 2 ms MCU units; FN + Del guidance."], ["Handshake tras START/IMAGE/SAVE; retardo GIF en unidades de 2 ms; guía FN + Del."]],
  ["v0.0.1", "Initial Linux port", "Port inicial a Linux",
    ["Fork of TaxMachine/ajazz-keyboard-software-linux for Arch and modern kernels."], ["Fork de TaxMachine/ajazz-keyboard-software-linux para Arch y kernels modernos."]],
];
const CREDITOS = [
  ["Vixcho (TheVixcho)", "maintainer", "Author of PeripheralsForAll: Rust rewrite, multi-device hub, AK820 Pro & Scyrox integration, EN/ES.", "Autor de PeripheralsForAll: reescritura en Rust, centro multidispositivo, AK820 Pro y Scyrox, EN/ES.", "https://github.com/TheVixcho/PeripheralsForAll"],
  ["Luke (druby-luke)", "2.4g fix · MIT", "ak820-dongle-linux-fix: root cause of unpolled SONiX 0xFF60/0xFF59 interfaces, 3-point check, systemd/udev keepalive.", "ak820-dongle-linux-fix: causa raíz de las interfaces SONiX 0xFF60/0xFF59, verificación de 3 puntos, keepalive systemd/udev.", "https://github.com/druby-luke/ak820-dongle-linux-fix"],
  ["Corentin Azais (azais-corentin)", "scyrox hid spec", "Scyrox HID protocol spec: CompX 0x3554 report 0x08 battery, voltage, DPI and PAW3950 flash map.", "Especificación HID de Scyrox: reporte 0x08 de CompX 0x3554, batería, voltaje, DPI y mapa flash PAW3950.", "https://github.com/azais-corentin/scyrox"],
  ["deddroid / Twyx22", "ak820 protocol", "AK820 Pro 0x17 hardware settings and 0x28 clock packet documentation.", "Documentación de ajustes de hardware 0x17 y paquete de reloj 0x28 del AK820 Pro.", "https://github.com/deddroid/ak820-rs"],
  ["TaxMachine", "original base", "ajazz-keyboard-software-linux: initial AK820 Pro HID reverse engineering and C++ base.", "ajazz-keyboard-software-linux: ingeniería inversa inicial del AK820 Pro y base en C++.", "https://github.com/TaxMachine/ajazz-keyboard-software-linux"],
];

V.settings = () => {
  const a = S.cfg.app, th = S.cfg.ui_theme, es = IDIOMA === "es";
  const preset = th.preset === "terminal" ? "terminal" : "manga";
  return `<div class="cab"><h2>PeripheralsForAll<span class="sub">${t("nav_settings")}</span></h2></div>
    <div class="cols">
      ${box(t("language") + " · " + t("theme"), `<div class="lbl">${t("language")}</div>${opts("idioma", [["en", "English"], ["es", "Español"]], a.language === "es" ? "es" : "en")}
        <div class="lbl" style="margin-top:14px">${t("theme")}</div>${opts("tema", [["manga", t("theme_manga")], ["terminal", t("theme_terminal")]], preset)}
        <div class="lbl" style="margin-top:14px">${t("accent")}</div><div class="fila"><input type="color" class="swatch" data-a="acento" value="${getComputedStyle(document.documentElement).getPropertyValue("--acc").trim()}">${btn("acento-reset", t("reset"), { cls: "chico" })}</div>`)}
      ${box(t("startup"), `${chk("pref-auto_connect", t("autoconnect"), a.auto_connect)}${chk("pref-dongle_keepalive_auto", t("autokeepalive"), a.dongle_keepalive_auto)}
        <div class="lbl" style="margin-top:14px">${t("config_path")}</div><code class="s" style="overflow-wrap:anywhere">${esc(S.cfgPath)}</code>
        <div class="fila" style="margin-top:8px">${btn("copiar", t("copy"), { v: S.cfgPath, cls: "chico" })}</div>`)}
    </div>
    ${box(t("credits"), `<div style="display:grid;gap:14px">${CREDITOS.map(([n, b, en, sp, u]) => `<div><b>${esc(n)}</b> <span class="accc">· ${b}</span> <a href="#" data-a="url" data-v="${u}">github ↗</a><p class="s">${es ? sp : en}</p></div>`).join("")}</div>`)}
    ${box(t("changelog"), RELEASES.map(([v, ten, tes, ien, ies]) => `<details${S.abrirVersion === v ? " open" : ""} style="margin-top:6px"><summary style="cursor:pointer"><b>${v}</b> <span class="s">${es ? tes : ten}</span></summary>
      <ul class="s" style="margin:8px 0 8px 22px;display:grid;gap:4px">${(es ? ies : ien).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></details>`).join(""))}`;
};

V.logs = () => `<div class="cab"><h2>tail -f<span class="sub">${t("nav_logs")}</span></h2><div class="r">${btn("logs-copiar", t("copy_all"))}${btn("logs-limpiar", t("clear"), { cls: "bad" })}</div></div>
  <div class="log px" id="logFull">${S.logs.length ? S.logs.map(lineaLog).join("") : `<span class="m">${t("logs_empty")}</span>`}<div><span class="caret"></span></div></div>`;

/* ---------- registro ---------- */
const NIVEL = { info: "info", success: " ok ", warning: "warn", error: " err" };
const lineaLog = (e) => `<div class="ln ${e.level}"><span class="ts">${esc(e.timestamp)}</span><span class="lv">${NIVEL[e.level] || e.level}</span><span class="tx">${esc(e.message)}</span></div>`;
function agregarLog(e) {
  S.logs.push(e); if (S.logs.length > 1000) S.logs.shift();
  const mini = $("#logMini");
  if (mini) { mini.insertAdjacentHTML("beforeend", lineaLog(e)); while (mini.children.length > 60) mini.firstChild.remove(); $("#logWin .body").scrollTop = 1e9; }
  const full = $("#logFull");
  if (full) { full.lastElementChild.insertAdjacentHTML("beforebegin", lineaLog(e)); $("#mainWin .body").scrollTop = 1e9; }
  $("#nLogs") && ($("#nLogs").textContent = S.logs.length);
}

/* =====================================================================================
   DIBUJO GENERAL: navegación, barra de título, vista, barra de métricas
   ===================================================================================== */
function render() {
  if (!S.cfg) return;
  const v = VISTAS.find((x) => x.id === S.vista);
  const [ea] = estAk(), [es] = estSx(), [ek, tk] = estKa();
  const vis = vistasVisibles();
  if (!vis.some((x) => x.id === S.vista)) { S.vista = "home"; return render(); }
  const akOff = !S.pres.ak820pro && !S.ak?.connected ? " off" : "", sxOff = !S.pres.scyrox ? " off" : "";
  const item = (id, cls = "") => vis.some((x) => x.id === id)
    ? `<button class="${S.vista === id ? "sel" : ""}${cls}" data-a="ir" data-v="${id}"><span class="n">${vis.findIndex((x) => x.id === id) + 1}</span>${t("nav_" + id)}</button>` : "";
  $("#nav").innerHTML = `${item("home")}
    ${verAk() ? `<div class="grp">${dot(ea)} ${t("grp_keyboard")} <span class="st">ak820</span></div>
    ${item("lighting", akOff)}${item("perkey", akOff)}${item("tft", akOff)}${item("macros")}${item("device")}` : ""}
    ${verSx() ? `<div class="grp">${dot(es)} ${t("grp_mouse")} <span class="st">scyrox</span></div>${item("scyrox", sxOff)}` : ""}
    ${!verAk() && !verSx() ? `<div class="grp">${dot("")} ${t("not_connected")}</div>` : ""}
    <div class="grp">${t("grp_app")}</div>${item("settings")}${item("logs")}`;
  $("#navT").innerHTML = `<b>~/pfa</b><span class="sub">v0.3.0</span>`;
  $("#mainT").innerHTML = `<b>${esc(v.ruta)}</b><span class="sub">${t("nav_" + v.id)}</span><span class="r">${S.vista === "scyrox" ? esc(S.sx?.connection_type_label || "") : S.vista !== "home" && v.grupo === "kb" ? esc(S.ak?.connection_summary || "") : ""}</span>`;

  const cuerpo = $("#vista"), scroll = $("#mainWin .body").scrollTop, mismo = cuerpo.dataset.v === S.vista;
  cuerpo.dataset.v = S.vista;
  cuerpo.innerHTML = `<div class="vista">${V[S.vista]()}</div>`;
  if (mismo) $("#mainWin .body").scrollTop = scroll;
  if (S.vista === "lighting") animarTeclado($("#kbPrev"), () => S.cfg.keyboard);
  if (S.vista === "perkey") { const kb = $("#kbPaint .kb"); kb.classList.add("pintar"); pintarMatriz(); }

  // barra de métricas
  const bat = S.sx?.battery_percent;
  $("#bar").innerHTML = `<div class="mod px app">pfa</div>
    ${verAk() ? `<div class="mod px click" data-a="ir" data-v="lighting">${dot(ea)}<span class="s">ak820</span><span class="v">${esc(estAk()[1])}</span></div>` : ""}
    ${verSx() ? `<div class="mod px click" data-a="ir" data-v="scyrox">${dot(es)}<span class="s">scyrox</span>${bat != null ? segs(bat, 10, bat <= 20 ? "var(--bad)" : "") : ""}<span class="v">${esc(estSx()[1])}</span>${S.sx?.charging ? '<span class="okc">⚡</span>' : ""}</div>` : ""}
    ${verAk() ? `<div class="mod px click" data-a="ir" data-v="device">${dot(ek)}<span class="s">2.4g</span><span class="v">${esc(tk)}</span></div>` : ""}
    <div class="mod px crece"><span class="m">${t("keys_hint")}</span></div>
    <div class="mod px click" data-a="log-toggle" title="log"><span class="s">log</span><span class="v" id="nLogs">${S.logs.length}</span></div>
    <div class="mod px click" data-a="idioma" data-v="${IDIOMA === "es" ? "en" : "es"}"><span class="v">${IDIOMA}</span></div>
    <div class="mod px"><span class="v" id="reloj">${horaIn(new Date()).slice(0, 5)}</span></div>`;
}

function pintarMatriz() {
  document.querySelectorAll("#kbPaint .key:not(.knob)").forEach((el) => { const k = S.keys[+el.dataset.k]; if (k) pintarTecla(el, k.r, k.g, k.b); });
}

/* =====================================================================================
   ACCIONES
   ===================================================================================== */
async function escanear(silencio) {
  const snap = await call("scan_all_devices");
  S.ak = snap.ak820pro; S.sx = snap.scyrox_v8;
  S.diag = await call("run_dongle_diagnostics").catch(() => S.diag);
  if (!silencio) aviso("info", `AK820 Pro: ${S.ak.connection_summary} · ${S.sx.model_name}: ${S.sx.battery_percent != null ? S.sx.battery_percent + "%" : S.sx.connection_type_label}`);
}
async function aplicarLuz() {
  const k = S.cfg.keyboard;
  await ocupado("luz", () => intentar(async () => {
    S.ak = await call("apply_lighting", { req: { mode: k.mode, r: k.keyboard_rgb.r, g: k.keyboard_rgb.g, b: k.keyboard_rgb.b, rainbow: k.rainbow, brightness: k.brightness, speed: k.speed, direction: k.direction, sleep_delay: k.sleep_delay } });
  }, t("lighting_ok")));
}
async function leerMouse(silencio) {
  S.ocupado.leer = true; render();
  try {
    S.sx = await call("refresh_scyrox_battery");
    if (S.sx.mouse_online) {
      S.sxCfg = await call("read_scyrox_settings");
      S.debounce = S.sxCfg.debounce_ms;
      elegirDpi(Math.min(S.sxCfg.current_dpi_index, S.sxCfg.dpi_stages.length - 1));
      if (!silencio) aviso("success", t("mouse_loaded"));
    }
  } catch (e) { if (!silencio) aviso("error", String(e)); }
  S.ocupado.leer = false; render();
}
function elegirDpi(i) {
  S.dpiSel = Math.max(0, i);
  const e = S.sxCfg?.dpi_stages[S.dpiSel];
  if (e) { S.dpiDraft = e.value; S.dpiColor = hex(...e.color); }
}
async function sensor(key, value, parche) {
  await intentar(() => call("set_scyrox_sensor_option", { key, value }), t("mouse_saved")).then(() => { if (S.sxCfg) Object.assign(S.sxCfg, parche); }).catch(() => {});
  render();
}
async function subirTft(path) {
  S.tftPath = path;
  S.up = { uploading: true, progress: 0, current_chunk: 0, total_chunks: 0 }; render();
  try { await intentar(() => call("upload_tft_image", { path, options: S.opts }), t("upload_ok")); S.gal = await call("list_gallery"); } catch (_) {}
  S.up = null; render();
}
async function elegirArchivo(path) {
  try { S.tftUrl = await call("read_image_preview", { path }); S.tftPath = path; render(); } catch (e) { aviso("error", String(e)); }
}
const macroActual = () => S.macros[S.macroSel];

const ACC = {
  ir: (v) => { S.vista = v; if (v === "scyrox" && !S.sxCfg && S.sx?.detected && !S.sx?.needs_udev) leerMouse(true); render(); },
  url: (v) => TA.opener.openUrl(v).catch(() => {}),
  copiar: (v) => navigator.clipboard.writeText(v).then(() => aviso("success", t("copied")), () => aviso("error", "clipboard")),
  escanear: () => ocupado("escanear", () => intentar(() => escanear(false))),
  filtro: (v) => { S.cfg.app.show_all_devices = v === "1"; guardarConfig(); render(); },
  udev: () => ocupado("udev", () => intentar(() => call("install_udev_rules")).then((m) => { aviso("success", m); return escanear(true); })),
  "log-toggle": () => { document.body.classList.toggle("sin-log"); localStorage.setItem("pfa-sin-log", document.body.classList.contains("sin-log") ? "1" : ""); },
  idioma: (v) => { S.cfg.app.language = v; IDIOMA = v; guardarConfig(); render(); },

  // iluminación
  "luz-aplicar": aplicarLuz,
  "luz-arcoiris": () => { Object.assign(S.cfg.keyboard, { mode: 8, brightness: 5, speed: 3, rainbow: true }); render(); aplicarLuz(); },
  "luz-apagar": () => { Object.assign(S.cfg.keyboard, { mode: 0, brightness: 0 }); render(); aplicarLuz(); },
  modo: (v) => { const k = S.cfg.keyboard, m = +v, d = MODO_DIRS[m]; k.mode = m; if (d && !d.includes(k.direction)) k.direction = d[0]; render(); aplicarLuz(); },
  "pal-luz": (v) => { const [r, g, b] = rgb(v); Object.assign(S.cfg.keyboard, { rainbow: false, keyboard_rgb: { r, g, b, a: 255 } }); render(); aplicarLuz(); },
  brillo: (v) => { S.cfg.keyboard.brightness = +v; render(); aplicarLuz(); },
  velocidad: (v) => { S.cfg.keyboard.speed = +v; render(); aplicarLuz(); },
  direccion: (v) => { S.cfg.keyboard.direction = +v; render(); aplicarLuz(); },
  sueno: (v) => { S.cfg.keyboard.sleep_delay = +v; render(); aplicarLuz(); },

  // por tecla
  tool: (v) => { S.tool = v; render(); },
  "pal-pincel": (v) => { S.brush = v; S.tool = "brush"; render(); },
  grupo: (v) => { const [r, g, b] = rgb(S.brush), set = new Set(GRUPOS[v]); S.keys = S.keys.map((k) => (set.has(k.key_index) ? { ...k, r, g, b } : k)); pintarMatriz(); },
  llenar: () => { const [r, g, b] = rgb(S.brush); S.keys = S.keys.map((k) => ({ ...k, r, g, b })); pintarMatriz(); },
  vaciar: () => { S.keys = S.keys.map((k) => ({ ...k, r: 0, g: 0, b: 0 })); pintarMatriz(); },
  paleta: (v) => {
    const mez = (a, b, x) => a.map((c, i) => Math.round(c * (1 - x) + b[i] * x));
    S.keys = S.keys.map((k) => {
      const i = k.key_index; let c;
      if (v === "fps") c = GRUPOS.wasd.includes(i) ? [244, 63, 94] : GRUPOS.flechas.includes(i) ? [251, 191, 36] : GRUPOS.numeros.includes(i) ? [56, 189, 248] : [75, 59, 72].includes(i) ? [52, 211, 153] : [24, 38, 64];
      else if (v === "cyberpunk") c = mez([236, 72, 153], [56, 189, 248], (i % 15) / 14);
      else if (v === "ocean") c = mez([14, 165, 233], [56, 235, 190], Math.min(1, i / 80));
      else c = mez([251, 146, 60], [168, 85, 247], Math.min(1, i / 80));
      return { ...k, r: c[0], g: c[1], b: c[2] };
    });
    pintarMatriz();
  },
  matriz: () => ocupado("matriz", () => intentar(() => call("apply_per_key_rgb", { keyColors: S.keys }), t("perkey_ok"))),

  // tft
  examinar: async () => {
    if (S.up?.uploading) return;
    const p = await TA.dialog.open({ multiple: false, filters: [{ name: "Images & GIFs", extensions: ["gif", "png", "jpg", "jpeg", "webp", "bmp"] }] }).catch(() => null);
    if (typeof p === "string") elegirArchivo(p);
  },
  subir: () => S.tftPath && subirTft(S.tftPath),
  negro: () => intentar(() => call("clear_tft_screen", { r: 0, g: 0, b: 0 }), t("blank_ok")).catch(() => {}),
  fit: (v) => { S.opts.fit_mode = v; render(); },
  rot: (v) => { S.opts.rotation_deg = +v; render(); },
  gifvel: (v) => { S.opts.speed_multiplier = +v; render(); },
  reloj: () => intentar(() => call("sync_clock"), t("clock_ok")).catch(() => {}),
  "hora-ahora": () => { const d = new Date(); S.fecha = fechaIn(d); S.hora = horaIn(d); render(); },
  "hora-delta": (v) => {
    const [y, m, d] = S.fecha.split("-").map(Number), [hh, mm, ss] = S.hora.split(":").map(Number);
    const f = new Date(y, (m || 1) - 1, d || 1, (hh || 0) + +v, mm || 0, ss || 0); S.fecha = fechaIn(f); S.hora = horaIn(f); render();
  },
  "reloj-manual": () => {
    const [y, m, d] = S.fecha.split("-").map(Number), [hh, mm, ss] = S.hora.split(":").map(Number);
    intentar(() => call("set_custom_clock", { clock: { year: y, month: m || 1, day: d || 1, hour: hh || 0, minute: mm || 0, second: ss || 0 } }), t("clock_ok")).catch(() => {});
  },
  "sys-sueno": (v) => { S.sys.sleep_delay = +v; render(); },
  "sys-resp": (v) => { S.sys.response_level = +v; render(); },
  "sys-aplicar": () => intentar(() => call("apply_ak820_system_settings", { settings: S.sys }), t("hw_ok")).then(() => { S.cfg.ak820_system = { ...S.sys }; }).catch(() => {}),
  "gal-refrescar": async () => { S.gal = await call("list_gallery"); render(); },
  "gal-elegir": (v) => { const g = S.gal[+v]; S.tftPath = g.path; S.tftUrl = g.data_url; render(); },
  "gal-subir": (v) => { const g = S.gal[+v]; S.tftUrl = g.data_url; subirTft(g.path); },
  "gal-borrar": async (v) => {
    const g = S.gal[+v];
    try { await call("delete_gallery_item", { path: g.path }); if (S.tftPath === g.path) { S.tftPath = ""; S.tftUrl = null; } S.gal = await call("list_gallery"); render(); } catch (e) { aviso("error", String(e)); }
  },

  // macros
  "macro-sel": (v) => { S.grabando = false; S.macroSel = +v; render(); },
  "macro-nueva": () => { S.macros.push({ id: "macro-" + Date.now(), name: "Macro " + (S.macros.length + 1), trigger_key: "F" + (13 + S.macros.length), actions: [] }); S.macroSel = S.macros.length - 1; render(); },
  "macro-borrar": () => { S.macros.splice(S.macroSel, 1); S.macroSel = Math.max(0, S.macroSel - 1); S.grabando = false; render(); },
  grabar: () => { S.grabando = !S.grabando; ultimaTecla = performance.now(); render(); },
  "pasos-limpiar": () => { macroActual().actions = []; render(); },
  "paso-borrar": (v) => { macroActual().actions.splice(+v, 1); render(); },
  pulso: () => {
    const k = S.nuevaTecla.trim(); if (!k || !macroActual()) return;
    macroActual().actions.push({ key: k, is_down: true, delay_ms: S.nuevoRetardo }, { key: k, is_down: false, delay_ms: S.nuevoRetardo });
    S.nuevaTecla = ""; render();
  },
  "macros-guardar": () => { S.grabando = false; intentar(() => call("save_macros_list", { macros: S.macros }), t("macros_ok")).catch(() => {}); render(); },

  // usb y dongle
  reconectar: () => ocupado("reconectar", async () => {
    S.ak = await call("reconnect_device");
    S.ak.connected ? aviso("success", `${t("connected")}: ${S.ak.connection_summary}`) : aviso("warning", S.ak.last_error || t("disconnected"));
  }),
  diagnostico: async () => { S.diag = await intentar(() => call("run_dongle_diagnostics")).catch(() => S.diag); render(); },
  "fix-instalar": () => ocupado("fix", async () => { aviso("success", await intentar(() => call("install_dongle_system_fix"))); S.diag = await call("run_dongle_diagnostics"); }),
  "fix-quitar": () => ocupado("fix", async () => { aviso("info", await intentar(() => call("uninstall_dongle_system_fix"))); S.diag = await call("run_dongle_diagnostics"); }),

  // scyrox
  bateria: async () => { S.sx = await call("refresh_scyrox_battery").catch(() => S.sx); render(); },
  "leer-mouse": () => leerMouse(false),
  perfil: async (v) => { try { await intentar(() => call("set_scyrox_profile", { profile: +v }), t("mouse_saved")); await leerMouse(true); } catch (_) {} },
  polling: async (v) => { try { await intentar(() => call("set_scyrox_polling_rate", { hz: +v }), `${t("mouse_saved")} (${v} Hz)`); if (S.sxCfg) S.sxCfg.polling_rate_hz = +v; } catch (_) {} render(); },
  "dpi-sel": async (v) => {
    elegirDpi(+v); render();
    try { await intentar(() => call("set_scyrox_active_dpi", { index: +v }), `${t("mouse_saved")} (DPI #${+v + 1})`); if (S.sxCfg) S.sxCfg.current_dpi_index = +v; } catch (_) {}
    render();
  },
  "dpi-aplicar": async () => {
    const i = S.dpiSel, dpi = Math.max(50, Math.min(26000, Math.round(S.dpiDraft / 50) * 50)), color = rgb(S.dpiColor);
    try { await intentar(() => call("set_scyrox_dpi_stage", { stageIndex: i, dpi, color }), `${t("mouse_saved")} (${dpi} DPI)`); if (S.sxCfg) S.sxCfg.dpi_stages[i] = { value: dpi, color }; } catch (_) {}
    render();
  },
  lod: (v) => sensor("lod", +v, { lod_mm: +v }),
  "sx-sueno": (v) => sensor("sleep_time", +v, { sleep_time_code: +v }),

  // ajustes
  tema: (v) => { S.cfg.ui_theme.preset = v; S.cfg.ui_theme.accent = TEMAS[v]; aplicarTema(); guardarConfig(); render(); },
  "acento-reset": () => { const p = S.cfg.ui_theme.preset === "terminal" ? "terminal" : "manga"; S.cfg.ui_theme.accent = TEMAS[p]; aplicarTema(); guardarConfig(); render(); },

  // registro
  "logs-copiar": async () => ACC.copiar(await call("get_logs_text")),
  "logs-limpiar": async () => { await call("clear_logs"); S.logs = []; $("#logMini").innerHTML = ""; render(); },
};

/* casillas y campos (change / input) */
const CAMBIO = {
  arcoiris: (el) => { S.cfg.keyboard.rainbow = el.checked; render(); aplicarLuz(); },
  "color-luz": (el, fin) => { const [r, g, b] = rgb(el.value); S.cfg.keyboard.keyboard_rgb = { r, g, b, a: 255 }; if (fin) { render(); aplicarLuz(); } },
  pincel: (el, fin) => { S.brush = el.value; S.tool = "brush"; if (fin) render(); },
  "brillo-img": (el, fin) => { S.opts.brightness_pct = +el.value; if (fin) render(); else actualizarRango(el, `${el.value}%`); },
  autoreloj: (el) => { S.cfg.app.auto_sync_clock = el.checked; guardarConfig(); },
  fecha: (el) => { S.fecha = el.value; },
  hora: (el) => { S.hora = el.value; },
  "macro-nombre": (el) => { macroActual().name = el.value; },
  "macro-tecla": (el) => { macroActual().trigger_key = el.value; },
  "nueva-tecla": (el) => { S.nuevaTecla = el.value; },
  "nuevo-retardo": (el) => { S.nuevoRetardo = Math.max(1, +el.value || 1); },
  keepalive: async (el) => {
    try { S.ka = await call("set_dongle_keepalive", { enabled: el.checked }); S.cfg.app.dongle_keepalive_auto = el.checked; } catch (e) { aviso("error", String(e)); }
    render();
  },
  "dpi-draft": (el, fin) => { S.dpiDraft = +el.value; if (fin) render(); else actualizarRango(el, `${el.value} DPI`); },
  "dpi-num": (el, fin) => { S.dpiDraft = +el.value; if (fin) render(); },
  "dpi-color": (el) => { S.dpiColor = el.value; },
  "dpi-count": async (el) => {
    const n = +el.value;
    try { await intentar(() => call("set_scyrox_dpi_count", { count: n }), t("mouse_saved")); if (S.sxCfg) S.sxCfg.dpi_count = n; } catch (_) {}
    render();
  },
  debounce: (el, fin) => { S.debounce = +el.value; if (fin) sensor("debounce", S.debounce, { debounce_ms: S.debounce }); else actualizarRango(el, `${el.value} ms`); },
  "sx-largo": async (el) => {
    try { await intentar(() => call("set_scyrox_long_range", { enabled: el.checked }), t("mouse_saved")); S.sxCfg.long_range_mode = el.checked; } catch (_) {}
    render();
  },
  acento: (el, fin) => { S.cfg.ui_theme.accent = el.value; aplicarTema(); if (fin) guardarConfig(); },
};
function actualizarRango(el, texto) {
  el.style.setProperty("--p", ((el.value - el.min) / (el.max - el.min)) * 100 + "%");
  const b = el.previousElementSibling?.querySelector("b") || el.parentElement.previousElementSibling?.querySelector("b");
  if (b) b.textContent = texto;
}

/* ---------- eventos delegados ---------- */
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-a]");
  if (!el || el.tagName === "INPUT" || el.tagName === "SELECT" || el.closest(".chk")) return;
  const fn = ACC[el.dataset.a];
  if (fn) { e.preventDefault(); fn(el.dataset.v); }
});
function alCambiar(e, fin) {
  const el = e.target, a = el.dataset?.a;
  if (!a) return;
  if (a.startsWith("pref-")) { S.cfg.app[a.slice(5)] = el.checked; guardarConfig(t("settings_ok")); return; }
  if (a.startsWith("sys-")) { S.sys[a.slice(4)] = el.checked; return; }
  if (a.startsWith("sx-") && !CAMBIO[a]) { const k = a.slice(3); sensor(k, el.checked ? 1 : 0, { [k]: el.checked }); return; }
  CAMBIO[a]?.(el, fin);
}
document.addEventListener("input", (e) => { if (e.target.type !== "checkbox" && e.target.tagName !== "SELECT") alCambiar(e, false); });
document.addEventListener("change", (e) => alCambiar(e, true));

/* pintar teclas: arrastrar con clic izquierdo, clic derecho = cuentagotas */
let pintando = false;
function pintar(el) {
  const i = +el.dataset.k, k = S.keys[i];
  if (!k || el.classList.contains("knob")) return;
  if (S.tool === "picker") { S.brush = hex(k.r, k.g, k.b); S.tool = "brush"; render(); return; }
  const [r, g, b] = S.tool === "eraser" ? [0, 0, 0] : rgb(S.brush);
  Object.assign(k, { r, g, b }); pintarTecla(el, r, g, b);
}
document.addEventListener("mousedown", (e) => {
  const el = e.target.closest("#kbPaint .key"); if (!el) return;
  e.preventDefault();
  if (e.button === 2) { const k = S.keys[+el.dataset.k]; if (k) { S.brush = hex(k.r, k.g, k.b); S.tool = "brush"; render(); } return; }
  pintando = true; pintar(el);
});
document.addEventListener("mouseover", (e) => { if (pintando) { const el = e.target.closest("#kbPaint .key"); if (el) pintar(el); } });
addEventListener("mouseup", () => (pintando = false));
document.addEventListener("contextmenu", (e) => e.preventDefault());

/* teclado: 1-9 cambian de vista; grabador de macros */
let ultimaTecla = 0;
function grabarTecla(e, abajo) {
  if (e.repeat) return;
  e.preventDefault(); e.stopPropagation();
  const ahora = performance.now(), delay = Math.max(5, Math.min(5000, Math.round(ahora - ultimaTecla)));
  ultimaTecla = ahora;
  const key = e.key === " " ? "Space" : e.key.length === 1 ? e.key.toUpperCase() : e.key;
  macroActual()?.actions.push({ key, is_down: abajo, delay_ms: delay });
  if (!abajo) render();
}
addEventListener("keydown", (e) => {
  if (S.grabando) return grabarTecla(e, true);
  if (/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName)) return;
  if (e.key >= "1" && e.key <= "9" && !e.ctrlKey && !e.altKey && !e.metaKey) { const v = vistasVisibles()[+e.key - 1]; if (v) ACC.ir(v.id); }
}, true);
addEventListener("keyup", (e) => { if (S.grabando) grabarTecla(e, false); }, true);

/* =====================================================================================
   ARRANQUE
   ===================================================================================== */
async function iniciar() {
  if (!TA) { document.body.innerHTML = `<pre style="padding:30px;color:#d98880">PeripheralsForAll: run it with "cargo run --release" (window.__TAURI__ not found).</pre>`; return; }
  if (localStorage.getItem("pfa-sin-log")) document.body.classList.add("sin-log");
  estrellas();
  const [cfg, cfgPath, ak, sx, ka, keys, macros, gal, logs, diag] = await Promise.all([
    call("get_config"), call("get_config_path"), call("get_device_status"), call("get_scyrox_status"), call("get_dongle_keepalive_status"),
    call("get_per_key_colors"), call("get_macros"), call("list_gallery"), call("get_logs"), call("run_dongle_diagnostics").catch(() => null),
  ]);
  Object.assign(S, { cfg, cfgPath, ak, sx, ka, keys, macros, gal, diag, sys: { ...cfg.ak820_system } });
  S.pres = await call("detect_devices").catch(() => S.pres);
  IDIOMA = cfg.app.language === "es" ? "es" : "en";
  if (gal.length) { S.tftUrl = gal[0].data_url; S.tftPath = gal[0].path; }
  aplicarTema(); render();
  logs.forEach(agregarLog);

  TA.event.listen("app-log", (e) => agregarLog(e.payload));
  TA.event.listen("dongle-keepalive-status", (e) => { S.ka = e.payload; if (!document.activeElement?.matches("input,select")) render(); });
  TA.event.listen("tft-upload-progress", (e) => { S.up = e.payload; if (S.vista === "tft") render(); });
  TA.webview.getCurrentWebview().onDragDropEvent((e) => {
    const p = e.payload;
    if (p.type === "over" || p.type === "enter") { if (!S.arrastre) { S.arrastre = true; if (S.vista === "tft") render(); } }
    else if (p.type === "leave") { S.arrastre = false; if (S.vista === "tft") render(); }
    else if (p.type === "drop") { S.arrastre = false; if (p.paths?.[0]) { S.vista = "tft"; elegirArchivo(p.paths[0]); } else render(); }
  }).catch(() => {});

  // tras la conexión automática del backend, refresca estados; batería cada 30 s (10 s en la vista del mouse)
  setTimeout(async () => { S.ak = await call("get_device_status"); S.sx = await call("refresh_scyrox_battery").catch(() => S.sx); render(); }, 1500);
  // conectar / desconectar: se mira sysfs cada 2 s y, si cambia algo, se reescanea y la interfaz se adapta
  setInterval(async () => {
    const p = await call("detect_devices").catch(() => null);
    if (!p || (p.ak820pro === S.pres.ak820pro && p.scyrox === S.pres.scyrox)) return;
    const nuevos = [p.ak820pro && !S.pres.ak820pro && "AK820 Pro", p.scyrox && !S.pres.scyrox && "Scyrox"].filter(Boolean);
    const fuera = [!p.ak820pro && S.pres.ak820pro && "AK820 Pro", !p.scyrox && S.pres.scyrox && "Scyrox"].filter(Boolean);
    S.pres = p;
    if (!p.scyrox) S.sxCfg = null;
    await escanear(true).catch(() => {});
    if (p.scyrox && S.vista === "scyrox") leerMouse(true);
    if (nuevos.length) aviso("success", `${nuevos.join(", ")}: ${t("connected")}`);
    if (fuera.length) aviso("warning", `${fuera.join(", ")}: ${t("disconnected")}`);
    render();
  }, 2000);
  let tick = 0;
  setInterval(async () => {
    tick++;
    const r = $("#reloj"); if (r) r.textContent = horaIn(new Date()).slice(0, 5);
    const a = $("#ahora"); if (a) a.textContent = new Date().toLocaleString();
    if (tick % (S.vista === "scyrox" ? 10 : 30) === 0) {
      const antes = JSON.stringify(S.sx);
      S.sx = await call("refresh_scyrox_battery").catch(() => S.sx);
      if (JSON.stringify(S.sx) !== antes && !document.activeElement?.matches("input,select")) render();
    }
  }, 1000);
}

/* estrellas pixel del fondo (como el escritorio de stream-base) */
function estrellas() {
  let s = "";
  for (let i = 0; i < 70; i++) {
    const x = Math.random() * 100, y = Math.random() * 100, z = Math.random() < 0.15 ? 3 : 2;
    s += `<rect x="${x}%" y="${y}%" width="${z}" height="${z}" fill="var(--star)" opacity="${(0.15 + Math.random() * 0.35).toFixed(2)}"/>`;
  }
  $(".wall").innerHTML = `<svg xmlns="http://www.w3.org/2000/svg">${s}</svg>`;
}

iniciar().catch((e) => { console.error(e); aviso("error", String(e)); });
