/* FichaSpa v1 — app offline para iPad. Datos locales en IndexedDB. */
"use strict";

/* ---------- utilidades ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const h = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const ahora = () => new Date().toISOString();
const hoy = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const fFecha = (s) => { if (!s) return "—"; const d = new Date(s.length === 10 ? s + "T12:00:00" : s); return isNaN(d) ? s : d.toLocaleDateString("es-MX", {day:"numeric",month:"short",year:"numeric"}); };
const fFechaHora = (s) => s ? new Date(s).toLocaleString("es-MX", {day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"}) : "—";
function edad(nac) {
  if (!nac) return "";
  const n = new Date(nac + "T12:00:00"), t = new Date();
  let e = t.getFullYear() - n.getFullYear();
  if (t.getMonth() < n.getMonth() || (t.getMonth() === n.getMonth() && t.getDate() < n.getDate())) e--;
  return e >= 0 && e < 130 ? e : "";
}
function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("show"); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("show"), 2200); }
const expNum = (n) => "EXP-" + String(n).padStart(4, "0");

/* ---------- IndexedDB ---------- */
const STORES = ["kv", "pacientes", "evaluaciones", "visitas", "consentimientos", "fotos"];
let _db;
function openDB() {
  return new Promise((res, rej) => {
    const r = indexedDB.open("fichaspa_v1_db", 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      d.createObjectStore("kv");
      d.createObjectStore("pacientes", {keyPath: "id"}).createIndex("expediente", "expediente", {unique: true});
      for (const s of ["evaluaciones", "visitas", "consentimientos", "fotos"]) {
        const os = d.createObjectStore(s, {keyPath: "id"});
        os.createIndex("pacienteId", "pacienteId");
        if (s !== "visitas") os.createIndex("visitaId", "visitaId");
      }
    };
    r.onsuccess = () => { _db = r.result; res(_db); };
    r.onerror = () => rej(r.error);
  });
}
function tx(store, mode, fn) {
  return new Promise((res, rej) => {
    const t = _db.transaction(store, mode), s = t.objectStore(store);
    const out = fn(s);
    t.oncomplete = () => res(out && "result" in out ? out.result : out);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  });
}
const db = {
  get: (s, k) => tx(s, "readonly", (o) => o.get(k)),
  put: (s, v, k) => tx(s, "readwrite", (o) => (k !== undefined ? o.put(v, k) : o.put(v))),
  all: (s) => tx(s, "readonly", (o) => o.getAll()),
  by: (s, idx, v) => tx(s, "readonly", (o) => o.index(idx).getAll(v)),
};
async function save(store, rec) {
  rec.actualizado = ahora();
  if (!rec.creado) rec.creado = rec.actualizado;
  await db.put(store, rec);
  return rec;
}

/* ---------- configuración y catálogo ---------- */
let CFG, CAT;
async function cargarBase() {
  CFG = await db.get("kv", "cfg");
  if (!CFG) {
    CFG = {clinica: "Just Qi Studio and Wellness Center", direccion: "Calle Pericos No. 413, Col. Alamos, Celaya, Gto.",
      correo: "JustQiStudio@gmail.com", telefono: "", profesionales: ["Karla"], ultimoRespaldo: null};
    await db.put("kv", CFG, "cfg");
  }
  if (CFG.correo === undefined || CFG.clinica === "Just Qi Studio & Wellness Center") {   // v1 → v1.1
    if (CFG.correo === undefined) CFG.correo = "JustQiStudio@gmail.com";
    if (CFG.clinica === "Just Qi Studio & Wellness Center") CFG.clinica = "Just Qi Studio and Wellness Center";
    await db.put("kv", CFG, "cfg");
  }
  CAT = await db.get("kv", "catalogo");
  if (!CAT) {
    CAT = CATALOGO_BASE.map(([categoria, nombre, completo], i) => ({id: "p" + (i + 1), categoria, nombre, completo, descripcion: "", riesgos: "", activo: true}));
    await db.put("kv", CAT, "catalogo");
  }
  $("#brand").innerHTML = "FichaSpa<small>" + h(CFG.clinica) + "</small>";
}
const guardarCfg = () => db.put("kv", CFG, "cfg");
const guardarCat = () => db.put("kv", CAT, "catalogo");
async function siguienteExpediente() {
  const n = ((await db.get("kv", "contador")) || 0) + 1;
  await db.put("kv", n, "contador");
  return n;
}

/* ---------- motor de formularios ---------- */
function campo(d, v) {
  const id = "f_" + d.k + "_" + Math.random().toString(36).slice(2, 6);
  const req = d.req ? " required" : "";
  switch (d.t) {
    case "textarea":
      return `<label class="f"><span>${h(d.l)}</span><textarea name="${d.k}">${h(v)}</textarea></label>`;
    case "radio":
      return `<fieldset><legend>${h(d.l)}</legend><div class="chips">${d.o.map((o) =>
        `<label><input type="radio" name="${d.k}" value="${h(o)}"${v === o ? " checked" : ""}>${h(o)}</label>`).join("")}</div></fieldset>`;
    case "multi": {
      const sel = (v && v.sel) || [];
      const ops = d.o.concat(sel.filter((x) => !d.o.includes(x)));   // opciones de versiones anteriores siguen visibles
      return `<fieldset><legend>${h(d.l)}</legend><div class="chips">${ops.map((o) =>
        `<label><input type="checkbox" name="${d.k}" value="${h(o)}"${sel.includes(o) ? " checked" : ""}>${h(o)}</label>`).join("")}</div>` +
        (d.esp ? `<label class="f"><span>${h(d.esp)}</span><input type="text" name="${d.k}__esp" value="${h(v && v.esp)}"></label>` : "") + `</fieldset>`;
    }
    case "post": {
      const p = postNorm(v);
      return `<fieldset><legend>${h(d.l)}</legend>${POST_OPC.map((o) => {
        const [a, b] = o.l.split("{n}");
        return `<div class="chips" style="margin:6px 0"><label><input type="checkbox" name="${d.k}" value="${o.k}"${p.sel.includes(o.k) ? " checked" : ""}>${h(a)}${b !== undefined ? `<input type="number" name="${d.k}__t_${o.k}" value="${h(p.t[o.k])}" inputmode="numeric" min="0" style="width:74px;padding:6px 8px" aria-label="tiempo">${h(b)}` : ""}</label></div>`;
      }).join("")}<label class="f"><span>${h(d.esp)}</span><input type="text" name="${d.k}__esp" value="${h(p.esp)}"></label></fieldset>`;
    }
    case "zonas": {
      const z = v || {};
      return `<fieldset><legend>${h(d.l)}</legend><div style="overflow-x:auto"><table class="zonas"><tr><th>Zona</th>${ZONA_PROB.map((p) => `<th>${p}</th>`).join("")}</tr>` +
        ZONAS.map((zn) => `<tr><td>${zn}</td>${ZONA_PROB.map((p) =>
          `<td><input type="checkbox" name="${d.k}__${zn}" value="${p}"${(z[zn] || []).includes(p) ? " checked" : ""} aria-label="${zn} ${p}"></td>`).join("")}</tr>`).join("") +
        `</table></div></fieldset>`;
    }
    case "profesional": {
      const ops = CFG.profesionales.length ? CFG.profesionales : [""];
      const val = v || ops[0];
      const lista = ops.includes(val) ? ops : ops.concat([val]);
      return `<label class="f"><span>${h(d.l)}</span><select name="${d.k}">${lista.map((o) => `<option${o === val ? " selected" : ""}>${h(o)}</option>`).join("")}</select></label>`;
    }
    default:
      return `<label class="f" for="${id}"><span>${h(d.l)}${d.req ? " *" : ""}</span><input id="${id}" type="${d.t}" name="${d.k}" value="${h(v)}"${req}${d.t === "number" ? ' inputmode="numeric" min="0"' : ""}></label>`;
  }
}
const campos = (defs, obj, wrap) => defs.map((d) => campo(d, obj && obj[d.k])).join("");
function leer(form, defs) {
  const fd = new FormData(form), o = {};
  for (const d of defs) {
    if (d.t === "multi") o[d.k] = {sel: fd.getAll(d.k), esp: (fd.get(d.k + "__esp") || "").trim()};
    else if (d.t === "post") { const t = {}; POST_OPC.forEach((p) => { const x = (fd.get(d.k + "__t_" + p.k) || "").toString().trim(); if (x) t[p.k] = x; });
      o[d.k] = {sel: fd.getAll(d.k), t, esp: (fd.get(d.k + "__esp") || "").trim()}; }
    else if (d.t === "zonas") { o[d.k] = {}; for (const z of ZONAS) { const a = fd.getAll(d.k + "__" + z); if (a.length) o[d.k][z] = a; } }
    else o[d.k] = (fd.get(d.k) || "").toString().trim();
  }
  return o;
}
function texto(d, v) {
  if (v == null || v === "") return "";
  if (d.t === "multi") return [...(v.sel || []), v.esp].filter(Boolean).join(", ");
  if (d.t === "post") return postLista(v).join("; ");
  if (d.t === "zonas") return Object.entries(v).map(([z, a]) => z + ": " + a.join(", ")).join(" · ");
  if (d.t === "date") return fFecha(v);
  return String(v);
}
const resumen = (defs, obj) => `<dl class="kv">${defs.map((d) => { const t = texto(d, obj && obj[d.k]); return t ? `<dt>${h(d.l)}</dt><dd>${h(t)}</dd>` : ""; }).join("") || '<dd class="muted">Sin datos</dd>'}</dl>`;

/* Casilla "Ninguna/Ninguno" excluyente y autoguardado */
document.addEventListener("change", (e) => {
  const i = e.target;
  if (i.type !== "checkbox" || !i.name) return;
  const grupo = $$(`input[type=checkbox][name="${CSS.escape(i.name)}"]`, i.form || document);
  if (!i.checked) return;
  if (/^Ningun/.test(i.value)) grupo.forEach((g) => { if (g !== i) g.checked = false; });
  else grupo.forEach((g) => { if (/^Ningun/.test(g.value)) g.checked = false; });
});
let _auto = null;
function autoguardar(form, fn) {
  const run = () => { clearTimeout(_auto && _auto.t); _auto = null; return fn(); };
  const sched = () => { clearTimeout(_auto && _auto.t); _auto = {t: setTimeout(run, 700), run}; };
  form.addEventListener("input", sched);
  form.addEventListener("change", sched);
}
async function vaciarAutoguardado() { if (_auto) { const r = _auto.run; _auto = null; await r(); } }

/* ---------- router ---------- */
const app = () => $("#app");
async function router() {
  await vaciarAutoguardado();
  window.scrollTo(0, 0);
  const [ruta, qs] = (location.hash.slice(2) || "pacientes").split("?");
  const p = ruta.split("/");
  const q = new URLSearchParams(qs || "");
  $$("#nav a").forEach((a) => a.classList.toggle("on", a.dataset.n === (p[0] === "paciente" || p[0] === "visita" ? "pacientes" : p[0])));
  try {
    if (p[0] === "pacientes") return vPacientes();
    if (p[0] === "paciente" && p[1] === "nuevo") return vPacienteForm(null);
    if (p[0] === "paciente" && p[2] === "editar") return vPacienteForm(p[1]);
    if (p[0] === "paciente") return vPaciente(p[1], q.get("t") || "ficha");
    if (p[0] === "visita" && p[1] === "nueva") return vNuevaVisita(p[2]);
    if (p[0] === "visita") return vVisita(p[1], q.get("t") || "proc");
    if (p[0] === "catalogo") return vCatalogo();
    if (p[0] === "respaldo") return vRespaldo();
    if (p[0] === "ajustes") return vAjustes();
    location.hash = "#/pacientes";
  } catch (err) {
    console.error(err);
    app().innerHTML = `<div class="alert w">Error: ${h(err.message)}</div>`;
  }
}
window.addEventListener("hashchange", router);
const ir = (r) => { if (location.hash === r) router(); else location.hash = r; };

/* ---------- Pacientes ---------- */
async function vPacientes() {
  const ps = (await db.all("pacientes")).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  const vs = await db.all("visitas");
  const ult = {};
  vs.forEach((v) => { if (!ult[v.pacienteId] || v.fecha > ult[v.pacienteId]) ult[v.pacienteId] = v.fecha; });
  const dias = CFG.ultimoRespaldo ? (Date.now() - new Date(CFG.ultimoRespaldo)) / 864e5 : Infinity;
  app().innerHTML = `
    <div class="actions" style="margin-top:0"><h1 style="margin:0">Pacientes</h1><span class="spacer"></span>
      <a class="btn p" href="#/paciente/nuevo">+ Nuevo paciente</a></div>
    ${ps.length && dias > 7 ? `<div class="alert w">${CFG.ultimoRespaldo ? "El último respaldo fue hace " + Math.floor(dias) + " días." : "Aún no hay respaldo."} <a href="#/respaldo">Respaldar ahora</a></div>` : ""}
    <div class="card"><input type="search" id="q" placeholder="Buscar por nombre, teléfono o expediente" autocomplete="off">
      <div class="list" id="lst" style="margin-top:8px"></div></div>`;
  const pinta = (f) => {
    const t = f.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    const r = ps.filter((p) => !t || (p.nombre + " " + (p.telefono || "") + " " + expNum(p.expediente)).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").includes(t));
    $("#lst").innerHTML = r.length ? r.map((p) => `<a class="item" href="#/paciente/${p.id}">
        <div class="grow"><b>${h(p.nombre)}</b><span class="small muted">${expNum(p.expediente)}${p.telefono ? " · " + h(p.telefono) : ""}${edad(p.nacimiento) !== "" ? " · " + edad(p.nacimiento) + " años" : ""}</span></div>
        <span class="small muted">${ult[p.id] ? "Última visita " + fFecha(ult[p.id]) : "Sin visitas"}</span></a>`).join("")
      : `<p class="muted">${ps.length ? "Sin resultados." : "Todavía no hay pacientes. Crea el primero."}</p>`;
  };
  pinta("");
  $("#q").addEventListener("input", (e) => pinta(e.target.value));
}

async function vPacienteForm(id) {
  const p = id ? await db.get("pacientes", id) : {};
  app().innerHTML = `<h1>${id ? "Editar datos" : "Nuevo paciente"}</h1>
    <form class="card" id="fp"><h2>Datos generales</h2><div class="row">${campos(PACIENTE_F, p)}</div>
    ${id ? "" : `<h3>Historial clínico</h3><p class="small muted">Puedes llenarlo ahora o después desde la ficha.</p>${campos(HISTORIAL_F, {})}`}
    <div class="actions"><button class="btn p" type="submit">Guardar</button>
    <a class="btn" href="${id ? "#/paciente/" + id : "#/pacientes"}">Cancelar</a></div></form>`;
  $("#fp").addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = leer(e.target, PACIENTE_F);
    if (!d.nombre) return toast("El nombre es obligatorio");
    let rec;
    if (id) rec = Object.assign(p, d);
    else rec = Object.assign({id: uid(), expediente: await siguienteExpediente(), registro: hoy(), autorizacionImagenes: "", historial: leer(e.target, HISTORIAL_F)}, d);
    await save("pacientes", rec);
    toast("Paciente guardado");
    ir("#/paciente/" + rec.id);
  });
}

function alertasHistorial(p) {
  const hi = p.historial || {}, out = [];
  const sel = (k) => ((hi[k] && hi[k].sel) || []).filter((x) => !/^Ningun/.test(x));
  const c = sel("condiciones"), a = sel("alergias"), m = sel("medicacion");
  if (c.length) out.push("Condiciones: " + c.join(", ") + (hi.condiciones.esp ? " (" + hi.condiciones.esp + ")" : ""));
  if (a.length) out.push("Alergias: " + a.join(", ") + (hi.alergias.esp ? " (" + hi.alergias.esp + ")" : ""));
  if (m.length) out.push("Medicación: " + m.join(", ") + (hi.medicacion.esp ? " (" + hi.medicacion.esp + ")" : ""));
  return out;
}

async function vPaciente(id, tab) {
  const p = await db.get("pacientes", id);
  if (!p) { app().innerHTML = '<div class="alert w">Paciente no encontrado.</div>'; return; }
  const [vs, evs, fotos, cons] = await Promise.all([db.by("visitas", "pacienteId", id), db.by("evaluaciones", "pacienteId", id), db.by("fotos", "pacienteId", id), db.by("consentimientos", "pacienteId", id)]);
  vs.sort((a, b) => (b.fecha + b.creado).localeCompare(a.fecha + a.creado));
  const tabs = [["ficha", "Ficha"], ["historial", "Historial clínico"], ["visitas", "Visitas (" + vs.length + ")"], ["avance", "Avance y fotos"], ["evaluaciones", "Evaluaciones (" + evs.length + ")"]];
  const al = alertasHistorial(p);
  app().innerHTML = `
    <div class="actions" style="margin-top:0"><a class="btn sm" href="#/pacientes">‹ Pacientes</a></div>
    <h1 style="margin-bottom:2px">${h(p.nombre)}</h1>
    <p class="muted" style="margin-top:0">${expNum(p.expediente)}${edad(p.nacimiento) !== "" ? " · " + edad(p.nacimiento) + " años" : ""} · Registro ${fFecha(p.registro)}
      · Imágenes: <span class="tag ${p.autorizacionImagenes === "redes" ? "ok" : p.autorizacionImagenes === "no" ? "w" : "i"}">${AUT_TXT[p.autorizacionImagenes] || "Sin autorización registrada"}</span></p>
    ${al.length ? `<div class="alert w"><b>Precaución:</b> ${al.map(h).join(" · ")}</div>` : ""}
    <div class="actions"><a class="btn p" href="#/visita/nueva/${id}">+ Nueva visita</a></div>
    <div class="tabs">${tabs.map(([k, l]) => `<button data-t="${k}" class="${k === tab ? "on" : ""}">${l}</button>`).join("")}</div>
    <div id="pt"></div>`;
  $$(".tabs button").forEach((b) => b.onclick = () => ir(`#/paciente/${id}?t=${b.dataset.t}`));
  const el = $("#pt");
  if (tab === "ficha") {
    el.innerHTML = `<div class="card"><h2>Datos generales</h2>${resumen(PACIENTE_F, Object.assign({}, p, {nacimiento: p.nacimiento}))}
      <div class="actions"><a class="btn" href="#/paciente/${id}/editar">Editar datos</a>
      <button class="btn" id="expP">Exportar expediente (JSON)</button></div></div>`;
    $("#expP").onclick = () => exportar(id);
  } else if (tab === "historial") {
    el.innerHTML = `<form class="card" id="fh"><h2>Historial clínico</h2><p class="small muted">Se guarda automáticamente. Actualízalo en cada visita si hay cambios.</p>
      ${campos(HISTORIAL_F, p.historial || {})}<div class="actions"><button class="btn p" type="submit">Guardar</button><span class="small muted" id="hs"></span></div></form>`;
    const f = $("#fh");
    const g = async () => { p.historial = leer(f, HISTORIAL_F); p.historialActualizado = ahora(); await save("pacientes", p); $("#hs").textContent = "Guardado " + new Date().toLocaleTimeString("es-MX", {hour: "2-digit", minute: "2-digit"}); };
    autoguardar(f, g);
    f.addEventListener("submit", async (e) => { e.preventDefault(); await vaciarAutoguardado(); await g(); toast("Historial guardado"); });
  } else if (tab === "visitas") {
    const cMap = Object.fromEntries(cons.map((c) => [c.visitaId, c]));
    el.innerHTML = `<div class="card">${vs.length ? `<div class="timeline">${vs.map((v) => {
      const c = cMap[v.id], fs = fotos.filter((f) => f.visitaId === v.id && !f.oculta);
      return `<div class="tl"><a href="#/visita/${v.id}" style="color:inherit;text-decoration:none"><b>${h(v.procNombre)}</b></a>
        <div class="small muted">${fFecha(v.fecha)} · ${h(v.profesional || "")}${v.sesionNum ? " · Sesión " + h(v.sesionNum) + (v.sesionesTotal ? " de " + h(v.sesionesTotal) : "") : ""}</div>
        <div style="margin-top:4px"><span class="tag ${c && c.firmado ? "ok" : "w"}">${c && c.firmado ? "Consentimiento firmado" : "Consentimiento pendiente"}</span>
        <span class="tag">${fs.length} foto${fs.length === 1 ? "" : "s"}</span></div>
        ${fs.length ? `<div class="thumbs">${fs.slice(0, 6).map((f) => thumb(f)).join("")}</div>` : ""}</div>`;
    }).join("")}</div>` : '<p class="muted">Sin visitas registradas.</p>'}</div>`;
    ligarThumbs(el, fotos, p);
  } else if (tab === "avance") {
    const vis = fotos.filter((f) => !f.oculta).sort((a, b) => a.fecha.localeCompare(b.fecha));
    const antes = vis.find((f) => f.tipo === "Antes");
    const desp = [...vis].reverse().find((f) => f.tipo !== "Antes");
    const vMap = Object.fromEntries(vs.map((v) => [v.id, v]));
    const grupos = vs.slice().reverse().map((v) => [v, vis.filter((f) => f.visitaId === v.id)]).filter(([, a]) => a.length);
    el.innerHTML = `${antes && desp ? `<div class="card"><h2>Comparativo</h2><div class="compare">
        <div><img src="${antes.data}" alt="Antes"><div class="small muted">Antes · ${fFecha(antes.fecha)} · ${h(vMap[antes.visitaId] ? vMap[antes.visitaId].procNombre : "")}</div></div>
        <div><img src="${desp.data}" alt="${desp.tipo}"><div class="small muted">${desp.tipo} · ${fFecha(desp.fecha)} · ${h(vMap[desp.visitaId] ? vMap[desp.visitaId].procNombre : "")}</div></div></div></div>` : ""}
      <div class="card"><h2>Fotos por visita</h2>${grupos.length ? grupos.map(([v, a]) => `<h3>${fFecha(v.fecha)} · ${h(v.procNombre)}</h3><div class="thumbs">${a.map((f) => thumb(f, true)).join("")}</div>`).join("") : '<p class="muted">Sin fotos todavía.</p>'}</div>`;
    ligarThumbs(el, fotos, p);
  } else if (tab === "evaluaciones") {
    evs.sort((a, b) => b.fecha.localeCompare(a.fecha));
    el.innerHTML = evs.length ? evs.map((e) => `<div class="card"><h2>Evaluación cutánea · ${fFecha(e.fecha)}</h2>${resumen(EVAL_F, e)}
      ${e.visitaId ? `<div class="actions"><a class="btn sm" href="#/visita/${e.visitaId}?t=eval">Abrir visita</a></div>` : ""}</div>`).join("")
      : '<div class="card muted">Sin evaluaciones. Se realizan dentro de una visita.</div>';
  }
}

/* ---------- Visitas ---------- */
async function vNuevaVisita(pid) {
  const p = await db.get("pacientes", pid);
  const act = CAT.filter((c) => c.activo);
  app().innerHTML = `<div class="actions" style="margin-top:0"><a class="btn sm" href="#/paciente/${pid}?t=visitas">‹ ${h(p.nombre)}</a></div>
    <h1>Nueva visita · elegir procedimiento</h1>
    ${CATEGORIAS.map((cat) => `<div class="card"><h2>${cat}</h2><div class="chips">${act.filter((c) => c.categoria === cat).map((c) =>
      `<button class="btn" data-id="${c.id}">${h(c.nombre)}${c.completo ? ' <span class="tag w">riesgos</span>' : ""}</button>`).join("")}</div></div>`).join("")}
    <div class="card"><h2>Otro</h2><div class="actions" style="margin-top:0"><input type="text" id="otro" placeholder="Nombre del procedimiento" style="flex:1;min-width:220px">
      <div class="chips"><label><input type="checkbox" id="otroC" checked>Consentimiento con riesgos</label></div>
      <button class="btn p" id="otroB">Crear</button></div></div>`;
  const crear = async (proc) => {
    const v = {id: uid(), pacienteId: pid, procId: proc.id || "", procNombre: proc.nombre, procCategoria: proc.categoria || "Otro",
      consentCompleto: !!proc.completo, fecha: hoy(), profesional: CFG.profesionales[0] || "", seguimiento: {}};
    const prev = (await db.by("visitas", "pacienteId", pid)).filter((x) => x.procNombre === v.procNombre).sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
    if (prev) { v.sesionNum = String((parseInt(prev.sesionNum) || 1) + 1); v.sesionesTotal = prev.sesionesTotal || ""; v.productos = prev.productos || ""; v.tecnica = prev.tecnica || ""; v.zona = prev.zona || ""; v.objetivos = prev.objetivos; }
    else v.sesionNum = "1";
    await save("visitas", v);
    ir(`#/visita/${v.id}?t=proc`);
  };
  $$("[data-id]").forEach((b) => b.onclick = () => crear(CAT.find((c) => c.id === b.dataset.id)));
  $("#otroB").onclick = () => { const n = $("#otro").value.trim(); if (!n) return toast("Escribe el nombre"); crear({nombre: n, completo: $("#otroC").checked, categoria: "Otro"}); };
}

async function vVisita(id, tab) {
  const v = await db.get("visitas", id);
  if (!v) { app().innerHTML = '<div class="alert w">Visita no encontrada.</div>'; return; }
  const p = await db.get("pacientes", v.pacienteId);
  const c = (await db.by("consentimientos", "visitaId", id))[0];
  const nf = (await db.by("fotos", "visitaId", id)).filter((f) => !f.oculta).length;
  const tabs = [["proc", "Procedimiento"], ["eval", "Evaluación"], ["consent", "Consentimiento" + (c && c.firmado ? " ✓" : "")], ["fotos", "Fotos (" + nf + ")"], ["seg", "Seguimiento"]];
  const al = alertasHistorial(p);
  app().innerHTML = `
    <div class="actions" style="margin-top:0"><a class="btn sm" href="#/paciente/${p.id}?t=visitas">‹ ${h(p.nombre)}</a><span class="spacer"></span>
      <button class="btn sm" id="pdf">PDF / Imprimir</button></div>
    <h1 style="margin-bottom:2px">${h(v.procNombre)}</h1>
    <p class="muted" style="margin-top:0">${h(p.nombre)} · ${expNum(p.expediente)} · ${fFecha(v.fecha)} · ${h(v.procCategoria)}</p>
    ${al.length ? `<div class="alert w"><b>Revisar historial:</b> ${al.map(h).join(" · ")}</div>` : ""}
    <div class="tabs">${tabs.map(([k, l], i) => `<button data-t="${k}" class="${k === tab ? "on" : ""}"><span class="n">${i + 1}</span>${l}</button>`).join("")}</div>
    <div id="vt"></div>`;
  $$(".tabs button").forEach((b) => b.onclick = () => ir(`#/visita/${id}?t=${b.dataset.t}`));
  $("#pdf").onclick = async () => { await vaciarAutoguardado(); imprimirVisita(id); };
  const el = $("#vt");
  const sig = (t) => `<div class="actions"><span class="spacer"></span><button class="btn p" type="button" data-next="${t}">Siguiente ›</button></div>`;
  const ligarSig = () => $$("[data-next]", el).forEach((b) => b.onclick = async () => { await vaciarAutoguardado(); ir(`#/visita/${id}?t=${b.dataset.next}`); });

  if (tab === "proc") {
    el.innerHTML = `<form class="card" id="fv"><h2>Datos del procedimiento</h2><p class="small muted">Se guarda automáticamente.</p>
      <div class="row">${campos(VISITA_F.slice(0, 3), v)}</div>${campos(VISITA_F.slice(3, 8), v)}<div class="row">${campos(VISITA_F.slice(8, 11), v)}</div>${campos(VISITA_F.slice(11), v)}
      </form>${sig("eval")}`;
    const f = $("#fv");
    autoguardar(f, async () => { Object.assign(v, leer(f, VISITA_F)); if (!v.fecha) v.fecha = hoy(); await save("visitas", v); });
    ligarSig();
  } else if (tab === "eval") {
    const evs = (await db.by("evaluaciones", "pacienteId", p.id)).sort((a, b) => b.fecha.localeCompare(a.fecha));
    let e = v.evaluacionId && evs.find((x) => x.id === v.evaluacionId);
    if (e) {
      el.innerHTML = `<form class="card" id="fe"><h2>Evaluación cutánea · ${fFecha(e.fecha)}</h2><p class="small muted">Se guarda automáticamente.</p>${campos(EVAL_F, e)}</form>${sig("consent")}`;
      const f = $("#fe");
      autoguardar(f, async () => { Object.assign(e, leer(f, EVAL_F)); await save("evaluaciones", e); });
    } else {
      const ant = evs[0];
      el.innerHTML = `<div class="card">${ant ? `<h2>Última evaluación · ${fFecha(ant.fecha)}</h2>${resumen(EVAL_F, ant)}
          <div class="actions"><button class="btn p" id="rep">Repetir evaluación en esta visita</button></div>`
        : `<h2>Evaluación cutánea</h2><p class="muted">El paciente aún no tiene evaluación. Se recomienda en la primera visita.</p>
          <div class="actions"><button class="btn p" id="rep">Realizar evaluación inicial</button></div>`}</div>${sig("consent")}`;
      $("#rep").onclick = async () => {
        const n = Object.assign({}, ant ? JSON.parse(JSON.stringify(ant)) : {}, {id: uid(), pacienteId: p.id, visitaId: id, fecha: v.fecha || hoy(), creado: null});
        await save("evaluaciones", n);
        v.evaluacionId = n.id; await save("visitas", v);
        router();
      };
    }
    ligarSig();
  } else if (tab === "consent") {
    await vConsent(el, v, p, c);
  } else if (tab === "fotos") {
    await vFotos(el, v, p, c);
  } else if (tab === "seg") {
    el.innerHTML = `<form class="card" id="fs"><h2>Seguimiento por sesiones</h2><p class="small muted">Se guarda automáticamente.</p>${campos(SEGUIMIENTO_F, v.seguimiento || {})}</form>
      <div class="actions"><a class="btn" href="#/paciente/${p.id}?t=visitas">Terminar</a><button class="btn" id="pdf2">PDF / Imprimir</button></div>`;
    const f = $("#fs");
    if (!(v.seguimiento && v.seguimiento.post)) $$('input[type=checkbox][name="post"]', f).slice(0, 4).forEach((i) => i.checked = true);
    autoguardar(f, async () => { v.seguimiento = leer(f, SEGUIMIENTO_F); await save("visitas", v); });
    $("#pdf2").onclick = async () => { await vaciarAutoguardado(); imprimirVisita(id); };
  }
}

/* ---------- Consentimiento ---------- */
const procCat = (v) => CAT.find((c) => c.id === v.procId) || {};
function textoConsent(v) {
  const pc = procCat(v);
  return {
    riesgos: pc.riesgos || (v.consentCompleto ? RIESGOS_COMPLETO : ""),
    descripcion: pc.descripcion || "",
  };
}
/* Indicaciones post: {sel:[claves], t:{clave:n}, esp}. Convierte registros v1 (textos con "48 h" fijos). */
function postNorm(v) {
  const o = {sel: [], t: {}, esp: ""};
  if (!v) return o;
  o.t = Object.assign({}, v.t || {});
  const extra = [];
  for (const x of v.sel || []) {
    if (POST_OPC.some((p) => p.k === x)) o.sel.push(x);
    else if (LEGADO.post[x]) { const [k, n] = LEGADO.post[x]; o.sel.push(k); if (n && !o.t[k]) o.t[k] = n; }
    else extra.push(x);
  }
  o.esp = [...extra, v.esp].filter(Boolean).join(", ");
  return o;
}
function postLista(v) {
  const p = postNorm(v);
  return POST_OPC.filter((o) => p.sel.includes(o.k)).map((o) => o.l.replace("{n}", p.t[o.k] || "___")).concat(p.esp ? [p.esp] : []);
}
function cuidadosTexto(v) {
  const s = v.seguimiento || {};
  const arr = s.post ? postLista(s.post) : POST_OPC.slice(0, 4).map((o) => o.l.replace("{n}", "___"));
  return arr.join(". ") + ". Realizar seguimiento en consulta en " + (s.seguimientoDias || "___") + " días.";
}
const logoSrc = () => { const im = document.querySelector(".logo-band img"); return im ? im.src : ""; };
const encabezado = () => { const ls = logoSrc(); return `<div class="enc">${ls ? `<div class="enc-logo"><img src="${ls}" alt="Just Qi Studio"></div>` : ""}<b>${h(CFG.clinica.toUpperCase())}</b><br>${h(CFG.direccion)}${CFG.telefono ? " · Tel. " + h(CFG.telefono) : ""}${CFG.correo ? " · " + h(CFG.correo) : ""}</div>`; };

async function vConsent(el, v, p, c) {
  if (c && c.firmado) {
    el.innerHTML = `<div class="card"><div class="alert ok">Consentimiento firmado el ${fFechaHora(c.fechaFirma)} — ya no se puede modificar.</div>${encabezado()}<h2>${h(TITULO_CONSENT)}</h2>${htmlConsent(c, p)}</div>
      <div class="actions"><span class="spacer"></span><a class="btn p" href="#/visita/${v.id}?t=fotos">Siguiente ›</a></div>`;
    return;
  }
  const t = textoConsent(v);
  if (!c) {
    c = {id: uid(), visitaId: v.id, pacienteId: p.id, contra: [], autorizacion: "", declaracion: false, firmado: false};
  }
  // Borradores sin firmar de la v1 con textos genéricos → textos reales
  if (c.riesgos === LEGADO.riesgosCompleto || c.riesgos === LEGADO.riesgosBasico) c.riesgos = "";
  if (!v.consentCompleto && !c.efectos) { c.efectos = {sel: [], esp: ""}; c.excepcionales = {sel: [], esp: ""}; }
  // Datos del tratamiento siempre reflejan la visita mientras no esté firmado
  Object.assign(c, {
    tratamiento: v.procNombre, completo: !!v.consentCompleto,
    descripcion: c.descripcion || v.tratamiento || t.descripcion,
    objetivos: texto({t: "multi"}, v.objetivos), sesiones: v.sesionesTotal || "", productos: v.productos || "", tecnica: v.tecnica || "",
    riesgos: c.riesgos || t.riesgos, cuidados: cuidadosTexto(v), profesional: v.profesional,
    declaracionTexto: DECLARACION
  });
  await save("consentimientos", c);
  const hint = alertasHistorial(p);
  el.innerHTML = `<form class="card" id="fc">
    ${encabezado()}
    <h2>${h(TITULO_CONSENT)}</h2>
    <dl class="kv"><dt>Paciente</dt><dd>${h(p.nombre)} (${expNum(p.expediente)})</dd><dt>Tratamiento</dt><dd>${h(c.tratamiento)}</dd>
      <dt>Objetivos</dt><dd>${h(c.objetivos) || "—"}</dd><dt>Sesiones estimadas</dt><dd>${h(c.sesiones) || "—"}</dd>
      <dt>Sustancias y productos</dt><dd>${h(c.productos) || "—"}</dd><dt>Técnica</dt><dd>${h(c.tecnica) || "—"}</dd>
      <dt>Profesional</dt><dd>${h(c.profesional)}</dd></dl>
    <p class="small muted">Objetivos, productos y técnica se toman de la pestaña Procedimiento.</p>
    <label class="f"><span>Descripción del tratamiento</span><textarea name="descripcion">${h(c.descripcion)}</textarea></label>
    ${c.completo ? `<fieldset><legend>Contraindicaciones — marque si presenta alguna</legend>
      ${hint.length ? `<div class="alert i small">Según historial: ${hint.map(h).join(" · ")}</div>` : ""}
      <div class="chips">${CONTRA_CONSENT.map((o) => `<label><input type="checkbox" name="contra" value="${h(o)}"${c.contra.includes(o) ? " checked" : ""}>${h(o)}</label>`).join("")}</div>
      <div id="contraW"></div></fieldset>` : ""}
    ${c.completo ? `<label class="f"><span>Riesgos, efectos adversos y posibles complicaciones</span><textarea name="riesgos" style="min-height:260px">${h(c.riesgos)}</textarea></label>`
      : `${campo({k: "efectos", l: "Posibles efectos secundarios temporales", t: "multi", o: EFECTOS_TEMP, esp: "Otro (especificar)"}, c.efectos)}
         ${campo({k: "excepcionales", l: "Riesgos excepcionales (menos frecuentes)", t: "multi", o: RIESGOS_EXC, esp: "Otro (especificar)"}, c.excepcionales)}
         ${c.riesgos ? `<label class="f"><span>Riesgos propios del procedimiento</span><textarea name="riesgos">${h(c.riesgos)}</textarea></label>` : ""}`}
    <label class="f"><span>Cuidados post-tratamiento</span><textarea name="cuidados" readonly>${h(c.cuidados)}</textarea></label>
    <p class="small muted">Los cuidados se editan en la pestaña Seguimiento.</p>
    <h3>Declaración del paciente</h3>
    <p style="font-size:15px">${h(DECLARACION)}</p>
    <div class="chips"><label><input type="checkbox" name="declaracion" value="1"${c.declaracion ? " checked" : ""}>He leído y acepto la declaración</label></div>
    <h3>Autorización de uso de imágenes</h3>
    <div class="chips" style="flex-direction:column;align-items:flex-start">${AUTORIZACION.map((a) => `<label><input type="radio" name="autorizacion" value="${a.v}"${c.autorizacion === a.v ? " checked" : ""}>${h(a.l)}</label>`).join("")}</div>
    <h3>Firmas</h3>
    <div class="row"><div><span class="small muted"><b>Firma del paciente</b> — ${h(p.nombre)}</span><div class="sigwrap"><canvas class="sig" id="sigP"></canvas></div><button type="button" class="btn sm" data-clr="sigP">Borrar firma</button></div>
      <div><span class="small muted"><b>Firma del profesional</b> — ${h(c.profesional)}</span><div class="sigwrap"><canvas class="sig" id="sigR"></canvas></div><button type="button" class="btn sm" data-clr="sigR">Borrar firma</button></div></div>
    <div class="actions"><button class="btn ok" type="submit">Firmar y cerrar consentimiento</button><span class="small muted">Fecha: ${fFecha(hoy())}</span></div>
  </form>`;
  const f = $("#fc");
  const pads = {sigP: firma($("#sigP"), c.firmaPaciente), sigR: firma($("#sigR"), c.firmaProfesional)};
  $$("[data-clr]", f).forEach((b) => b.onclick = () => pads[b.dataset.clr].clear());
  const leerC = () => {
    const fd = new FormData(f);
    c.descripcion = (fd.get("descripcion") || "").trim();
    c.contra = fd.getAll("contra");
    if (f.elements.riesgos) c.riesgos = (fd.get("riesgos") || "").trim();
    if (!c.completo) {
      c.efectos = {sel: fd.getAll("efectos"), esp: (fd.get("efectos__esp") || "").trim()};
      c.excepcionales = {sel: fd.getAll("excepcionales"), esp: (fd.get("excepcionales__esp") || "").trim()};
    }
    c.declaracion = fd.get("declaracion") === "1";
    c.autorizacion = fd.get("autorizacion") || "";
    c.firmaPaciente = pads.sigP.data(); c.firmaProfesional = pads.sigR.data();
    const w = $("#contraW");
    if (w) w.innerHTML = c.contra.length ? `<div class="alert w small">Contraindicación marcada: valorar antes de realizar el procedimiento.</div>` : "";
  };
  leerC();
  autoguardar(f, async () => { leerC(); await save("consentimientos", c); });
  f.addEventListener("pointerup", () => f.dispatchEvent(new Event("change")));
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    await vaciarAutoguardado(); leerC();
    const falta = [];
    if (!c.declaracion) falta.push("aceptar la declaración");
    if (!c.autorizacion) falta.push("elegir la autorización de imágenes");
    if (!c.firmaPaciente) falta.push("firma del paciente");
    if (!c.firmaProfesional) falta.push("firma del profesional");
    if (falta.length) return toast("Falta: " + falta.join(", "));
    if (c.contra.length && !confirm("Hay contraindicaciones marcadas (" + c.contra.join(", ") + "). ¿Continuar con la firma?")) return;
    if (!confirm("Al firmar, el consentimiento queda cerrado y no se puede modificar. ¿Firmar ahora?")) return;
    c.firmado = true; c.fechaFirma = ahora();
    c.declaracionTexto = DECLARACION;
    c.autorizacionTexto = (AUTORIZACION.find((a) => a.v === c.autorizacion) || {}).l || "";
    await save("consentimientos", c);
    p.autorizacionImagenes = c.autorizacion; p.autorizacionFecha = c.fechaFirma;
    await save("pacientes", p);
    toast("Consentimiento firmado");
    ir(`#/visita/${v.id}?t=fotos`);
  });
}
function htmlConsent(c, p) {
  // Un consentimiento firmado muestra el texto con el que se firmó (los de v1 no lo guardaban → textos v1)
  const decl = c.declaracionTexto || (c.firmado ? LEGADO.declaracion : DECLARACION);
  const aut = c.autorizacionTexto || (c.firmado ? LEGADO.autorizacion[c.autorizacion] : (AUTORIZACION.find((a) => a.v === c.autorizacion) || {}).l) || "—";
  const lista = (x) => x && (x.sel.length || x.esp) ? h([...x.sel.filter((s) => s !== "Otro"), x.esp].filter(Boolean).join(", ")) : "Ninguno marcado";
  return `<dl class="kv"><dt>Paciente</dt><dd>${h(p.nombre)} (${expNum(p.expediente)})</dd><dt>Tratamiento</dt><dd>${h(c.tratamiento)}</dd>
    <dt>Descripción</dt><dd>${h(c.descripcion) || "—"}</dd><dt>Objetivos</dt><dd>${h(c.objetivos) || "—"}</dd>
    <dt>Sesiones estimadas</dt><dd>${h(c.sesiones) || "—"}</dd><dt>Sustancias y productos</dt><dd>${h(c.productos) || "—"}</dd>
    <dt>Técnica</dt><dd>${h(c.tecnica) || "—"}</dd>
    ${c.completo ? `<dt>Contraindicaciones declaradas</dt><dd>${c.contra.length ? h(c.contra.join(", ")) : "Ninguna"}</dd>` : ""}
    ${c.efectos ? `<dt>Posibles efectos secundarios temporales</dt><dd>${lista(c.efectos)}</dd><dt>Riesgos excepcionales</dt><dd>${lista(c.excepcionales)}</dd>` : ""}
    ${c.riesgos ? `<dt>${c.completo ? "Riesgos, efectos adversos y posibles complicaciones" : c.efectos ? "Riesgos propios" : "Efectos secundarios y riesgos"}</dt><dd style="white-space:pre-line">${h(c.riesgos)}</dd>` : ""}
    <dt>Cuidados post-tratamiento</dt><dd>${h(c.cuidados)}</dd>
    <dt>Declaración del paciente</dt><dd>${h(decl)} ${c.declaracion ? "<b>Aceptada.</b>" : ""}</dd>
    <dt>Uso de imágenes</dt><dd>${h(aut)}</dd>
    <dt>Fecha de firma</dt><dd>${fFechaHora(c.fechaFirma)}</dd></dl>
    <div class="row" style="margin-top:12px"><div>${c.firmaPaciente ? `<img class="sigimg" src="${c.firmaPaciente}" alt="Firma paciente">` : ""}<div class="small">Firma del paciente — ${h(p.nombre)}</div></div>
    <div>${c.firmaProfesional ? `<img class="sigimg" src="${c.firmaProfesional}" alt="Firma profesional">` : ""}<div class="small">Firma del profesional — ${h(c.profesional)}</div></div></div>`;
}

/* Pad de firma (canvas) */
function firma(cv, inicial) {
  const ctx = cv.getContext("2d");
  let vacio = true, dib = false, last = null;
  const ajustar = () => {
    const r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    const prev = vacio ? null : cv.toDataURL();
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineWidth = 2.4; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#1b1410";
    const src = prev || inicial;
    if (src) { const im = new Image(); im.onload = () => ctx.drawImage(im, 0, 0, r.width, r.height); im.src = src; vacio = false; }
  };
  ajustar();
  const pt = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener("pointerdown", (e) => { e.preventDefault(); cv.setPointerCapture(e.pointerId); dib = true; last = pt(e); ctx.beginPath(); ctx.arc(last[0], last[1], 1.1, 0, 7); ctx.fillStyle = "#1b1410"; ctx.fill(); vacio = false; });
  cv.addEventListener("pointermove", (e) => {
    if (!dib) return; e.preventDefault();
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of evs) { const p = pt(ev); ctx.beginPath(); ctx.moveTo(last[0], last[1]); ctx.lineTo(p[0], p[1]); ctx.stroke(); last = p; }
  });
  const fin = () => { dib = false; };
  cv.addEventListener("pointerup", fin); cv.addEventListener("pointercancel", fin);
  return {
    clear() { ctx.clearRect(0, 0, cv.width, cv.height); vacio = true; inicial = null; cv.dispatchEvent(new Event("change", {bubbles: true})); },
    data() { return vacio ? "" : cv.toDataURL("image/png"); },
  };
}

/* ---------- Fotos ---------- */
function autorizacionVisita(c, p) { return (c && c.firmado && c.autorizacion) || p.autorizacionImagenes || ""; }
const thumb = (f, lg) => `<button class="thumb${lg ? " lg" : ""}" data-foto="${f.id}"><img src="${f.data}" alt="${h(f.tipo)}" loading="lazy"><span>${h(f.tipo)} · ${fFecha(f.fecha)}</span></button>`;
function ligarThumbs(root, fotos, p) {
  $$("[data-foto]", root).forEach((b) => b.onclick = async () => {
    const f = fotos.find((x) => x.id === b.dataset.foto);
    const c = (await db.by("consentimientos", "visitaId", f.visitaId))[0];
    verFoto(f, autorizacionVisita(c, p));
  });
}
async function vFotos(el, v, p, c) {
  const aut = autorizacionVisita(c, p);
  const fotos = (await db.by("fotos", "visitaId", v.id)).filter((f) => !f.oculta).sort((a, b) => a.creado.localeCompare(b.creado));
  const puede = aut === "clinica" || aut === "redes";
  el.innerHTML = `<div class="card"><h2>Fotos de la visita</h2>
    ${!aut ? `<div class="alert w">No hay autorización de imágenes registrada. Firma primero el consentimiento (incluye la autorización). <a href="#/visita/${v.id}?t=consent">Ir al consentimiento</a></div>`
      : aut === "no" ? `<div class="alert w">El paciente <b>no autoriza</b> el uso de imágenes. No se pueden tomar fotos.</div>`
      : aut === "clinica" ? `<div class="alert i">Autorización: <b>solo documentación clínica</b>. Las fotos quedan en el expediente y no se pueden compartir para redes.</div>`
      : `<div class="alert ok">Autorización: <b>clínica y redes</b>. Puedes compartir fotos desde el visor.</div>`}
    ${puede ? `<fieldset><legend>Tipo de foto</legend><div class="chips">${["Antes", "Después", "Seguimiento"].map((t, i) => `<label><input type="radio" name="tipoF" value="${t}"${i === (fotos.some((f) => f.tipo === "Antes") ? 1 : 0) ? " checked" : ""}>${t}</label>`).join("")}</div></fieldset>
      <div class="actions"><label class="btn p">📷 Cámara<input type="file" accept="image/*" capture="environment" class="hidden" id="camF"></label>
      <label class="btn">Desde fotos<input type="file" accept="image/*" multiple class="hidden" id="galF"></label><span class="small muted" id="fmsg"></span></div>` : ""}
    ${["Antes", "Después", "Seguimiento"].map((t) => { const a = fotos.filter((f) => f.tipo === t); return a.length ? `<h3>${t}</h3><div class="thumbs">${a.map((f) => thumb(f, true)).join("")}</div>` : ""; }).join("")}
    ${!fotos.length ? '<p class="muted">Sin fotos en esta visita.</p>' : ""}</div>
    <div class="actions"><span class="spacer"></span><a class="btn p" href="#/visita/${v.id}?t=seg">Siguiente ›</a></div>`;
  ligarThumbs(el, fotos, p);
  const sube = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const tipo = ($('input[name="tipoF"]:checked', el) || {}).value || "Antes";
    $("#fmsg").textContent = "Procesando…";
    for (const file of files) {
      try {
        const data = await comprimir(file);
        await save("fotos", {id: uid(), visitaId: v.id, pacienteId: p.id, tipo, fecha: hoy(), data, nota: "", oculta: false});
      } catch (err) { toast("No se pudo leer una imagen"); }
    }
    toast(files.length > 1 ? files.length + " fotos guardadas" : "Foto guardada");
    router();
  };
  if (puede) { $("#camF").onchange = sube; $("#galF").onchange = sube; }
}
function comprimir(file, max = 1600, q = 0.82) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
      const cv = document.createElement("canvas");
      cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k);
      cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      res(cv.toDataURL("image/jpeg", q));
    };
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error("imagen")); };
    im.src = url;
  });
}
function dataURLaFile(d, nombre) {
  const [m, b] = d.split(","), mime = m.match(/:(.*?);/)[1], bin = atob(b), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new File([u], nombre, {type: mime});
}
function verFoto(f, aut) {
  const w = $("#viewer");
  w.innerHTML = `<div class="bar"><b>${h(f.tipo)} · ${fFecha(f.fecha)}</b><span class="spacer"></span>
    ${aut === "redes" ? '<button class="btn sm" id="vShare">Compartir para redes</button>' : `<span class="small">${aut === "clinica" ? "Solo uso clínico" : ""}</span>`}
    <button class="btn sm w" id="vHide">Quitar de la visita</button><button class="btn sm" id="vClose">Cerrar ✕</button></div><img src="${f.data}" alt="">`;
  w.classList.remove("hidden");
  $("#vClose").onclick = () => w.classList.add("hidden");
  $("#vHide").onclick = async () => {
    if (!confirm("La foto se oculta de la visita pero se conserva en el expediente y en los respaldos. ¿Continuar?")) return;
    f.oculta = true; await save("fotos", f); w.classList.add("hidden"); toast("Foto ocultada"); router();
  };
  const s = $("#vShare");
  if (s) s.onclick = async () => {
    const file = dataURLaFile(f.data, `foto-${f.tipo}-${f.fecha}.jpg`);
    if (navigator.canShare && navigator.canShare({files: [file]})) { try { await navigator.share({files: [file]}); } catch (e) {} }
    else descargar(file);
  };
}

/* ---------- PDF / impresión por visita ---------- */
async function imprimirVisita(id) {
  const v = await db.get("visitas", id), p = await db.get("pacientes", v.pacienteId);
  const c = (await db.by("consentimientos", "visitaId", id))[0];
  const e = v.evaluacionId ? await db.get("evaluaciones", v.evaluacionId) : null;
  const aut = autorizacionVisita(c, p);
  const fotos = (aut === "clinica" || aut === "redes") ? (await db.by("fotos", "visitaId", id)).filter((f) => !f.oculta) : [];
  const pacData = Object.assign({}, p);
  $("#print").innerHTML = `
    ${encabezado()}
    <h2>Ficha clínica · ${h(v.procNombre)} · ${fFecha(v.fecha)}</h2>
    <dl class="kv"><dt>Expediente</dt><dd>${expNum(p.expediente)}</dd><dt>Edad</dt><dd>${edad(p.nacimiento)}</dd></dl>
    ${resumen(PACIENTE_F, pacData)}
    <h2>Historial clínico</h2>${resumen(HISTORIAL_F, p.historial || {})}
    ${e ? `<h2>Evaluación cutánea · ${fFecha(e.fecha)}</h2>${resumen(EVAL_F, e)}` : ""}
    <h2>Procedimiento</h2>${resumen(VISITA_F, v)}
    <h2>Seguimiento</h2>${resumen(SEGUIMIENTO_F, v.seguimiento || {})}
    ${c ? `<div class="pb"></div>${encabezado()}<h1>${h(TITULO_CONSENT)}</h1>${c.firmado ? "" : "<p><b>BORRADOR — sin firmar</b></p>"}${htmlConsent(c, p)}` : ""}
    ${fotos.length ? `<div class="pb"></div><h2>Fotos (uso clínico)</h2>${fotos.map((f) => `<div class="ph"><img src="${f.data}"><div>${h(f.tipo)} · ${fFecha(f.fecha)}</div></div>`).join("")}` : ""}`;
  setTimeout(() => window.print(), 300);
}

/* ---------- Catálogo ---------- */
function vCatalogo() {
  app().innerHTML = `<h1>Catálogo de procedimientos</h1>
    <p class="muted">${CAT.filter((c) => c.activo).length} activos. "Riesgos" = consentimiento completo con contraindicaciones (inyectables e invasivos). Los procedimientos no se borran; se desactivan.</p>
    ${CATEGORIAS.map((cat) => `<div class="card"><h2>${cat}</h2><div class="list">${CAT.filter((c) => c.categoria === cat).map((c) => `
      <div class="item"><div class="grow"><b style="${c.activo ? "" : "opacity:.5"}">${h(c.nombre)}</b>
        <span class="small muted">${c.completo ? "Consentimiento con riesgos" : "Consentimiento básico"}${c.activo ? "" : " · Inactivo"}</span></div>
        <button class="btn sm" data-ed="${c.id}">Editar</button></div>`).join("")}</div></div>`).join("")}
    <div class="actions"><button class="btn p" id="addP">+ Agregar procedimiento</button></div><div id="edP"></div>`;
  const editar = (c) => {
    const nuevo = !c;
    c = c || {id: "p" + uid(), categoria: "Faciales", nombre: "", completo: false, descripcion: "", riesgos: "", activo: true};
    $("#edP").innerHTML = `<form class="card" id="fcat"><h2>${nuevo ? "Nuevo procedimiento" : "Editar procedimiento"}</h2>
      <div class="row"><label class="f"><span>Nombre</span><input type="text" name="nombre" value="${h(c.nombre)}" required></label>
      <label class="f"><span>Categoría</span><select name="categoria">${CATEGORIAS.map((k) => `<option${k === c.categoria ? " selected" : ""}>${k}</option>`).join("")}</select></label></div>
      <div class="chips" style="margin-top:12px"><label><input type="checkbox" name="completo"${c.completo ? " checked" : ""}>Consentimiento completo con riesgos propios</label>
      <label><input type="checkbox" name="activo"${c.activo ? " checked" : ""}>Activo</label></div>
      <label class="f"><span>Descripción para el consentimiento (opcional)</span><textarea name="descripcion">${h(c.descripcion)}</textarea></label>
      <label class="f"><span>Riesgos propios (vacío = texto general)</span><textarea name="riesgos" placeholder="${h(c.completo ? "Vacío = riesgos del formato (inyectables)" : "Vacío = solo las casillas de efectos y riesgos del formato")}">${h(c.riesgos)}</textarea></label>
      <div class="actions"><button class="btn p">Guardar</button><button type="button" class="btn" id="cx">Cancelar</button></div></form>`;
    $("#edP").scrollIntoView({behavior: "smooth"});
    $("#cx").onclick = () => $("#edP").innerHTML = "";
    $("#fcat").onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      Object.assign(c, {nombre: fd.get("nombre").trim(), categoria: fd.get("categoria"), completo: !!fd.get("completo"), activo: !!fd.get("activo"), descripcion: fd.get("descripcion").trim(), riesgos: fd.get("riesgos").trim()});
      if (!c.nombre) return;
      if (nuevo) CAT.push(c);
      await guardarCat(); toast("Catálogo guardado"); vCatalogo();
    };
  };
  $$("[data-ed]").forEach((b) => b.onclick = () => editar(CAT.find((c) => c.id === b.dataset.ed)));
  $("#addP").onclick = () => editar(null);
}

/* ---------- Respaldo ---------- */
function descargar(file) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file); a.download = file.name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function armarRespaldo(pid) {
  const out = {app: "FichaSpa", formato: 1, exportado: ahora(), alcance: pid ? "paciente" : "completo", cfg: CFG, catalogo: CAT};
  if (!pid) out.contador = await db.get("kv", "contador");
  out.pacientes = pid ? [await db.get("pacientes", pid)] : await db.all("pacientes");
  for (const s of ["evaluaciones", "visitas", "consentimientos", "fotos"]) out[s] = pid ? await db.by(s, "pacienteId", pid) : await db.all(s);
  return out;
}
async function exportar(pid) {
  await vaciarAutoguardado();
  const d = await armarRespaldo(pid);
  const st = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
  const nombre = pid ? `fichaspa-${expNum(d.pacientes[0].expediente)}-${st}.json` : `fichaspa-respaldo-${st}.json`;
  const file = new File([JSON.stringify(d)], nombre, {type: "application/json"});
  let ok = false;
  if (navigator.canShare && navigator.canShare({files: [file]})) {
    try { await navigator.share({files: [file], title: nombre}); ok = true; } catch (e) { if (e.name === "AbortError") return; }
  }
  if (!ok) { descargar(file); ok = true; }
  if (!pid) { CFG.ultimoRespaldo = ahora(); await guardarCfg(); }
  toast("Respaldo generado: " + (file.size / 1048576).toFixed(1) + " MB");
  if (location.hash.startsWith("#/respaldo")) vRespaldo();
}
async function importar(file) {
  let d;
  try { d = JSON.parse(await file.text()); } catch (e) { return toast("Archivo no válido"); }
  if (d.app !== "FichaSpa" || d.formato !== 1) return toast("No es un respaldo de FichaSpa v1");
  const n = (d.pacientes || []).length;
  if (!confirm(`Importar ${n} paciente(s) del ${fFechaHora(d.exportado)}. Los datos existentes se conservan; se actualizan los registros más recientes. ¿Continuar?`)) return;
  let nuevos = 0, act = 0;
  for (const s of ["pacientes", "evaluaciones", "visitas", "consentimientos", "fotos"]) {
    for (const r of d[s] || []) {
      if (!r || !r.id) continue;
      const ex = await db.get(s, r.id);
      if (!ex) { await db.put(s, r); nuevos++; }
      else if ((r.actualizado || "") > (ex.actualizado || "") && !(s === "consentimientos" && ex.firmado)) { await db.put(s, r); act++; }
    }
  }
  const maxExp = Math.max((await db.get("kv", "contador")) || 0, d.contador || 0, ...(await db.all("pacientes")).map((p) => p.expediente || 0));
  await db.put("kv", maxExp, "contador");
  for (const c of d.catalogo || []) if (!CAT.find((x) => x.id === c.id)) CAT.push(c);
  await guardarCat();
  toast(`Importado: ${nuevos} nuevos, ${act} actualizados`);
  vRespaldo();
}
async function vRespaldo() {
  const [ps, vs, fs] = await Promise.all([db.all("pacientes"), db.all("visitas"), db.all("fotos")]);
  let est = "";
  try { if (navigator.storage && navigator.storage.estimate) { const e = await navigator.storage.estimate(); est = (e.usage / 1048576).toFixed(1) + " MB usados"; } } catch (e) {}
  let pers = null;
  try { if (navigator.storage && navigator.storage.persisted) pers = await navigator.storage.persisted(); } catch (e) {}
  app().innerHTML = `<h1>Respaldo</h1>
    <div class="card"><h2>Respaldar a Google Drive</h2>
      <p>${ps.length} pacientes · ${vs.length} visitas · ${fs.length} fotos${est ? " · " + est : ""}</p>
      <p class="muted">Genera un archivo con todos los datos, consentimientos firmados y fotos. En el iPad se abre el menú Compartir: elige <b>Drive</b> (o "Guardar en Archivos" → Google Drive) y la carpeta de respaldos de Karla.</p>
      <p>Último respaldo: <b>${CFG.ultimoRespaldo ? fFechaHora(CFG.ultimoRespaldo) : "nunca"}</b></p>
      <div class="actions"><button class="btn p" id="bExp">Respaldar ahora</button></div></div>
    <div class="card"><h2>Restaurar / importar</h2>
      <p class="muted">Carga un archivo de respaldo (.json). No se borra nada: se agregan los registros que falten y se actualizan los más recientes. Los consentimientos firmados nunca se sobrescriben.</p>
      <div class="actions"><label class="btn">Elegir archivo de respaldo<input type="file" accept="application/json,.json" class="hidden" id="bImp"></label></div></div>
    <div class="card"><h2>Almacenamiento del iPad</h2>
      <p class="small">${pers === true ? "✓ Almacenamiento persistente concedido." : "Usa la app desde el ícono de la pantalla de inicio para que iPadOS conserve los datos."}
      Los datos viven solo en este iPad: respalda al menos una vez por semana.</p></div>`;
  $("#bExp").onclick = () => exportar(null);
  $("#bImp").onchange = (e) => e.target.files[0] && importar(e.target.files[0]);
}

/* ---------- Ajustes ---------- */
function vAjustes() {
  app().innerHTML = `<h1>Ajustes</h1><form class="card" id="fa">
    <label class="f"><span>Nombre de la clínica</span><input type="text" name="clinica" value="${h(CFG.clinica)}"></label>
    <label class="f"><span>Dirección</span><input type="text" name="direccion" value="${h(CFG.direccion)}"></label>
    <label class="f"><span>Teléfono</span><input type="tel" name="telefono" value="${h(CFG.telefono)}"></label>
    <label class="f"><span>Correo</span><input type="email" name="correo" value="${h(CFG.correo)}"></label>
    <label class="f"><span>Profesionales (uno por línea)</span><textarea name="profesionales">${h(CFG.profesionales.join("\n"))}</textarea></label>
    <div class="actions"><button class="btn p">Guardar</button></div></form>
    <div class="card small muted"><b>Instalar en el iPad:</b> abre la dirección de la app en Safari → botón Compartir → "Agregar a pantalla de inicio". Ábrela siempre desde ese ícono: funciona sin internet.<br>FichaSpa v1 · datos locales (IndexedDB) · sin servidor.</div>`;
  $("#fa").onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    CFG.clinica = fd.get("clinica").trim(); CFG.direccion = fd.get("direccion").trim(); CFG.telefono = fd.get("telefono").trim(); CFG.correo = fd.get("correo").trim();
    CFG.profesionales = fd.get("profesionales").split("\n").map((s) => s.trim()).filter(Boolean);
    await guardarCfg(); await cargarBase(); toast("Ajustes guardados");
  };
}

/* ---------- inicio ---------- */
(async function init() {
  try {
    await openDB();
    await cargarBase();
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    router();
  } catch (e) {
    app().innerHTML = `<div class="alert w">No se pudo abrir la base de datos local: ${h(e.message)}</div>`;
  }
  if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});
})();
