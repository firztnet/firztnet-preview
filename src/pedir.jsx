// «Pedidos a domicilio» (extra del punto de venta): la web de la tienda para los vecinos, central.firztnet.es/pedir/<tienda>.
// Sin cuenta ni contraseña: el vecino elige, pone su dirección exacta y paga al recibir. Con el enlace de seguimiento
// (/pedir/<tienda>?p=…) ve cómo va su pedido. Sus datos (nombre, teléfono y dirección) se recuerdan solo en su móvil.
import React, { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { buscarProductos, prepararBuscador } from "./buscar-productos.js";
import { fotoDeTipo } from "./fotos-tipo.js";
import "./pedir.css";

const API_BASE = import.meta.env.VITE_API_BASE || "https://firztnet-backend-production.up.railway.app/api";
const API = `${API_BASE}/central/pos/entrada/pedidos`;

export const esPedir = (path = window.location.pathname) => /^\/pedir\/[a-z0-9-]+\/?$/i.test(path);
const slugDe = () => (window.location.pathname.split("/")[2] || "").toLowerCase();

const eur = (n) => (Number(n) || 0).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
const esPeso = (u) => ["kg", "g", "lt", "l"].includes(String(u || "").toLowerCase());
const cantTxt = (q, u) => (esPeso(u) ? `${q.toLocaleString("es-ES", { maximumFractionDigits: 3 })} ${u === "lt" || u === "l" ? "L" : "kg"}` : `${q}`);
const PASO_PESO = 0.25;
const POR_PAGINA = 60;
const PLANTAS = ["Entreplanta", "Principal", ...Array.from({ length: 20 }, (_, i) => `${i + 1}.ª`), "Ático"];

const EMOJIS = [
  [/pizza/i, "🍕"], [/patatas fritas|snack|aperitivo|frutos secos|pipas|nachos/i, "🥜"], [/helado/i, "🍦"],
  [/cerveza|mahou|coronita|heineken|estrella (galicia|damm)|cruzcampo|budweiser|amstel|ambar|cusqueñ?a/i, "🍺"], [/whisk|\bron\b|vodka|ginebra|tequila|brandy|licor|aguardiente/i, "🥃"],
  [/leche|yogur|queso|nata|mantequilla|l[aá]cteo|batido/i, "🥛"], [/huevo/i, "🥚"], [/pan\b|barra|baguette|bolleri|panader|tostad/i, "🥖"],
  [/tomate/i, "🍅"], [/pl[aá]tano|banana/i, "🍌"], [/manzana/i, "🍎"], [/naranja|mandarina|lim[oó]n|c[ií]trico/i, "🍊"], [/uva/i, "🍇"],
  [/fresa/i, "🍓"], [/patata/i, "🥔"], [/cebolla|ajo/i, "🧅"], [/lechuga|verdura|espinaca|acelga|hortaliza|col\b|br[oó]coli/i, "🥬"],
  [/zanahoria/i, "🥕"], [/pimiento/i, "🫑"], [/fruta/i, "🍑"], [/pollo|carne|ternera|cerdo|filete|chuleta|carnicer/i, "🥩"],
  [/jam[oó]n|embutido|chorizo|salchich|fiambre|pavo/i, "🥓"], [/pescado|at[uú]n|merluza|salm[oó]n|sardina|marisco/i, "🐟"],
  [/arroz/i, "🍚"], [/pasta|macarr|espagu|fideo/i, "🍝"], [/aceite/i, "🫒"], [/az[uú]car|sal\b|harina/i, "🧂"],
  [/caf[eé]|infusi[oó]n|(^|\s)t[eé](\s|$)/i, "☕"], [/agua/i, "💧"], [/cerveza/i, "🍺"], [/vino/i, "🍷"], [/con alcohol|alcoh[oó]lic/i, "🍾"], [/refresco|\bcolas?\b|coca.?cola|pepsi|fanta|zumo|bebida|t[oó]nica/i, "🥤"],
  [/galleta|chocolate|dulce|golosina|caramelo|bizcocho|cacao/i, "🍫"], [/patatas fritas|snack|aperitivo|frutos secos|pipas/i, "🥜"],
  [/conserva|lata|legumbre|garbanzo|lenteja|alubia/i, "🥫"], [/congelad|helado/i, "🧊"], [/beb[eé]|pañal/i, "🍼"],
  [/detergente|lej[ií]a|limpi|friegasuelos|suavizante|droguer/i, "🧴"], [/papel|servillet|rollo/i, "🧻"], [/champ[uú]|gel|jab[oó]n|higiene|dent/i, "🧼"],
  [/mascota|perro|gato/i, "🐾"],
];
const emojiDe = (p) => p.e || (EMOJIS.find(([re]) => re.test(p.n)) || EMOJIS.find(([re]) => re.test(p.c || "")) || [null, "🛒"])[1];   // manda el nombre; si no dice nada, la categoría

const leerLS = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const guardarLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* modo privado */ } };

async function pedirApi(ruta, opciones = {}) {
  let r;
  try {
    r = await fetch(`${API}${ruta}`, { ...opciones, headers: { "Content-Type": "application/json", ...(opciones.headers || {}) } });
  } catch {
    throw new Error("No hay conexión. Comprueba tu internet y vuelve a intentarlo.");
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Algo ha fallado. Vuelve a intentarlo.");
  return j;
}

// La foto del producto. Si no la hay (o no carga), una del mismo tipo de producto; el dibujo, solo si tampoco carga esa
function Foto({ prod, clase = "img", alAbrir }) {
  const [fallos, setFallos] = useState(0);
  const fuentes = prod.foto ? [prod.foto, fotoDeTipo(prod)] : [fotoDeTipo(prod)];
  const src = fuentes[fallos], tipo = src !== prod.foto;
  if (!src) return <div className={clase} aria-hidden="true">{emojiDe(prod)}</div>;
  const img = <><img src={src} alt={alAbrir ? "" : prod.n} loading="lazy" decoding="async" width="300" height="300" onError={() => setFallos(fallos + 1)} />{tipo && clase !== "mini" && <em>Foto orientativa</em>}</>;
  const clases = `${clase} foto${tipo ? " tipo" : ""}`;
  return alAbrir ? <button type="button" className={clases} onClick={alAbrir} aria-label={`Ver ${prod.n} en grande`}>{img}</button> : <div className={clases}>{img}</div>;
}

function EnGrande({ prod, q, cambiar, cerrar, agotado }) {
  useEffect(() => {
    const tecla = (e) => { if (e.key === "Escape") cerrar(); };
    window.addEventListener("keydown", tecla);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", tecla); document.body.style.overflow = ""; };
  }, [cerrar]);
  return (
    <div className="pd-velo" onClick={cerrar}>
      <div className="pd-ver" role="dialog" aria-modal="true" aria-label={prod.n} onClick={(e) => e.stopPropagation()}>
        <button className="x" onClick={cerrar} aria-label="Cerrar">✕</button>
        <Foto prod={prod} clase="grande" />
        <h3>{prod.n}</h3>
        <div className="pr">
          <span>{eur(prod.p)}{esPeso(prod.u) && <small> /{prod.u === "lt" || prod.u === "l" ? "L" : "kg"}</small>}</span>
          {agotado ? <small>Agotado</small> : <Cantidad prod={prod} q={q} cambiar={cambiar} />}
        </div>
      </div>
    </div>
  );
}

function Cantidad({ prod, q, cambiar }) {
  const peso = esPeso(prod.u);
  const paso = peso ? PASO_PESO : 1;
  if (!q) return <button className="pd-mas" onClick={() => cambiar(prod, paso)} aria-label={`Añadir ${prod.n}`}>+</button>;
  return (
    <div className="pd-cant">
      <button onClick={() => cambiar(prod, Math.max(0, +(q - paso).toFixed(3)))} aria-label="Quitar">−</button>
      <span>{peso ? cantTxt(q, prod.u).replace(" ", "\u00a0") : q}</span>
      <button onClick={() => cambiar(prod, +(q + paso).toFixed(3))} aria-label="Añadir">+</button>
    </div>
  );
}

const agotadoDe = (p) => p.s !== undefined && p.s <= 0;
const Precio = ({ p }) => <span>{eur(p.p)}{esPeso(p.u) && <small> /{p.u === "lt" || p.u === "l" ? "L" : "kg"}</small>}</span>;

const Rejilla = ({ lista, cesta, cambiar, ver }) => (
  <div className="pd-prods con-fotos">
    {lista.map((p) => (
      <div key={p.id} className={`pd-prod${agotadoDe(p) ? " agotado" : ""}`}>
        {p.v > 0 && <span className="pd-tag">OFERTA</span>}
        <Foto prod={p} alAbrir={() => ver(p)} />
        <b>{p.n}</b>
        <div className="pr"><Precio p={p} />{agotadoDe(p) ? <small>Agotado</small> : <Cantidad prod={p} q={cesta[p.id] || 0} cambiar={cambiar} />}</div>
      </div>
    ))}
  </div>
);

// Lo que va saliendo al escribir: en filas, para ver más de un vistazo y añadir sin salir del buscador
const Resultados = ({ lista, cesta, cambiar, ver }) => (
  <div className="pd-res-b">
    {lista.map((p) => (
      <div key={p.id} className={`pd-fila${agotadoDe(p) ? " agotado" : ""}${cesta[p.id] ? " puesto" : ""}`}>
        <Foto prod={p} clase="mini" alAbrir={() => ver(p)} />
        <button type="button" className="nm" disabled={agotadoDe(p)} onClick={() => { if (!cesta[p.id]) cambiar(p, esPeso(p.u) ? PASO_PESO : 1); }}><b>{p.n}</b><Precio p={p} /></button>
        {agotadoDe(p) ? <small>Agotado</small> : <Cantidad prod={p} q={cesta[p.id] || 0} cambiar={cambiar} />}
      </div>
    ))}
  </div>
);

// ------------------------------------------------------------------ seguimiento del pedido

const PASOS = [
  ["nuevo", "Pedido recibido", "La tienda lo tiene en su pantalla"],
  ["aceptado", "Preparándolo", "Lo están preparando en la tienda"],
  ["en_camino", "En camino", "El repartidor va hacia tu casa"],
  ["entregado", "Entregado", "¡Que lo disfrutes!"],
];

function Seguimiento({ token, slug }) {
  const [d, setD] = useState(null);
  const [error, setError] = useState("");
  const [cancelando, setCancelando] = useState(false);
  const cargar = useCallback(() => pedirApi(`/seguimiento/${encodeURIComponent(token)}`).then((j) => { setD(j); setError(""); }).catch((e) => setError(e.message)), [token]);
  useEffect(() => { cargar(); const t = setInterval(cargar, 15000); return () => clearInterval(t); }, [cargar]);

  useEffect(() => { if (d) document.title = `Pedido #${String(d.pedido.numero).padStart(4, "0")} · ${d.negocio}`; }, [d]);
  if (error && !d) return <div className="pd pd-error"><div>🔎</div><h2>No encontramos el pedido</h2><p>{error}</p><a className="pd-boton" href={`/pedir/${slug}`}>Ir a la tienda</a></div>;
  if (!d) return <div className="pd pd-cargando">Cargando tu pedido…</div>;
  const p = d.pedido;
  const recoger = p.entrega === "recoger";
  const pasos = recoger ? [PASOS[0], PASOS[1], ["listo", "Listo para recoger", "Ya puedes pasar por la tienda"], ["entregado", "Recogido", "¡Gracias!"]] : PASOS;
  const orden = pasos.map((x) => x[0]);
  const idx = p.estado === "listo" && !recoger ? 1 : orden.indexOf(p.estado);
  const malo = ["rechazado", "cancelado", "incidencia"].includes(p.estado);
  const cab = malo
    ? { big: p.estado === "cancelado" ? "🙅" : "⚠️", t: p.estado === "cancelado" ? "Pedido cancelado" : p.estado === "rechazado" ? "La tienda no ha podido aceptarlo" : "Hubo un problema con la entrega", s: p.motivo || "Llama o escribe a la tienda si tienes dudas." }
    : p.estado === "entregado" ? { big: "🎉", t: recoger ? "¡Recogido!" : "¡Entregado!", s: "Gracias por comprar en el barrio." }
    : p.estado === "en_camino" ? { big: "🛵", t: "¡Va de camino!", s: p.franja ? `Llega entre las ${p.franja.replace("-", " y las ")}` : "Llegará en breve" }
    : p.estado === "listo" && recoger ? { big: "🛍️", t: "¡Tu pedido está listo!", s: d.direccion_tienda ? `Te esperamos en ${d.direccion_tienda}` : "Ya puedes pasar a recogerlo" }
    : p.estado === "aceptado" ? { big: "🧺", t: "Preparando tu pedido", s: recoger ? "Te avisamos aquí cuando esté listo" : `Entrega: ${p.franja ? p.franja.replace("-", "–") : ""}` }
    : { big: "📨", t: "¡Pedido enviado!", s: "La tienda lo confirmará en unos minutos." };
  const tel = (d.telefono || "").replace(/[^\d]/g, "");
  const cancelar = async () => {
    if (!window.confirm("¿Seguro que quieres cancelar el pedido?")) return;
    setCancelando(true);
    try { const j = await pedirApi(`/seguimiento/${encodeURIComponent(token)}/cancelar`, { method: "POST" }); setD({ ...d, pedido: j.pedido }); }
    catch (e) { window.alert(e.message); }
    setCancelando(false);
  };
  return (
    <div className="pd"><div className="pd-cont">
      <div className="pd-cab"><button onClick={() => { window.location.href = `/pedir/${d.slug}`; }} aria-label="Volver a la tienda">←</button>Pedido #{String(p.numero).padStart(4, "0")}<small style={{ marginLeft: "auto", fontSize: 13, color: "#64748b", fontWeight: 600 }}>{d.negocio}</small></div>
      <div className="pd-seg"><div className="big">{cab.big}</div><h3>{cab.t}</h3><p>{cab.s}</p></div>
      {p.estado === "en_camino" && (p.portal || p.minutos) && (
        <div className={`pd-llega${p.portal ? " portal" : ""}`}>
          {p.portal ? <>🚪 <b>{p.repartidor || "Tu repartidor"} está en tu portal</b></> : <>🛵 {p.repartidor || "Tu repartidor"} está a <b>~{p.minutos} min</b></>}
        </div>
      )}
      {p.codigo_entrega && (
        <div className="pd-codigo"><small>Código de entrega</small><b>{p.codigo_entrega}</b><span>Dáselo al repartidor cuando te entregue el pedido</span></div>
      )}
      {!malo && (
        <div className="pd-pasos">
          {pasos.map(([k, t, s], i) => (
            <div key={k} className={`pd-paso${i < idx || p.estado === "entregado" ? " hecho" : i === idx ? " ahora" : ""}`}>
              <div className="p">{i < idx || p.estado === "entregado" ? "✓" : i + 1}</div><div><b>{t}</b><small>{s}</small></div>
            </div>
          ))}
        </div>
      )}
      <div className="pd-caja">
        <h4>{recoger ? "Recoger en la tienda" : "Lo llevamos a"}</h4>
        <div style={{ fontWeight: 700, fontSize: 15 }}>{p.direccion}</div>
        <div style={{ color: "#64748b", fontSize: 13, marginTop: 4 }}>Pagas al recibir · {p.pago === "tarjeta" ? "💳 con tarjeta (datáfono)" : p.pago === "bizum" ? "📱 Bizum" : p.paga_justo ? "💶 en efectivo, importe justo" : p.paga_con ? `💶 en efectivo, con ${eur(p.paga_con)} (te llevamos ${eur(Math.max(0, p.paga_con - p.total))} de cambio)` : "💶 en efectivo"}</div>
      </div>
      <div className="pd-caja">
        <h4>Tu pedido</h4>
        {p.lineas.map((l, i) => <div key={i} className="pd-lin"><div className="nm">{l.n}</div><div className="im">{cantTxt(l.q, l.u)}{esPeso(l.u) ? "" : " ud."}</div></div>)}
        <div className="pd-res">{p.envio > 0 && <div><span>Envío</span><span>{eur(p.envio)}</span></div>}<div className="tot"><span>Total{p.pesado ? "" : " aprox."}</span><span>{eur(p.total)}</span></div></div>
        {!p.pesado && p.lineas.some((l) => l.kg) && <div style={{ fontSize: 12, color: "#64748b", marginTop: 6 }}>Lo que va al peso se ajusta al pesarlo en la tienda.</div>}
      </div>
      <div className="pd-acc">
        {tel && <a href={`tel:${tel}`}>📞 Llamar</a>}
        {tel && <a href={`https://wa.me/34${tel.slice(-9)}?text=${encodeURIComponent(`Hola, es sobre mi pedido #${String(p.numero).padStart(4, "0")}`)}`} target="_blank" rel="noreferrer">💬 WhatsApp</a>}
        {p.estado === "nuevo" && <button onClick={cancelar} disabled={cancelando}>✕ Cancelar</button>}
      </div>
      <a className="pd-boton sec" href={`/pedir/${d.slug}`}>🛒 Hacer otro pedido</a>
      <div className="pd-pie">Guarda esta página para ver cómo va tu pedido · <a href="https://firztnet.es" target="_blank" rel="noreferrer">Firztnet</a></div>
    </div></div>
  );
}

// ------------------------------------------------------------------ la tienda

export default function Pedir() {
  const slug = slugDe();
  const seg = new URLSearchParams(window.location.search).get("p");
  if (seg) return <Seguimiento token={seg} slug={slug} />;
  return <Tienda slug={slug} />;
}

function Tienda({ slug }) {
  const [t, setT] = useState(null);
  const [error, setError] = useState("");
  const [cesta, setCesta] = useState(() => leerLS(`fz-cesta-${slug}`, {}));
  const [cat, setCat] = useState("");
  const [buscar, setBuscar] = useState("");
  const [pagina, setPagina] = useState(1);
  const [paso, setPaso] = useState("tienda");
  const [grande, setGrande] = useState(null);
  const cerrarGrande = useCallback(() => setGrande(null), []);
  const misPedidos = useMemo(() => leerLS(`fz-pedidos-${slug}`, []).filter((x) => Date.now() - x.t < 3 * 86400000), [slug]);

  useEffect(() => {
    pedirApi(`/tienda/${slug}`).then((j) => { (j.productos || []).forEach((p) => { if (p.f && j.fotos) p.foto = `${API_BASE}${j.fotos}${p.f}.webp`; }); setT(j); document.title = `${j.negocio} · Pedidos a domicilio`; }).catch((e) => setError(e.message));
  }, [slug]);
  useEffect(() => { guardarLS(`fz-cesta-${slug}`, cesta); }, [cesta, slug]);
  useEffect(() => { setPagina(1); }, [cat, buscar]);

  const porId = useMemo(() => Object.fromEntries((t?.productos || []).map((p) => [p.id, p])), [t]);
  const lineas = useMemo(() => Object.entries(cesta).map(([id, q]) => ({ prod: porId[id], q })).filter((l) => l.prod && l.q > 0), [cesta, porId]);
  const subtotal = lineas.reduce((s, l) => s + Math.round(l.prod.p * 100 * l.q), 0) / 100;
  const unidades = lineas.reduce((s, l) => s + (esPeso(l.prod.u) ? 1 : l.q), 0);
  const cambiar = useCallback((prod, q) => setCesta((c) => { const n = { ...c }; if (q > 0) n[prod.id] = q; else delete n[prod.id]; return n; }), []);

  const cats = useMemo(() => {
    const m = {};
    // Primero las categorías de lo que más se vende (los productos llegan ya en ese orden)
    (t?.productos || []).forEach((p, i) => { if (p.c) m[p.c] = (m[p.c] || 0) + 1 / (10 + i); });
    return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([c]) => c);
  }, [t]);
  const indice = useMemo(() => prepararBuscador(t?.productos || []), [t]);
  const escrito = useDeferredValue(buscar);        // la letra sale al momento aunque el móvil sea lento
  const buscando = Boolean(escrito.trim());
  const hallado = useMemo(() => buscarProductos(indice, escrito), [indice, escrito]);
  const lista = useMemo(() => (buscando ? hallado.lista : (t?.productos || []).filter((p) => (cat === "__oferta" ? p.v > 0 : !cat || p.c === cat))), [t, cat, buscando, hallado]);
  // Cuántos productos caben por fila en esta pantalla: así ninguna fila se queda a medias
  const [columnas, setColumnas] = useState(2);
  useLayoutEffect(() => {
    const medir = () => { const g = document.querySelector(".pd-prods"); if (g) setColumnas(getComputedStyle(g).gridTemplateColumns.split(" ").length || 1); };
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, [t, paso, buscando]);
  const cajon = useRef(null), entrada = useRef(null);
  const alBuscar = (v) => {
    setBuscar(v);
    // El buscador, arriba del todo: que el teclado del móvil no tape los resultados
    if (cajon.current) { const y = cajon.current.offsetTop; if (v && !buscar ? window.scrollY !== y : window.scrollY > y) window.scrollTo(0, y); }
  };

  if (error) return <div className="pd pd-error"><div>🏪</div><h2>Tienda no disponible</h2><p>{error}</p></div>;
  if (!t) return <div className="pd pd-cargando">Cargando la tienda…</div>;
  if (paso === "pedir") return <HacerPedido t={t} slug={slug} lineas={lineas} subtotal={subtotal} cambiar={cambiar} volver={() => setPaso("tienda")} vaciar={() => setCesta({})} />;

  const falta = Math.max(0, t.minimo - subtotal);
  const gratis = t.gratis_desde > 0 ? Math.max(0, t.gratis_desde - subtotal) : null;
  const ofertas = (t.productos || []).some((p) => p.v > 0);
  const filas = (n) => Math.floor(n / columnas) * columnas;
  const hasta = pagina * POR_PAGINA >= lista.length ? lista.length : buscando ? pagina * POR_PAGINA : Math.max(columnas, filas(pagina * POR_PAGINA));
  const visibles = lista.slice(0, hasta);
  // Los más vendidos que no llenan su última fila pasan a encabezar «Más productos»
  const vendidos = visibles.filter((p) => p.t), otros = visibles.filter((p) => !p.t);
  const enTop = otros.length ? filas(vendidos.length) : vendidos.length;
  const tops = vendidos.slice(0, enTop), resto = [...vendidos.slice(enTop), ...otros];
  const tel = (t.telefono || "").replace(/[^\d]/g, "");
  const envioCesta = t.reparto && !(t.gratis_desde > 0 && subtotal >= t.gratis_desde) ? t.envio : 0;
  const deOpenFoodFacts = (t.productos || []).some((p) => p.foto && p.o);
  return (
    <div className="pd"><div className="pd-cont tienda">
      <div className="pd-hero">
        <small>Pedidos a domicilio</small>
        <h1>{t.negocio}</h1>
        <p>{t.reparto ? "Lo de siempre, en tu puerta. Pagas al recibirlo." : "Haz tu pedido y pásate a recogerlo."}</p>
        <div className="pd-chips">
          {t.reparto && <span className="pd-chip">🛵 Envío {t.envio > 0 ? eur(t.envio) : "gratis"}</span>}
          {t.reparto && t.gratis_desde > 0 && t.envio > 0 && <span className="pd-chip">Gratis desde {eur(t.gratis_desde)}</span>}
          {t.minimo > 0 && <span className="pd-chip">Mínimo {eur(t.minimo)}</span>}
          {t.recoger && <span className="pd-chip">🛍️ Recoger en tienda</span>}
        </div>
      </div>
      {!t.abierto && <div className="pd-aviso pd-cerrado">Ahora mismo la tienda no está cogiendo pedidos. Puedes mirar y volver más tarde.</div>}
      {t.mensaje && <div className="pd-aviso">📣 {t.mensaje}</div>}
      {misPedidos.length > 0 && (
        <div className="pd-mios">{misPedidos.slice(0, 3).map((x) => <a key={x.s} href={`/pedir/${slug}?p=${encodeURIComponent(x.s)}`}>📦 Ver mi pedido #{String(x.n).padStart(4, "0")} →</a>)}</div>
      )}
      <div ref={cajon} />
      <div className="pd-pega">
        <form className="pd-buscar" role="search" onSubmit={(e) => { e.preventDefault(); entrada.current?.blur(); }}><span>🔎</span>
          <input ref={entrada} type="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck="false" value={buscar} onChange={(e) => alBuscar(e.target.value)} placeholder="¿Qué buscas? Leche, pan, cerveza…" aria-label="Buscar productos" />
          {buscar && <button type="button" onClick={() => { alBuscar(""); entrada.current?.focus(); }} aria-label="Borrar búsqueda">✕</button>}
        </form>
      </div>
      {!buscando && (cats.length > 1 || ofertas) && (
        <div className="pd-cats">
          <button className={!cat ? "on" : ""} onClick={() => setCat("")}>Todo</button>
          {ofertas && <button className={cat === "__oferta" ? "on" : ""} onClick={() => setCat("__oferta")}>🔥 Ofertas</button>}
          {cats.map((c) => <button key={c} className={cat === c ? "on" : ""} onClick={() => setCat(c)}>{c}</button>)}
        </div>
      )}
      {!buscando && subtotal > 0 && (falta > 0 || gratis > 0) && (
        <div className="pd-barra">
          {falta > 0 ? <>Te faltan <b>{eur(falta)}</b> para el pedido mínimo</> : <>Te faltan <b>{eur(gratis)}</b> para el envío gratis</>}
          <i><em style={{ width: `${Math.min(100, (subtotal / (falta > 0 ? t.minimo : t.gratis_desde)) * 100)}%` }} /></i>
        </div>
      )}
      {buscando ? (
        <>
          <div className="pd-sec">{!lista.length ? "Sin resultados" : hallado.parecidos ? `Lo más parecido a «${escrito.trim()}»` : `${lista.length} resultado${lista.length === 1 ? "" : "s"}`}</div>
          {lista.length === 0 && <div className="pd-vacio">No hay nada con «{escrito.trim()}». Prueba con otra palabra{tel ? <> o <a href={`https://wa.me/34${tel.slice(-9)}`} target="_blank" rel="noreferrer">pregúntanos por WhatsApp</a></> : ""}.</div>}
          <Resultados lista={visibles} cesta={cesta} cambiar={cambiar} ver={setGrande} />
        </>
      ) : (
        <>
          {tops.length > 0 && <><div className="pd-sec top">⭐ Lo más vendido</div><Rejilla lista={tops} cesta={cesta} cambiar={cambiar} ver={setGrande} /></>}
          {resto.length > 0 && <div className={`pd-sec${tops.length ? " mas" : ""}`}>{tops.length ? "Más productos" : vendidos.length ? "⭐ Lo más vendido, primero" : `${lista.length} producto${lista.length === 1 ? "" : "s"}`}</div>}
          <Rejilla lista={resto} cesta={cesta} cambiar={cambiar} ver={setGrande} />
        </>
      )}
      {lista.length > hasta && <button className="pd-vermas" onClick={() => setPagina(pagina + 1)}>Ver más productos ({lista.length - hasta})</button>}
      <div className="pd-pie">Precios de la tienda · Pagas al recibir · <a href="https://firztnet.es" target="_blank" rel="noreferrer">Firztnet</a>
        <br /><a href="/tipos/creditos.html" target="_blank" rel="noreferrer">Fotos orientativas</a>: enseñan el tipo de producto, no la marca.
        {deOpenFoodFacts && <><br />Fotos: <a href="https://es.openfoodfacts.org" target="_blank" rel="noreferrer">Open Food Facts</a> (<a href="https://creativecommons.org/licenses/by-sa/3.0/deed.es" target="_blank" rel="noreferrer">CC BY-SA</a>). El envase puede cambiar.</>}
      </div>
      {grande && <EnGrande prod={grande} q={cesta[grande.id] || 0} cambiar={cambiar} cerrar={cerrarGrande} agotado={grande.s !== undefined && grande.s <= 0} />}
      {lineas.length > 0 && (
        <button className="pd-carrito" onClick={() => { setPaso("pedir"); window.scrollTo(0, 0); }}>
          <span className="n">{Math.round(unidades)}</span>
          <div>Tu cesta<b>{eur(subtotal)}</b>{envioCesta > 0 && <small>+ {eur(envioCesta)} de envío</small>}</div>
          <span className="ir">Hacer pedido →</span>
        </button>
      )}
    </div></div>
  );
}

// ------------------------------------------------------------------ hacer el pedido

function HacerPedido({ t, slug, lineas, subtotal, cambiar, volver, vaciar }) {
  const yo = useMemo(() => leerLS("fz-vecino", {}), []);
  const [entrega, setEntrega] = useState(t.reparto ? "domicilio" : "recoger");
  const [f, setF] = useState({
    nombre: yo.nombre || "", telefono: yo.telefono || "", calle: t.calles.includes(yo.calle) ? yo.calle : "", vivienda: yo.vivienda || "piso",
    portal: yo.portal || "", planta: yo.planta || "", puerta: yo.puerta || "", escalera: yo.escalera || "", nota: yo.nota || "", espera_portal: false,
  });
  const [ubic, setUbic] = useState(null);
  const [ubicTxt, setUbicTxt] = useState("");
  const [franja, setFranja] = useState(null);
  const [pago, setPago] = useState(t.pagos[0] || "efectivo");
  const [pagaCon, setPagaCon] = useState("");
  const [pagaModo, setPagaModo] = useState("");   // "justo" | "billete" | "otro"
  const efectivoRef = useRef(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const trampa = useRef(null);
  const cambiarF = (k, v) => setF((x) => ({ ...x, [k]: v }));

  const envio = entrega === "domicilio" ? (t.gratis_desde > 0 && subtotal >= t.gratis_desde ? 0 : t.envio) : 0;
  const total = subtotal + envio;
  const hayPeso = lineas.some((l) => esPeso(l.prod.u));

  const pedirUbicacion = () => {
    if (!navigator.geolocation) { setUbicTxt("Tu móvil no permite compartir la ubicación"); return; }
    setUbicTxt("Buscando dónde estás…");
    navigator.geolocation.getCurrentPosition(
      (pos) => { setUbic({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setUbicTxt(`Ubicación guardada (±${Math.round(pos.coords.accuracy)} m)`); },
      () => setUbicTxt("No se pudo coger la ubicación. No pasa nada: con la dirección basta."),
      { enableHighAccuracy: true, timeout: 15000 });
  };

  const dirTexto = () => {
    if (!f.calle || !f.portal) return null;
    if (f.vivienda === "calle") return `${f.calle} ${f.portal} · puerta a la calle`;
    if (f.vivienda === "bajo") return `${f.calle} ${f.portal} · bajo ${f.puerta}`.trim();
    return `${f.calle} ${f.portal}${f.escalera ? ` · esc. ${f.escalera}` : ""}${f.planta ? ` · ${f.planta} planta` : ""}${f.puerta ? ` · puerta ${f.puerta}` : ""}`;
  };

  const enviar = async () => {
    setError("");
    if (lineas.length === 0) return setError("Tu cesta está vacía");
    if (subtotal < t.minimo) return setError(`El pedido mínimo es de ${eur(t.minimo)}`);
    if (entrega === "domicilio") {
      if (!f.calle) return setError("Elige tu calle");
      if (!f.portal.trim()) return setError("Falta el número del portal");
      if (f.vivienda === "piso" && !f.planta) return setError("Elige la planta");
      if (f.vivienda !== "calle" && !f.puerta.trim()) return setError("Falta la puerta (letra o número)");
      if (f.vivienda === "calle" && f.nota.trim().length < 4) return setError("Escribe una seña para reconocer la puerta (p. ej. «persiana verde»)");
      if (!franja) return setError("Elige a qué hora te lo llevamos");
    }
    if (f.nombre.trim().length < 2) return setError("Pon tu nombre");
    if (f.telefono.replace(/\D/g, "").length < 9) return setError("Pon tu teléfono (para avisarte si hace falta)");
    if (pago === "efectivo") {
      const con = Number(String(pagaCon).replace(",", "."));
      if (!pagaModo || (pagaModo !== "justo" && !(con > 0))) {
        efectivoRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
        return setError("Dinos si pagas justo o con cuánto pagas, para que el repartidor lleve tu cambio");
      }
      if (pagaModo !== "justo" && con < total) return setError(`Con ${eur(con)} no llega al total (${eur(total)})`);
    }
    setEnviando(true);
    try {
      const j = await pedirApi(`/tienda/${slug}/pedir`, {
        method: "POST",
        body: JSON.stringify({
          ...f, entrega, web: trampa.current?.value || "", pago, paga_justo: pago === "efectivo" && pagaModo === "justo",
          paga_con: pago === "efectivo" && pagaModo !== "justo" && pagaCon ? Number(String(pagaCon).replace(",", ".")) : null,
          dia: franja?.dia, franja: franja?.franja, lat: ubic?.lat, lng: ubic?.lng,
          lineas: lineas.map((l) => ({ id: l.prod.id, q: l.q })),
        }),
      });
      guardarLS("fz-vecino", { nombre: f.nombre, telefono: f.telefono, calle: f.calle, vivienda: f.vivienda, portal: f.portal, planta: f.planta, puerta: f.puerta, escalera: f.escalera, nota: f.vivienda === "calle" ? f.nota : "" });
      guardarLS(`fz-pedidos-${slug}`, [{ s: j.seguimiento, n: j.numero, t: Date.now() }, ...leerLS(`fz-pedidos-${slug}`, [])].slice(0, 10));
      vaciar();
      window.location.href = `/pedir/${slug}?p=${encodeURIComponent(j.seguimiento)}`;
    } catch (e) {
      setError(e.message);
      setEnviando(false);
      if (/hora|completa/i.test(e.message)) pedirApi(`/tienda/${slug}`).then((n) => { t.franjas = n.franjas; setFranja(null); }).catch(() => {});
    }
  };

  const dias = [...new Set(t.franjas.map((x) => x.dia))];
  const dt = dirTexto();
  return (
    <div className="pd"><div className="pd-cont pidiendo">
      <div className="pd-cab"><button onClick={volver} aria-label="Volver">←</button>Tu pedido</div>

      <div className="pd-caja cesta">
        <h4>Tu cesta</h4>
        {lineas.map(({ prod, q }) => (
          <div key={prod.id} className="pd-lin">
            <Foto prod={prod} clase="mini" />
            <div className="nm">{prod.n}<small>{eur(prod.p)}{esPeso(prod.u) ? " /kg" : ""}</small></div>
            <Cantidad prod={prod} q={q} cambiar={cambiar} />
            <div className="im">{eur(Math.round(prod.p * 100 * q) / 100)}</div>
          </div>
        ))}
        {hayPeso && <div style={{ fontSize: 12, color: "#64748b", marginTop: 6 }}>⚖️ Lo que va al peso es aproximado: pagas lo que pese de verdad.</div>}
      </div>

      {(t.reparto && t.recoger) && (
        <div className="pd-caja">
          <h4>¿Cómo lo quieres?</h4>
          <div className="pd-opc" style={{ marginBottom: 0 }}>
            <button className={entrega === "domicilio" ? "on" : ""} onClick={() => setEntrega("domicilio")}>🛵 A domicilio<small>{envio > 0 || entrega !== "domicilio" ? `Envío ${eur(t.gratis_desde > 0 && subtotal >= t.gratis_desde ? 0 : t.envio)}` : "Envío gratis"}</small></button>
            <button className={entrega === "recoger" ? "on" : ""} onClick={() => setEntrega("recoger")}>🛍️ Recojo en tienda<small>Sin coste</small></button>
          </div>
        </div>
      )}

      {entrega === "domicilio" ? (
        <div className="pd-caja">
          <h4>¿Dónde te lo llevamos?</h4>
          <label className="pd-campo"><small>Calle (repartimos en estas)</small>
            <select value={f.calle} onChange={(e) => cambiarF("calle", e.target.value)}>
              <option value="">Elige tu calle…</option>
              {t.calles.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <div className="pd-opc">
            <button className={f.vivienda === "piso" ? "on" : ""} onClick={() => cambiarF("vivienda", "piso")}>🏢 Piso</button>
            <button className={f.vivienda === "bajo" ? "on" : ""} onClick={() => cambiarF("vivienda", "bajo")}>🚪 Bajo</button>
            <button className={f.vivienda === "calle" ? "on" : ""} onClick={() => cambiarF("vivienda", "calle")}>🏠 Casa o local<small>puerta a la calle</small></button>
          </div>
          {f.vivienda === "piso" && (
            <div className="pd-fila">
              <label className="pd-campo"><small>Portal nº</small><input inputMode="numeric" value={f.portal} onChange={(e) => cambiarF("portal", e.target.value)} placeholder="42" maxLength={12} /></label>
              <label className="pd-campo"><small>Planta</small>
                <select value={f.planta} onChange={(e) => cambiarF("planta", e.target.value)}><option value="">—</option>{PLANTAS.map((p) => <option key={p}>{p}</option>)}</select>
              </label>
              <label className="pd-campo"><small>Puerta</small><input value={f.puerta} onChange={(e) => cambiarF("puerta", e.target.value.toUpperCase())} placeholder="C" maxLength={12} /></label>
            </div>
          )}
          {f.vivienda === "bajo" && (
            <div className="pd-fila dos">
              <label className="pd-campo"><small>Portal nº</small><input inputMode="numeric" value={f.portal} onChange={(e) => cambiarF("portal", e.target.value)} placeholder="42" maxLength={12} /></label>
              <label className="pd-campo"><small>Puerta del bajo</small><input value={f.puerta} onChange={(e) => cambiarF("puerta", e.target.value.toUpperCase())} placeholder="A, B, izq…" maxLength={12} /></label>
            </div>
          )}
          {f.vivienda === "calle" && (
            <label className="pd-campo"><small>Número</small><input inputMode="numeric" value={f.portal} onChange={(e) => cambiarF("portal", e.target.value)} placeholder="42" maxLength={12} /></label>
          )}
          {f.vivienda === "piso" && <label className="pd-campo"><small>Escalera (si tiene)</small><input value={f.escalera} onChange={(e) => cambiarF("escalera", e.target.value)} placeholder="Izquierda, 2…" maxLength={12} /></label>}
          <label className="pd-campo"><small>{f.vivienda === "calle" ? "Seña para reconocer la puerta (obligatorio)" : "Nota para el repartidor (opcional)"}</small>
            <textarea value={f.nota} onChange={(e) => cambiarF("nota", e.target.value)} maxLength={200} placeholder={f.vivienda === "calle" ? "Persiana verde, al lado de la farmacia…" : "El timbre no va, llamad al móvil…"} />
          </label>
          <button className={`pd-esperar${f.espera_portal ? " on" : ""}`} onClick={() => cambiarF("espera_portal", !f.espera_portal)}>
            <span>🚪</span><span>Te espero en el portal<small>Te llamamos al llegar y bajas tú</small></span><span className="sw" />
          </button>
          <button className={`pd-ubic${ubic ? " ok" : ""}`} onClick={pedirUbicacion}>{ubic ? "📍 Ubicación guardada" : "📍 Usar mi ubicación (opcional, para que llegue directo)"}</button>
          {ubicTxt && !ubic && <div style={{ fontSize: 12.5, color: "#64748b", margin: "-2px 0 8px" }}>{ubicTxt}</div>}
          {dt && (
            <div className="pd-dirok">
              Lo llevamos a…<b>{dt}</b>
              {f.vivienda === "piso" && f.planta && f.puerta && (
                <div className="pd-puerta"><i>PORTAL<b>{f.portal}</b></i>{f.escalera && <i>ESC.<b>{f.escalera}</b></i>}<i>PLANTA<b>{f.planta.replace(".ª", "")}</b></i><i>PUERTA<b>{f.puerta}</b></i></div>
              )}
              {f.espera_portal && <div style={{ marginTop: 6, fontWeight: 700 }}>🚪 Esperas en el portal</div>}
            </div>
          )}
        </div>
      ) : (
        <div className="pd-caja">
          <h4>Recoger en la tienda</h4>
          <div style={{ fontWeight: 700 }}>{t.direccion || t.negocio}</div>
          <div style={{ color: "#64748b", fontSize: 13, marginTop: 4 }}>Te avisamos en la página del pedido cuando esté listo.</div>
        </div>
      )}

      {entrega === "domicilio" && (
        <div className="pd-caja">
          <h4>¿A qué hora?</h4>
          {t.franjas.length === 0 && <div style={{ color: "#64748b", fontSize: 14 }}>Hoy ya no quedan horas de reparto. Puedes elegir «Recojo en tienda» o probar mañana.</div>}
          {dias.map((d) => (
            <div key={d} className="pd-franjas" style={{ marginBottom: 8 }}>
              {t.franjas.filter((x) => x.dia === d).map((x) => (
                <button key={x.franja} disabled={x.libres <= 0} className={franja?.dia === x.dia && franja?.franja === x.franja ? "on" : ""} onClick={() => setFranja(x)}>
                  {x.texto}<small>{x.libres <= 0 ? "Completa" : x.libres <= 1 ? "¡Último hueco!" : "Disponible"}</small>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}

      <div className="pd-caja">
        <h4>Pagas al recibirlo</h4>
        {t.pagos.includes("efectivo") && <button className={`pd-pago${pago === "efectivo" ? " on" : ""}`} onClick={() => setPago("efectivo")}><span className="ic">💶</span><span>Efectivo<small>Dinos con cuánto pagas y llevamos tu cambio</small></span><span className="rd" /></button>}
        {pago === "efectivo" && (() => {
          const billetes = [5, 10, 20, 50].filter((b) => b > total).slice(0, 3);
          const con = Number(String(pagaCon).replace(",", "."));
          const vuelta = pagaModo !== "justo" && con >= total ? con - total : null;
          return (
            <div ref={efectivoRef} className={`pd-efectivo${error && !pagaModo ? " mal" : ""}`}>
              <b>¿Cómo vas a pagar?</b>
              <p>💡 Si puedes, <b>paga el importe justo</b>: el repartidor no tiene que llevar cambio y llega antes.</p>
              <div className="pd-billetes">
                <button className={pagaModo === "justo" ? "on" : ""} onClick={() => { setPagaModo("justo"); setPagaCon(""); }}>👌 Justo<small>{eur(total)}</small></button>
                {billetes.map((b) => (
                  <button key={b} className={pagaModo === "billete" && con === b ? "on" : ""} onClick={() => { setPagaModo("billete"); setPagaCon(String(b)); }}>💶 {b} €<small>billete</small></button>
                ))}
                <button className={pagaModo === "otro" ? "on" : ""} onClick={() => { setPagaModo("otro"); setPagaCon(""); }}>✏️ Otro<small>importe</small></button>
              </div>
              {pagaModo === "otro" && (
                <label className="pd-campo"><small>¿Con cuánto pagas?</small>
                  <input autoFocus inputMode="decimal" value={pagaCon} onChange={(e) => setPagaCon(e.target.value)} placeholder="Ej. 30" />
                </label>
              )}
              {vuelta != null && vuelta > 0.004 && <div className="pd-vuelta">El repartidor te llevará <b>{eur(vuelta)}</b> de cambio</div>}
              {pagaModo === "justo" && <div className="pd-vuelta">¡Gracias! Ten preparados <b>{eur(total)}</b>{hayPeso ? " (puede variar unos céntimos por lo que pese)" : ""}</div>}
            </div>
          );
        })()}
        {t.pagos.includes("tarjeta") && <button className={`pd-pago${pago === "tarjeta" ? " on" : ""}`} onClick={() => setPago("tarjeta")}><span className="ic">💳</span><span>Tarjeta o móvil<small>Con el datáfono en la puerta</small></span><span className="rd" /></button>}
        {t.pagos.includes("bizum") && <button className={`pd-pago${pago === "bizum" ? " on" : ""}`} onClick={() => setPago("bizum")}><span className="ic">📱</span><span>Bizum<small>Al recibirlo, al número de la tienda</small></span><span className="rd" /></button>}
      </div>

      <div className="pd-caja">
        <h4>Tus datos</h4>
        <label className="pd-campo"><small>Nombre</small><input value={f.nombre} onChange={(e) => cambiarF("nombre", e.target.value)} autoComplete="name" maxLength={80} placeholder="Ana" /></label>
        <label className="pd-campo"><small>Teléfono (te llamamos si hace falta)</small><input type="tel" value={f.telefono} onChange={(e) => cambiarF("telefono", e.target.value)} autoComplete="tel" maxLength={20} placeholder="600 000 000" /></label>
        <div className="pd-trampa" aria-hidden="true"><input ref={trampa} tabIndex={-1} autoComplete="off" name="web" /></div>
      </div>

      <div className="pd-caja pd-res">
        <div><span>Productos</span><span>{eur(subtotal)}</span></div>
        {entrega === "domicilio" && <div><span>Envío</span><span>{envio > 0 ? eur(envio) : "Gratis"}</span></div>}
        <div className="tot"><span>Total{hayPeso ? " aprox." : ""}</span><span>{eur(total)}</span></div>
      </div>
      {error && <div className="pd-err">{error}</div>}
      {!t.abierto && <div className="pd-err">La tienda no está cogiendo pedidos ahora mismo.</div>}
      <button className="pd-boton" onClick={enviar} disabled={enviando || !t.abierto}>{enviando ? "Enviando…" : `Enviar pedido · ${eur(total)}`}</button>
      <p className="pd-nota">Solo usamos tu nombre, teléfono y dirección para este pedido; la tienda los borra a los 30 días. Tus datos se recuerdan en este móvil para la próxima vez.</p>
    </div></div>
  );
}
