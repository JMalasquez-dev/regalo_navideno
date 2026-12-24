'use strict';
// Copia limpia del archivo, para poder guardarlo con las fotos dentro
const FUENTE = document.documentElement.outerHTML;
const $ = id => document.getElementById(id);
const recursosExportacion = Promise.all([fetch('style.css'),fetch('script.js')]).then(async ([css,js])=>{
  if(!css.ok || !js.ok) throw new Error('No se pudieron cargar los archivos del proyecto.');
  return [await css.text(),await js.text()];
}).catch(error=>{ console.warn('Se usaran los archivos externos al guardar.',error); return null; });
const lienzo = $('lienzo'), ctx = lienzo.getContext('2d');
const TAU = Math.PI * 2;
const azar = (a = 0, b = 1) => a + Math.random() * (b - a);
const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const suave = t => t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t+2, 3)/2;
let W = 0, H = 0, movil = false;
let zoomVista = 1, distanciaPinza = 0;
const puntosActivos = new Map();

/* ---------- Colores ---------- */
const TEMAS = [
  ['#ffffff','#fff1cf','#ffd58a','#ffb45c','#dfe9ff'],  // dorado
  ['#ffffff','#5dffb0','#1fbf72','#ff5c6c','#ffe08a'],  // verde y rojo
  ['#ffffff','#bcd4ff','#6f9bff','#a9efff','#8f86ff'],  // azul plata
  ['#ffffff','#ffc6e4','#ff86c2','#c79bff','#ffe3b0']   // rosa
];
let tema = 0, sprites = [];
function crearSprite(color){
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d'), r = g.createRadialGradient(16,16,0,16,16,16);
  r.addColorStop(0,'#fff'); r.addColorStop(.18,color); r.addColorStop(.42,color+'55'); r.addColorStop(1,color+'00');
  g.fillStyle = r; g.fillRect(0,0,32,32); return c;
}
function ponerTema(i){ tema = i % TEMAS.length; sprites = TEMAS[tema].map(crearSprite); }
ponerTema(0);

/* ---------- Part�culas ---------- */
// Coordenadas en unidades del �rbol: y = 0 punta, y = 1 base
let particulas = [], nieve = [];
function radioEn(y){ const piso = (y*9) % 1; return (.025 + y*.36) * (.78 + .30*piso); }
function puntoDisperso(){
  const a = azar(0,TAU), r = Math.pow(Math.random(),.6);
  return [Math.cos(a)*r*1.25, .5 + Math.sin(a)*r*.68, azar(-.7,.7)];
}
function crearParticulas(){
  const n = movil ? 2800 : 5600;
  particulas = [];
  for(let i=0;i<n;i++){
    const tipo = Math.random();
    let y = Math.pow(Math.random(),.68), a = azar(0,TAU), r, tam = azar(.006,.015), col;
    if(tipo < .70){ r = radioEn(y)*azar(.4,1.06); }
    else if(tipo < .84){ // guirnaldas en espiral
      y = Math.random(); a = y*TAU*7 + (i%2)*Math.PI; r = (.03+y*.37); tam = azar(.01,.018);
    } else if(tipo < .90){ r = radioEn(y)*azar(1.05,1.5); tam = azar(.004,.01); }
    else { r = radioEn(y)*azar(0,.6); }
    col = Math.random() < .5 ? (Math.random()<.5?0:1) : 2 + (Math.random()*3|0);
    if(Math.random() < .025){ tam = azar(.028,.045); col = 2 + (Math.random()*2|0); } // esferas
    particulas.push({t:[Math.cos(a)*r, y, Math.sin(a)*r], s:puntoDisperso(), tam, col, fase:azar(0,TAU), ret:azar(0,.35)});
  }
  nieve = Array.from({length: movil?120:260}, () => ({x:Math.random(), y:Math.random(), v:azar(.004,.022), r:azar(.4,1.7), f:azar(0,TAU)}));
}

/* ---------- Fotos ---------- */
let fotos = [], tarjetas = [];
function fechaDe(d){ return d.getFullYear()+'.'+(d.getMonth()+1)+'.'+d.getDate(); }
function ejemplo(i){
  const c = document.createElement('canvas'); c.width = c.height = 240;
  const g = c.getContext('2d'), h = [215,345,160,35,270][i%5], d = g.createLinearGradient(0,0,240,240);
  d.addColorStop(0,`hsl(${h} 45% 48%)`); d.addColorStop(1,`hsl(${h+40} 50% 16%)`);
  g.fillStyle = d; g.fillRect(0,0,240,240);
  g.fillStyle = 'rgba(255,255,255,.92)'; g.textAlign='center'; g.textBaseline='middle';
  g.font = '96px serif'; g.fillText(['?','?','?','?','?'][i%5],120,105);
  g.font = '26px sans-serif'; g.fillText('Tu foto',120,196);
  return c;
}
const EJEMPLOS = [0,1,2,3,4].map(ejemplo);
function repartirTarjetas(){
  const n = lim(Math.max(fotos.length, movil?18:24), 0, 60);
  const columnas = movil ? 4 : 6;
  const spreadX = Math.min(.36, W / Math.max(escalaArbol(), 1) * (movil ? .22 : .125));
  const jitterX = Math.min(.035, spreadX * .16);
  tarjetas = Array.from({length:n}, (_,i) => {
    const y = .22 + .72*Math.sqrt((i+.5)/n), a = i*2.39996, r = radioEn(y)*1.06 + .012;
    const col = i % columnas, fila = Math.floor(i/columnas), filas = Math.ceil(n/columnas);
    return { foto: i < fotos.length ? i : -1, ej: i%5,
      t:[Math.cos(a)*r, y, Math.sin(a)*r],
      s:[(col-(columnas-1)/2)*spreadX + azar(-jitterX,jitterX), .12 + (fila+.5)/filas*.78 + azar(-.035,.035), azar(-.45,.35)],
      giro:azar(-.08,.08), fase:azar(0,TAU), caja:null };
  });
}
function cargarImagen(src){ return new Promise((ok,no)=>{ const im = new Image(); im.onload=()=>ok(im); im.onerror=no; im.src=src; }); }
async function leerArchivo(f){
  const url = URL.createObjectURL(f);
  try{
    const im = await cargarImagen(url), k = Math.min(1, 640/Math.max(im.width,im.height));
    const c = document.createElement('canvas'); c.width = Math.round(im.width*k); c.height = Math.round(im.height*k);
    c.getContext('2d').drawImage(im,0,0,c.width,c.height);
    const src = c.toDataURL('image/jpeg',.82);
    return {src, fecha: fechaDe(new Date(f.lastModified)), img: await cargarImagen(src)};
  } finally { URL.revokeObjectURL(url); }
}
async function leerVarios(lista){
  const res = [];
  for(const f of lista){ try{ res.push(await leerArchivo(f)); }catch(e){ avisar('No se pudo leer �'+f.name+'�. Usa JPG o PNG.'); } }
  return res;
}

/* ---------- Estado ---------- */
let t0 = performance.now(), antes = t0, reloj = 0;
let morf = 0, meta = 0, angulo = 0, velGiro = .22, abierta = null, zoom = 0, ultima = null;
let fuegos = [], chispas = [], fugaces = [], proxFugaz = 2.5, proxFuego = 14, fiesta = false;
const puntero = {abajo:false, x:0, y:0, x0:0, y0:0, movido:0};

function dispersar(v){
  if(abierta) cerrarFoto();
  if((v?1:0) === meta) return;
  meta = v?1:0;
  if(!v){ ponerTema(tema + (fiesta?1:0)); if(fiesta) lanzarFuegos(); }
  $('bDispersar').textContent = v ? '? Reunir' : '? Dispersar';
}
function abrirFoto(c){
  abierta = ultima = c;
  $('fecha').value = c.foto>=0 ? fotos[c.foto].fecha : fechaDe(new Date());
  $('fecha').disabled = c.foto<0; $('bQuitar').hidden = c.foto<0;
  $('ficha').hidden = false; $('barra').classList.remove('ver'); $('titulo').style.opacity = 0;
  if(fiesta) lanzarFuegos();
}
function cerrarFoto(){
  abierta = null; $('ficha').hidden = true; $('barra').classList.add('ver'); $('titulo').style.opacity = 1;
}

/* ---------- Efectos ---------- */
function lanzarFuegos(){
  for(const x of [azar(.05,.22), azar(.78,.95)]){
    const y = azar(.18,.45);
    for(let i=0;i<90;i++){
      const a = azar(0,TAU), v = azar(.3,1)*H*.22;
      chispas.push({x:x*W, y:y*H, vx:Math.cos(a)*v, vy:Math.sin(a)*v, vida:1, col:Math.random()<.6?0:1+(Math.random()*3|0)});
    }
  }
}
function destello(x,y,r,alfa){
  ctx.save(); ctx.translate(x,y); ctx.globalAlpha = alfa;
  ctx.drawImage(sprites[1],-r*.55,-r*.55,r*1.1,r*1.1);
  for(const [ang,largo] of [[0,1],[Math.PI/2,1.25],[Math.PI/4,.4],[-Math.PI/4,.4]]){
    ctx.save(); ctx.rotate(ang);
    const g = ctx.createLinearGradient(-r*largo,0,r*largo,0);
    g.addColorStop(0,'rgba(255,240,210,0)'); g.addColorStop(.5,'rgba(255,250,235,.95)'); g.addColorStop(1,'rgba(255,240,210,0)');
    ctx.fillStyle = g; ctx.fillRect(-r*largo,-1,r*largo*2,2); ctx.restore();
  }
  ctx.restore();
}

/* ---------- Dibujo ---------- */
function ajustar(){
  const dpr = Math.min(devicePixelRatio||1, 1.5);
  W = innerWidth; H = innerHeight; movil = W < 700;
  lienzo.width = W*dpr; lienzo.height = H*dpr; ctx.setTransform(dpr,0,0,dpr,0,0);
}
const escalaBase = () => Math.min(H*.68, W*1.15);
const escalaArbol = () => escalaBase()*zoomVista;
const altoArbol = () => (H - escalaBase())*.45;
function proyectar(x,y,z){
  const p = 2.4/(2.4+z), u = escalaArbol(), medio = altoArbol() + escalaBase()*.5;
  return [W/2 + x*u*p, medio + (y-.5)*u*p, p];
}
function fondo(){
  let g = ctx.createLinearGradient(0,0,0,H);
  g.addColorStop(0,'#090b1c'); g.addColorStop(.55,'#0d1028'); g.addColorStop(1,'#2b3552');
  ctx.fillStyle = g; ctx.fillRect(0,0,W,H);
  g = ctx.createRadialGradient(W/2,H*.88,0,W/2,H*.88,Math.max(W,H)*.55);
  g.addColorStop(0,'rgba(170,205,230,.34)'); g.addColorStop(1,'rgba(170,205,230,0)');
  ctx.fillStyle = g; ctx.fillRect(0,0,W,H);
}
function base(alfa){
  if(alfa <= .01) return;
  const [x,y] = proyectar(0,1.02,0), u = escalaArbol();
  ctx.save(); ctx.globalAlpha = alfa; ctx.lineWidth = 1;
  [.2,.34,.46,.6].forEach((r,i)=>{
    ctx.strokeStyle = `rgba(215,235,255,${.32 - i*.06})`;
    ctx.setLineDash(i%2 ? [3,9] : []); ctx.lineDashOffset = reloj*(i-1.5)*9;
    ctx.beginPath(); ctx.ellipse(x,y,u*r,u*r*.17,0,0,TAU); ctx.stroke();
  });
  ctx.setLineDash([]);
  // regalos
  const colores = ['#f4e7c8','#c9d8ff','#e9b7b7','#d8c27c','#bfe3cf'];
  const regalos = Array.from({length:11},(_,i)=>{ const a = i/11*TAU + angulo; return {i, x:Math.cos(a)*.27, z:Math.sin(a)*.27}; }).sort((a,b)=>b.z-a.z);
  for(const r of regalos){
    const [px,py,p] = proyectar(r.x,1,r.z), w = u*(.034 + (r.i%3)*.009)*p, h = w*(.8 + (r.i%2)*.35);
    ctx.globalAlpha = alfa*.85;
    ctx.fillStyle = colores[r.i%5]; ctx.fillRect(px-w/2,py-h+w*.3,w,h);
    ctx.fillStyle = '#fff7e0'; ctx.fillRect(px-w*.08,py-h+w*.3,w*.16,h); ctx.fillRect(px-w/2,py-h*.55+w*.3,w,w*.13);
    ctx.beginPath(); ctx.ellipse(px-w*.16,py-h+w*.24,w*.17,w*.09,.5,0,TAU); ctx.ellipse(px+w*.16,py-h+w*.24,w*.17,w*.09,-.5,0,TAU); ctx.fill();
  }
  ctx.restore();
}
function polaroid(img, texto, cx, cy, w, giro, alfa, estrecho){
  const h = w*1.28, m = w*.07, lado = w - m*2;
  ctx.save(); ctx.translate(cx,cy); ctx.rotate(giro); ctx.scale(estrecho,1); ctx.globalAlpha = alfa;
  ctx.fillStyle = '#f4f2ec'; ctx.shadowColor = 'rgba(200,220,255,.55)'; ctx.shadowBlur = w>100?30:6;
  ctx.fillRect(-w/2,-h/2,w,h); ctx.shadowBlur = 0;
  const s = Math.min(img.width,img.height);
  ctx.drawImage(img,(img.width-s)/2,(img.height-s)/2,s,s,-lado/2,-h/2+m,lado,lado);
  if(w > (movil ? 30 : 44)){
    const fontSize = movil ? Math.max(7,Math.min(9,lado*.23)) : w*.075;
    ctx.fillStyle = '#6d6a66'; ctx.font = `italic ${fontSize}px Georgia,serif`; ctx.textAlign='left'; ctx.textBaseline='middle';
    ctx.fillText(texto, -lado/2, h/2 - (h-lado-m)/2);
  }
  ctx.restore();
}
function datosFoto(c){ return c.foto>=0 ? [fotos[c.foto].img, fotos[c.foto].fecha] : [EJEMPLOS[c.ej], '']; }

function cuadro(ahora){
  const dt = Math.min(.05,(ahora-antes)/1000); antes = ahora; reloj = (ahora-t0)/1000;
  morf += lim((meta - morf)*dt*3.2, -1, 1);
  zoom += ((abierta?1:0) - zoom)*Math.min(1,dt*7);
  if(!puntero.abajo && puntosActivos.size === 0 && !abierta){ angulo += velGiro*dt; velGiro += (.22 - velGiro)*dt*1.2; }

  ctx.globalCompositeOperation = 'source-over'; fondo();

  // estrellas y nieve
  ctx.fillStyle = '#eaf2ff';
  for(const n of nieve){
    n.y = (n.y + n.v*dt)%1;
    ctx.globalAlpha = .25 + .45*Math.abs(Math.sin(reloj*1.3+n.f));
    ctx.beginPath(); ctx.arc((n.x + Math.sin(reloj*.5+n.f)*.008)*W, n.y*H, n.r, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;

  const intro = lim((reloj-1.6)/3.4);
  base(lim((reloj-4)/1.5)*(1-morf));

  const cos = Math.cos(angulo), sen = Math.sin(angulo), u = escalaArbol();
  const lugar = (o, ret) => {
    const m = suave(lim(morf*1.35 - ret));
    const tx = o.t[0]*cos - o.t[2]*sen, tz = o.t[0]*sen + o.t[2]*cos;
    const sx = o.s[0] + Math.sin(reloj*.4 + o.fase)*.02, sy = o.s[1] + Math.cos(reloj*.5 + o.fase)*.015;
    let x = tx + (sx*Math.min(1,W/H*1.0) - tx)*m, y = o.t[1] + (sy-o.t[1])*m, z = tz + (o.s[2]-tz)*m;
    const k = suave(lim((intro - ret)/.65));
    return [x*k, .22 + (y-.22)*k, z*k, m];
  };

  const detras = [], delante = [];
  if(reloj > 1.5) for(const p of particulas){
    const [x,y,z] = lugar(p, p.ret);
    (z>0 ? detras : delante).push([p,x,y,z]);
  }
  const pintar = lista => {
    ctx.globalCompositeOperation = 'lighter';
    for(const [p,x,y,z] of lista){
      const [px,py,esc] = proyectar(x,y,z);
      const brillo = .55 + .45*Math.sin(reloj*3 + p.fase*5);
      const d = p.tam*u*esc*(.55+.3*brillo)*(abierta?.8:1);
      ctx.globalAlpha = lim((z>0?.36:.66)*(.35+.65*brillo))*(1-zoom*.6);
      ctx.drawImage(sprites[p.col], px-d, py-d, d*2, d*2);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  };
  pintar(detras);
  pintar(delante);

  // estrella de la punta
  const punta = lim((reloj-4.2))*(1-morf);
  if(punta > 0){ const [x,y] = proyectar(0,-.005,0); destello(x,y,u*.075*(1+.08*Math.sin(reloj*4)),punta); }
  // destello inicial
  if(reloj < 2.6){ const [x,y] = proyectar(0,.22,0); destello(x,y,u*(.03+.17*Math.sin(lim(reloj/2.6)*Math.PI)),lim(reloj*2)*lim((2.6-reloj)*2)); }

  // estrellas fugaces
  proxFugaz -= dt;
  if(proxFugaz < 0){ proxFugaz = azar(1.8,4.5); const d = Math.random()<.5?1:-1;
    fugaces.push({x:azar(.1,.9)*W, y:azar(.05,.35)*H, vx:d*azar(.3,.5)*W, vy:azar(.12,.25)*H, vida:1}); }
  fugaces = fugaces.filter(f => (f.vida -= dt*1.1) > 0);
  for(const f of fugaces){
    f.x += f.vx*dt; f.y += f.vy*dt;
    const g = ctx.createLinearGradient(f.x,f.y,f.x-f.vx*.18,f.y-f.vy*.18);
    const a = Math.sin(f.vida*Math.PI);
    g.addColorStop(0,`rgba(255,255,255,${a})`); g.addColorStop(1,'rgba(255,255,255,0)');
    ctx.strokeStyle = g; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(f.x,f.y); ctx.lineTo(f.x-f.vx*.18,f.y-f.vy*.18); ctx.stroke();
  }

  // fuegos artificiales
  if(fiesta && (proxFuego -= dt) < 0){ proxFuego = azar(5,9); lanzarFuegos(); }
  ctx.globalCompositeOperation = 'lighter';
  chispas = chispas.filter(c => (c.vida -= dt*.65) > 0);
  for(const c of chispas){
    c.vx *= 1-dt*1.6; c.vy = c.vy*(1-dt*1.6) + H*.09*dt; c.x += c.vx*dt; c.y += c.vy*dt;
    ctx.globalAlpha = c.vida; ctx.drawImage(sprites[c.col], c.x-6, c.y-6, 12, 12);
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';

  // Fotos por encima de las luces y los efectos para que sigan claras en el celular.
  const visibles = lim((reloj-2.6)/2);
  const orden = tarjetas.map(c => ({c, v:lugar(c, (c.fase/TAU)*.3)})).sort((a,b)=>b.v[2]-a.v[2]);
  for(const {c,v} of orden){
    const [x,y,z,m] = v, [px,py,esc] = proyectar(x,y,z);
    const w = u*(movil ? .066 + .024*m : .08 + .032*m)*esc;
    const frente = Math.abs(Math.sin(Math.atan2(c.t[2],c.t[0]) + angulo));
    const estrecho = 1 - (1 - (.28 + .72*frente))*(1-m);
    if(m < .5){ // hilo
      const [hx,hy] = proyectar(x*.55, y-.055, z*.55);
      ctx.strokeStyle = `rgba(225,235,255,${.45*(1-m*2)*visibles})`; ctx.lineWidth = .8;
      ctx.beginPath(); ctx.moveTo(hx,hy); ctx.lineTo(px,py-w*.82); ctx.lineTo(px,py-w*.64); ctx.stroke();
    }
    c.caja = [px,py,w*estrecho,w*1.28,z];
    if(c !== abierta || zoom < .05){
      const [img,texto] = datosFoto(c);
      polaroid(img, texto, px, py, w, c.giro + Math.sin(reloj+c.fase)*.03, visibles*(z>.12?.6:1)*(1-zoom*.45), estrecho);
    }
  }

  // foto abierta
  if(zoom > .05 && ultima && ultima.caja){
    const [px,py,,] = ultima.caja, w = Math.min(W*.66, H*.5), [img,texto] = datosFoto(ultima);
    const z = suave(lim(zoom));
    polaroid(img, texto, px+(W/2-px)*z, py+(H*.45-py)*z, ultima.caja[3]/1.28 + (w - ultima.caja[3]/1.28)*z, .015*Math.sin(reloj), 1, 1);
  }
  dibujarMano();
  requestAnimationFrame(cuadro);
}

/* ---------- Rat�n y toque ---------- */
function tarjetaEn(x,y,margen=4){
  let mejor = null;
  for(const c of tarjetas){
    if(!c.caja) continue;
    const [px,py,w,h,z] = c.caja;
    if(Math.abs(x-px) < w/2+margen && Math.abs(y-py) < h/2+margen && (!mejor || z < mejor.caja[4])) mejor = c;
  }
  return mejor;
}
lienzo.addEventListener('pointerdown', e => {
  puntosActivos.set(e.pointerId,{x:e.clientX,y:e.clientY});
  lienzo.setPointerCapture(e.pointerId);
  if(puntosActivos.size === 1){
    Object.assign(puntero,{abajo:true, x:e.clientX, y:e.clientY, movido:0}); velGiro = 0;
  } else if(puntosActivos.size === 2){
    puntero.abajo = false; puntero.movido = 9;
    const [a,b] = puntosActivos.values(); distanciaPinza = Math.hypot(a.x-b.x,a.y-b.y);
  }
});
lienzo.addEventListener('pointermove', e => {
  if(puntosActivos.has(e.pointerId)) puntosActivos.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(puntosActivos.size >= 2){
    const [a,b] = puntosActivos.values(), distancia = Math.hypot(a.x-b.x,a.y-b.y);
    if(distanciaPinza > 0) zoomVista = lim(zoomVista*distancia/distanciaPinza,.7,2.2);
    distanciaPinza = distancia; return;
  }
  if(!puntero.abajo){ lienzo.style.cursor = tarjetaEn(e.clientX,e.clientY) ? 'pointer':'default'; return; }
  const dx = e.clientX - puntero.x; puntero.movido += Math.abs(dx) + Math.abs(e.clientY-puntero.y);
  puntero.x = e.clientX; puntero.y = e.clientY;
  if(!abierta){ angulo += dx*.009; velGiro = lim(dx*.3,-3,3); }
});
lienzo.addEventListener('pointerup', e => {
  const estabaPinzando = puntosActivos.size >= 2;
  puntosActivos.delete(e.pointerId);
  if(estabaPinzando){
    distanciaPinza = 0; puntero.abajo = false;
    const restante = puntosActivos.values().next().value;
    if(restante) Object.assign(puntero,{x:restante.x,y:restante.y,movido:9});
    return;
  }
  puntero.abajo = false;
  if(puntero.movido > 8 || reloj < 4) return;
  if(abierta){ cerrarFoto(); return; }
  const c = tarjetaEn(e.clientX,e.clientY); if(c) abrirFoto(c);
});
lienzo.addEventListener('pointercancel', e => { puntosActivos.delete(e.pointerId); distanciaPinza = 0; puntero.abajo = false; });
lienzo.addEventListener('wheel', e => {
  e.preventDefault();
  zoomVista = lim(zoomVista*Math.exp(-e.deltaY*.001),.7,2.2);
},{passive:false});
addEventListener('keydown', e => {
  if(e.target.tagName === 'INPUT') return;
  if(e.code === 'Space'){ e.preventDefault(); dispersar(!meta); }
  if(e.key === 'c') ponerTema(tema+1);
  if(e.key === 'f') lanzarFuegos();
  if(e.key === '+' || e.key === '=') zoomVista = lim(zoomVista*1.12,.7,2.2);
  if(e.key === '-') zoomVista = lim(zoomVista/1.12,.7,2.2);
  if(e.key === '0') zoomVista = 1;
  if(e.key === 'Escape' && abierta) cerrarFoto();
});

/* ---------- Botones ---------- */
let tAviso;
function avisar(texto, ms=3500){
  $('aviso').textContent = texto; $('aviso').classList.add('ver');
  clearTimeout(tAviso); tAviso = setTimeout(()=>$('aviso').classList.remove('ver'), ms);
}
$('bDispersar').onclick = () => dispersar(!meta);
$('bAnadir').onclick = () => $('archivos').click();
$('archivos').onchange = async e => {
  const nuevas = await leerVarios([...e.target.files]); e.target.value = '';
  if(!nuevas.length) return;
  fotos.push(...nuevas); repartirTarjetas(); $('guardar').hidden = false;
  avisar(nuevas.length+' foto(s) agregada(s). Pulsa Guardar para enviar.');
};
$('bCambiar').onclick = () => $('reemplazo').click();
$('reemplazo').onchange = async e => {
  const [nueva] = await leerVarios([...e.target.files]); e.target.value = '';
  if(!nueva || !abierta) return;
  if(abierta.foto >= 0) fotos[abierta.foto] = nueva;
  else { fotos.push(nueva); abierta.foto = fotos.length-1; }
  $('fecha').value = nueva.fecha; $('fecha').disabled = false; $('bQuitar').hidden = false; $('guardar').hidden = false;
};
$('bQuitar').onclick = () => {
  const i = abierta.foto; cerrarFoto(); fotos.splice(i,1); repartirTarjetas(); $('guardar').hidden = false;
};
$('bCerrar').onclick = cerrarFoto;
$('fecha').oninput = e => { if(abierta && abierta.foto>=0){ fotos[abierta.foto].fecha = e.target.value; $('guardar').hidden = false; } };

function imagenParaGuardar(imagen){
  const escala = Math.min(1,640/Math.max(imagen.width,imagen.height));
  const lienzoTemporal = document.createElement('canvas');
  lienzoTemporal.width = Math.round(imagen.width*escala);
  lienzoTemporal.height = Math.round(imagen.height*escala);
  lienzoTemporal.getContext('2d').drawImage(imagen,0,0,lienzoTemporal.width,lienzoTemporal.height);
  return lienzoTemporal.toDataURL('image/jpeg',.82);
}
async function guardarParaEnviar(){
  const boton = $('guardar'); boton.disabled = true;
  avisar('Preparando las fotos para descargar...', 12000);
  try{
    const doc = new DOMParser().parseFromString(FUENTE,'text/html');
    const fotosGuardadas = fotos.map(f=>({src:f.src.startsWith('data:') ? f.src : imagenParaGuardar(f.img), fecha:f.fecha}));
    doc.getElementById('fotos').textContent = JSON.stringify(fotosGuardadas).replace(/</g,'\\u003c');

    let independiente = false;
    try{
    const recursos = await recursosExportacion;
    if(!recursos) throw new Error('No se pudieron cargar los archivos del proyecto.');
    const [css,js] = recursos;
      const enlace = doc.querySelector('link[rel="stylesheet"][href="style.css"]');
    if(enlace){ const estilos = doc.createElement('style'); estilos.textContent = css; enlace.replaceWith(estilos); }
    else if(doc.querySelector('style')) doc.querySelector('style').textContent = css;
      const externo = doc.querySelector('script[src="script.js"]');
    const codigoSeguro = js.replace(/<\/script/gi,'<\\/script');
    if(externo){ const integrado = doc.createElement('script'); integrado.textContent = codigoSeguro; externo.replaceWith(integrado); }
    else{
      const integrado = [...doc.querySelectorAll('script:not([type])')].pop();
      if(integrado) integrado.textContent = codigoSeguro;
    }
      independiente = true;
    }catch(error){ console.warn('Se usaran los archivos externos al guardar.',error); }

    const archivo = new Blob(['<!DOCTYPE html>\n'+doc.documentElement.outerHTML],{type:'text/html;charset=utf-8'});
    const url = URL.createObjectURL(archivo), enlaceDescarga = document.createElement('a');
    enlaceDescarga.href = url; enlaceDescarga.download = 'feliz-navidad-para-ti.html';
    enlaceDescarga.style.display = 'none'; document.body.appendChild(enlaceDescarga); enlaceDescarga.click(); enlaceDescarga.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    avisar(independiente ? 'Descarga lista. Busca el archivo en Descargas.' : 'Descarga lista. Adjunta style.css y script.js si abriste el proyecto localmente.', 7000);
  }catch(error){
    console.error(error); avisar('No se pudo preparar la descarga. Intentalo de nuevo.',6000);
  }finally{ boton.disabled = false; }
}
$('guardar').onclick = guardarParaEnviar;

/* ---------- M�sica: Jingle Bells (dominio p�blico) ---------- */
let audio = null, tMusica = null, sonando = false;
const NOTAS = {C:523.25,D:587.33,E:659.25,F:698.46,G:783.99};
const MELODIA = 'E1 E1 E2 E1 E1 E2 E1 G1 C1.5 D.5 E4 F1 F1 F1.5 F.5 F1 E1 E1 E.5 E.5 E1 D1 D1 E1 D2 G2 E1 E1 E2 E1 E1 E2 E1 G1 C1.5 D.5 E4 F1 F1 F1.5 F.5 F1 E1 E1 E.5 E.5 G1 G1 F1 D1 C4'
  .split(' ').map(n => [NOTAS[n[0]], +n.slice(1)]);
function campana(f,cuando,vol){
  for(const [mult,v] of [[1,1],[2,.35],[3.01,.12]]){
    const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = f*mult; g.gain.setValueAtTime(0,cuando);
    g.gain.linearRampToValueAtTime(vol*v,cuando+.01); g.gain.exponentialRampToValueAtTime(.0001,cuando+1.3);
    o.connect(g).connect(audio.destination); o.start(cuando); o.stop(cuando+1.4);
  }
}
function tocar(){
  let t = audio.currentTime + .1;
  MELODIA.forEach(([f,d],i) => { campana(f,t,.11); if(i%4===0) campana(f/4,t,.06); t += d*.3; });
  tMusica = setTimeout(tocar, (t - audio.currentTime + 1)*1000);
}
function sonido(on){
  sonando = on; $('bSonido').classList.toggle('activo',on); clearTimeout(tMusica);
  if(audio){ audio.close(); audio = null; }
  if(on){ audio = new (window.AudioContext||window.webkitAudioContext)(); tocar(); }
}
$('bSonido').onclick = () => sonido(!sonando);

/* ---------- Gestos con la c�mara (MediaPipe) ---------- */
let detector = null, gestos = false, cargando = false, mano = null, tVideo = -1, ultimoGesto = '', repeticiones = 0, hecho = '', xAnterior = null;
const HUESOS = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[0,17],[17,18],[18,19],[19,20]];
const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';

function apagarCamara(){
  gestos = false; mano = null;
  const v = $('camara'); if(v.srcObject) v.srcObject.getTracks().forEach(t=>t.stop()); v.srcObject = null;
  $('bGestos').classList.remove('activo'); $('guia').hidden = true;
}
async function encenderCamara(){
  if(cargando) return;
  cargando = true; $('bGestos').classList.add('activo');
  avisar('Activando la c�mara y el reconocimiento de gestos�', 20000);
  try{
    const flujo = await navigator.mediaDevices.getUserMedia({video:{width:640,height:480,facingMode:'user'}});
    const v = $('camara'); v.srcObject = flujo; await v.play();
    if(!detector){
      const vision = await import(MP+'/vision_bundle.mjs');
      const archivos = await vision.FilesetResolver.forVisionTasks(MP+'/wasm');
      detector = await vision.HandLandmarker.createFromOptions(archivos,{
        baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'},
        runningMode:'VIDEO', numHands:1 });
    }
    gestos = true; fiesta = true; proxFuego = 6; $('guia').hidden = false;
    avisar('Muestra una mano delante de la c�mara', 5000);
    detectar();
  }catch(err){
    console.error(err); apagarCamara();
    avisar(/NotAllowed|NotFound|NotReadable/.test(err.name) ? 'No se pudo usar la c�mara. Revisa el permiso del navegador.' : 'No se pudieron cargar los gestos. Hace falta internet.', 6000);
  } finally { cargando = false; }
}
function detectar(){
  if(!gestos) return;
  const v = $('camara');
  if(v.readyState >= 2 && v.currentTime !== tVideo){
    tVideo = v.currentTime;
    procesarMano(detector.detectForVideo(v, performance.now()).landmarks[0]);
  }
  requestAnimationFrame(detectar);
}
function clasificar(p){
  const d = (a,b) => Math.hypot(p[a].x-p[b].x, p[a].y-p[b].y);
  const tam = d(0,9);
  const [indice,medio,anular,menique] = [[8,6],[12,10],[16,14],[20,18]].map(([punta,nudo]) => d(0,punta) > d(0,nudo)*1.12);
  const n = indice+medio+anular+menique;
  if(d(4,8) < tam*.32 && d(0,8) > tam*1.2) return 'pellizco';
  if(n === 0) return 'puno';
  if(n === 4) return 'abierta';
  if(indice && medio && !anular && !menique) return 'dos';
  return '';
}
function procesarMano(p){
  if(!p){ mano = null; xAnterior = null; ultimoGesto = hecho = ''; return; }
  mano = p.map(q => ({x:(1-q.x)*W, y:q.y*H}));
  const g = clasificar(p);
  repeticiones = g === ultimoGesto ? repeticiones+1 : 0; ultimoGesto = g;
  const x = 1 - p[9].x;
  if(g !== 'pellizco' && xAnterior !== null && !abierta){ const dx = x - xAnterior; if(Math.abs(dx) > .004){ angulo += dx*5; velGiro = lim(dx*40,-3,3); } }
  xAnterior = x;
  if(repeticiones < 4 || g === hecho || reloj < 4) return;
  hecho = g;
  if(g === 'abierta') dispersar(true);
  if(g === 'puno') dispersar(false);
  if(g === 'dos') { ponerTema(tema+1); lanzarFuegos(); }
  if(g === 'pellizco'){
    if(abierta){ cerrarFoto(); return; }
    const cx = (mano[4].x+mano[8].x)/2, cy = (mano[4].y+mano[8].y)/2;
    let mejor = null, dist = Infinity;
    for(const c of tarjetas){ if(!c.caja) continue; const d = Math.hypot(c.caja[0]-cx, c.caja[1]-cy); if(d < dist){ dist = d; mejor = c; } }
    if(mejor) abrirFoto(mejor);
  }
}
function dibujarMano(){
  if(!mano) return;
  // la mano se dibuja peque�a y siguiendo la posici�n real
  const cx = mano[9].x, cy = mano[9].y;
  const largo = Math.hypot(mano[0].x-cx, mano[0].y-cy) || 1, k = lim(H*.11/largo, .3, 1.2);
  const q = mano.map(p => ({x:cx+(p.x-cx)*k, y:cy+(p.y-cy)*k}));
  ctx.save(); ctx.strokeStyle = 'rgba(255,224,150,.9)'; ctx.shadowColor = '#ffc860'; ctx.shadowBlur = 12; ctx.lineWidth = 1.6;
  ctx.beginPath(); for(const [a,b] of HUESOS){ ctx.moveTo(q[a].x,q[a].y); ctx.lineTo(q[b].x,q[b].y); } ctx.stroke();
  ctx.fillStyle = '#fff6d8'; for(const p of q){ ctx.beginPath(); ctx.arc(p.x,p.y,3,0,TAU); ctx.fill(); }
  ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.arc((mano[4].x+mano[8].x)/2, (mano[4].y+mano[8].y)/2, ultimoGesto==='pellizco'?9:17, 0, TAU); ctx.stroke();
  ctx.restore();
}
$('bGestos').onclick = () => gestos ? apagarCamara() : encenderCamara();

/* ---------- Inicio ---------- */
async function iniciar(){
  ajustar(); crearParticulas();
  let guardadas = [];
  try{ guardadas = JSON.parse($('fotos').textContent); }catch(e){}
  for(const f of guardadas){ try{ fotos.push({...f, img: await cargarImagen(f.src)}); }catch(e){} }
  repartirTarjetas();
  $('guardar').hidden = fotos.length === 0;
  t0 = antes = performance.now();
  requestAnimationFrame(cuadro);
  setTimeout(()=>$('titulo').classList.add('escrito'), 2000);
  setTimeout(()=>$('barra').classList.add('ver'), 6500);
  setTimeout(()=>$('titulo').classList.add('abajo'), 7000);
}
let tAjuste;
addEventListener('resize', ()=>{ ajustar(); clearTimeout(tAjuste); tAjuste = setTimeout(()=>{ if(abierta) cerrarFoto(); crearParticulas(); repartirTarjetas(); },250); });
iniciar();
