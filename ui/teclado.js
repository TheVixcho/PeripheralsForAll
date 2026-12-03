/* AK820 Pro: distribución física 75 % (índices = matriz RGB de 144 LEDs) y simulación de efectos.
   [etiqueta, índice, ancho en unidades, separación antes]; la perilla lleva índice 14. */
const AK820 = [
  [["Esc",0,1],["F1",1,1,.35],["F2",2,1],["F3",3,1],["F4",4,1],["F5",5,1,.25],["F6",6,1],["F7",7,1],["F8",8,1],
   ["F9",9,1,.25],["F10",10,1],["F11",11,1],["F12",12,1],["Del",13,1,.2],["◉",14,1.15,.2]],
  [["`",15,1],["1",16,1],["2",17,1],["3",18,1],["4",19,1],["5",20,1],["6",21,1],["7",22,1],["8",23,1],["9",24,1],
   ["0",25,1],["-",26,1],["=",27,1],["Bksp",28,2],["PgUp",29,1.2,.2]],
  [["Tab",30,1.5],["Q",31,1],["W",32,1],["E",33,1],["R",34,1],["T",35,1],["Y",36,1],["U",37,1],["I",38,1],["O",39,1],
   ["P",40,1],["[",41,1],["]",42,1],["\\",43,1.5],["PgDn",44,1.2,.2]],
  [["Caps",45,1.75],["A",46,1],["S",47,1],["D",48,1],["F",49,1],["G",50,1],["H",51,1],["J",52,1],["K",53,1],["L",54,1],
   [";",55,1],["'",56,1],["Enter",57,2.25],["End",58,1.2,.2]],
  [["Shift",59,2.25],["Z",60,1],["X",61,1],["C",62,1],["V",63,1],["B",64,1],["N",65,1],["M",66,1],[",",67,1],[".",68,1],
   ["/",69,1],["Shift",70,1.75],["↑",71,1,.2]],
  [["Ctrl",72,1.25],["Win",73,1.25],["Alt",74,1.25],["",75,6.25],["Alt",76,1],["Fn",77,1],["←",78,1,.2],["↓",79,1],["→",80,1]],
];
const GRUPOS = { wasd: [32,46,47,48], flechas: [71,78,79,80], frow: [1,2,3,4,5,6,7,8,9,10,11,12], numeros: [15,16,17,18,19,20,21,22,23,24,25,26,27] };
/* modos con dirección: [dirección por defecto, otra] (0 izq, 1 abajo, 2 arriba, 3 der) */
const MODO_DIRS = { 10: [2,1], 11: [0,3], 16: [0,3], 18: [0,3] };

function hsl(h, s, l) {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2*l - 1)) * s, x = c * (1 - Math.abs((h/60) % 2 - 1)), m = l - c/2;
  const [r,g,b] = h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];
  return [Math.round((r+m)*255), Math.round((g+m)*255), Math.round((b+m)*255)];
}

/* Dibuja el teclado dentro de `el`. modo "ver" (vista previa) o "pintar". tft = URL de imagen para la mini pantalla. */
function tecladoHTML(tft) {
  return `<div class="kb">` + AK820.map((fila, f) => `<div class="kr">` + fila.map(([l, i, u, gap], c) =>
    `<div class="key${i === 14 ? " knob" : ""}" data-k="${i}" data-f="${f}" data-c="${c}" style="flex:${u} 1 0;${gap ? `margin-left:${gap*16}px` : ""}"><span>${l}</span></div>`
  ).join("") + (f === 4 ? `<div class="tftmini" title='0.85" TFT'>${tft ? `<img src="${tft}">` : "<span>tft</span>"}</div>` : "") + `</div>`).join("") + `</div>`;
}

function pintarTecla(el, r, g, b) {
  const lit = r + g + b > 18;
  el.style.setProperty("--k", `rgb(${r},${g},${b})`);
  el.classList.toggle("lit", lit);
}

/* color simulado de una tecla para el efecto actual (fase avanza con el tiempo) */
function colorEfecto(cfg, i, f, c, fase) {
  const m = cfg.mode;
  if (m === 0 || cfg.brightness === 0) return [0,0,0];
  const bf = Math.max(.18, cfg.brightness / 5), sg = (cfg.direction === 3 || cfg.direction === 1) ? -1 : 1;
  let [r,g,b] = [cfg.keyboard_rgb.r, cfg.keyboard_rgb.g, cfg.keyboard_rgb.b], k = 1;
  if (m === 1) { if (cfg.rainbow) [r,g,b] = hsl(c*24 + f*18, .92, .55); }
  else if (m === 7 || m === 17) { k = .22 + .78*(.5 + .5*Math.sin(fase*2.2)); if (cfg.rainbow) [r,g,b] = hsl(fase*45, .92, .55); }
  else if (m === 8) [r,g,b] = hsl(fase*70, .92, .55);
  else if (m === 9 || m === 13 || m === 15) {
    const d = Math.hypot(c - 7, (f - 2.5)*1.4);
    if (cfg.rainbow) [r,g,b] = hsl(d*28 - fase*110, .94, .55); else k = .2 + .8*(.5 + .5*Math.sin(d*.95 - fase*3.8));
  } else if (m >= 4 && m <= 6) {
    const h = Math.sin(i*12.9898 + Math.floor(fase*2.5)*78.233)*43758.5453; k = .25 + .75*(h - Math.floor(h));
    if (cfg.rainbow || m === 6) [r,g,b] = hsl(i*31 + fase*65, .92, .56);
  } else {
    const eje = m === 10 ? f*42*sg : m === 18 ? (c*18 + f*28)*sg : c*24*sg;
    if (cfg.rainbow) [r,g,b] = hsl(eje + fase*120, .92, .56); else k = .28 + .72*(.5 + .5*Math.sin(eje*.04 + fase*3.2));
  }
  return [Math.round(r*k*bf), Math.round(g*k*bf), Math.round(b*k*bf)];
}

/* bucle de animación de la vista previa: solo corre mientras el teclado está en pantalla */
let animKb = 0;
function animarTeclado(raiz, cfgFn) {
  cancelAnimationFrame(animKb);
  const teclas = [...raiz.querySelectorAll(".key:not(.knob)")].map(el => [el, +el.dataset.k, +el.dataset.f, +el.dataset.c]);
  let fase = 0, ultimo = performance.now();
  const paso = (ahora) => {
    if (!raiz.isConnected) return;
    const cfg = cfgFn();
    fase = (fase + (ahora - ultimo)/1000 * (.4 + cfg.speed*.42)) % 1000; ultimo = ahora;
    for (const [el, i, f, c] of teclas) pintarTecla(el, ...colorEfecto(cfg, i, f, c, fase));
    animKb = requestAnimationFrame(paso);
  };
  animKb = requestAnimationFrame(paso);
}
