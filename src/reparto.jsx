// «Pedidos a domicilio»: la app del repartidor, central.firztnet.es/reparto (se instala en el móvil como una app).
// · Alta: la tienda le enseña un QR (Configuración → Pedidos → Repartidores) y su móvil queda dado de alta.
// · Escanea la etiqueta QR de cada bolsa: el pedido pasa a «Mis repartos» (puede llevar varios a la vez).
// · «Cómo llegar» abre el GPS del móvil; con «En servicio» ve a qué distancia está de cada parada.
// · En la puerta marca «Entregado y cobrado» y la tienda lo ve al instante en su punto de venta.
import React, { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import "./pedir.css";

const API_BASE = import.meta.env.VITE_API_BASE || "https://firztnet-backend-production.up.railway.app/api";
const API = `${API_BASE}/central/pos/entrada/pedidos/reparto`;
const LLAVE = "fz-reparto-llave";

let altaPedida = null;

export const esReparto = (path = window.location.pathname) => path.replace(/\/+$/, "") === "/reparto";

const eur = (n) => (Number(n) || 0).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
const num = (n) => `#${String(n).padStart(4, "0")}`;
const PAGOS = { efectivo: "💶 Efectivo", tarjeta: "💳 Tarjeta", bizum: "📱 Bizum" };
const MOTIVOS = ["No hay nadie en casa", "No coge el teléfono", "La dirección no existe o está mal", "No quiere el pedido", "No puede pagar"];

function distancia(a, b) {
  if (!a || !b || a.lat == null || b.lat == null) return null;
  const R = 6371000, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const distTxt = (m) => (m == null ? "" : m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toLocaleString("es-ES", { maximumFractionDigits: 1 })} km`);
const andando = (m) => (m == null ? "" : `${Math.max(1, Math.round(m / 75))} min andando`);

function destino(p, localidad) {
  if (p.lat != null && p.lng != null) return `${p.lat},${p.lng}`;
  return `${p.calle} ${p.portal}${localidad ? `, ${localidad}` : ""}`;
}
const enlaceGps = (p, localidad) => `https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=${encodeURIComponent(destino(p, localidad))}`;
function enlaceRuta(paradas, localidad) {
  if (!paradas.length) return null;
  const ult = paradas[paradas.length - 1];
  const medio = paradas.slice(0, -1).map((p) => destino(p, localidad)).join("|");
  return `https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=${encodeURIComponent(destino(ult, localidad))}${medio ? `&waypoints=${encodeURIComponent(medio)}` : ""}`;
}

async function api(ruta, cuerpo, llave) {
  let r;
  try {
    r = await fetch(`${API}${ruta}`, { method: "POST", headers: { "Content-Type": "application/json", ...(llave ? { "X-Reparto": llave } : {}) }, body: JSON.stringify(cuerpo || {}) });
  } catch {
    const e = new Error("Sin conexión. Se reintentará solo."); e.red = true; throw e;
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || "Algo ha fallado"); e.baja = j.baja; throw e; }
  return j;
}

function b64aBytes(b64) {
  const s = (b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}

function useManifiesto() {
  useEffect(() => {
    document.title = "Reparto · Firztnet";
    const l = document.createElement("link"); l.rel = "manifest"; l.href = "/reparto.webmanifest"; document.head.appendChild(l);
    const m = document.createElement("meta"); m.name = "theme-color"; m.content = "#0f172a"; document.head.appendChild(m);
    return () => { l.remove(); m.remove(); };
  }, []);
}

// ------------------------------------------------------------------ escáner de QR con la cámara

function Escaner({ alLeer, cerrar }) {
  const video = useRef(null);
  const [error, setError] = useState("");
  const [manual, setManual] = useState(false);
  const [n, setN] = useState("");
  const [cod, setCod] = useState("");
  useEffect(() => {
    let parar = false, flujo = null, raf = 0;
    const lienzo = document.createElement("canvas");
    const ctx = lienzo.getContext("2d", { willReadFrequently: true });
    const detector = "BarcodeDetector" in window ? new window.BarcodeDetector({ formats: ["qr_code"] }) : null;
    let ocupado = false;
    const mirar = async () => {
      if (parar) return;
      const v = video.current;
      if (v && v.readyState >= 2 && !ocupado) {
        ocupado = true;
        try {
          let texto = null;
          if (detector) {
            const r = await detector.detect(v).catch(() => []);
            texto = r[0]?.rawValue || null;
          } else {
            const w = 480, h = Math.round((v.videoHeight / v.videoWidth) * 480) || 480;
            lienzo.width = w; lienzo.height = h;
            ctx.drawImage(v, 0, 0, w, h);
            const img = ctx.getImageData(0, 0, w, h);
            texto = jsQR(img.data, w, h, { inversionAttempts: "dontInvert" })?.data || null;
          }
          if (texto && !parar) { parar = true; if (navigator.vibrate) navigator.vibrate(80); alLeer({ qr: texto }); return; }
        } finally { ocupado = false; }
      }
      raf = requestAnimationFrame(mirar);
    };
    (async () => {
      try {
        flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        if (parar) { flujo.getTracks().forEach((t) => t.stop()); return; }
        video.current.srcObject = flujo;
        await video.current.play().catch(() => {});
        mirar();
      } catch {
        setError("No se puede abrir la cámara. Dale permiso en el navegador o escribe el número y el código de la etiqueta.");
        setManual(true);
      }
    })();
    return () => { parar = true; cancelAnimationFrame(raf); if (flujo) flujo.getTracks().forEach((t) => t.stop()); };
  }, [alLeer]);
  return (
    <div className="rp-velo" onClick={cerrar}>
      <div className="rp-hoja" onClick={(e) => e.stopPropagation()}>
        <h3>Escanea la etiqueta de la bolsa<button onClick={cerrar} aria-label="Cerrar">✕</button></h3>
        {!error && <div className="rp-camara"><video ref={video} playsInline muted /><div className="marco" /><div className="linea" /><p>Apunta al QR de la etiqueta</p></div>}
        {error && <div className="rp-ok mal" style={{ margin: "0 14px 12px" }}><span>📷</span>{error}</div>}
        {!manual ? (
          <button className="pd-boton sec" onClick={() => setManual(true)}>⌨️ No lee: escribir el código</button>
        ) : (
          <div className="pd-caja">
            <h4>Debajo del QR de la etiqueta</h4>
            <div className="pd-fila dos">
              <label className="pd-campo"><small>Pedido nº</small><input inputMode="numeric" value={n} onChange={(e) => setN(e.target.value.replace(/\D/g, ""))} placeholder="147" /></label>
              <label className="pd-campo"><small>Código</small><input value={cod} onChange={(e) => setCod(e.target.value.toUpperCase())} placeholder="K7PX" maxLength={8} /></label>
            </div>
            <button className="pd-boton" style={{ width: "100%", margin: 0 }} disabled={!n || cod.length < 4} onClick={() => alLeer({ numero: n, codigo: cod })}>Añadir a mis repartos</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ entregar

function Entregar({ p, cerrar, hecho, llave, pos }) {
  const [modo, setModo] = useState("cobrar");
  const [pago, setPago] = useState(p.pago || "efectivo");
  const [motivo, setMotivo] = useState("");
  const [otro, setOtro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const cambio = pago === "efectivo" && p.paga_con ? p.paga_con - p.total : null;
  const enviar = async (cuerpo) => {
    setEnviando(true); setError("");
    try { await api("/entregar", { id: p.id, lat: pos?.lat, lng: pos?.lng, ...cuerpo }, llave); hecho(cuerpo.accion === "incidencia" ? "incidencia" : "entregado"); }
    catch (e) { setError(e.message); setEnviando(false); }
  };
  return (
    <div className="rp-velo" onClick={cerrar}>
      <div className="rp-hoja" onClick={(e) => e.stopPropagation()}>
        <h3>Pedido {num(p.numero)}<button onClick={cerrar} aria-label="Cerrar">✕</button></h3>
        {modo === "cobrar" ? (
          <>
            <div className="rp-total"><small>A cobrar</small><b>{eur(p.total)}</b>{cambio > 0 && <span>Paga con {eur(p.paga_con)} → devuelves {eur(cambio)}</span>}</div>
            <div className="pd-caja">
              <h4>¿Cómo ha pagado?</h4>
              {Object.entries(PAGOS).map(([k, t]) => (
                <button key={k} className={`pd-pago${pago === k ? " on" : ""}`} onClick={() => setPago(k)}><span className="ic">{t.split(" ")[0]}</span><span>{t.split(" ").slice(1).join(" ")}{k === p.pago && <small>Lo que eligió al pedir</small>}</span><span className="rd" /></button>
              ))}
            </div>
            {error && <div className="pd-err">{error}</div>}
            <button className="pd-boton" disabled={enviando} onClick={() => enviar({ accion: "entregado", pago })}>{enviando ? "Guardando…" : "✅ Entregado y cobrado"}</button>
            <button className="pd-boton sec" onClick={() => setModo("problema")}>⚠️ No he podido entregarlo</button>
          </>
        ) : (
          <>
            <div className="rp-motivos">
              {MOTIVOS.map((m) => <button key={m} className={motivo === m ? "on" : ""} onClick={() => setMotivo(m)}>{m}</button>)}
              <button className={motivo === "otro" ? "on" : ""} onClick={() => setMotivo("otro")}>Otra cosa…</button>
            </div>
            {motivo === "otro" && <label className="pd-campo" style={{ margin: "0 14px 10px" }}><small>Cuéntalo</small><input value={otro} onChange={(e) => setOtro(e.target.value)} maxLength={200} /></label>}
            <p className="pd-nota">Vuelve con la bolsa a la tienda. Allí verán el aviso y podrán sacarlo otra vez.</p>
            {error && <div className="pd-err">{error}</div>}
            <button className="pd-boton" style={{ background: "#b91c1c" }} disabled={enviando || !motivo || (motivo === "otro" && otro.trim().length < 3)}
              onClick={() => enviar({ accion: "incidencia", motivo: motivo === "otro" ? otro : motivo })}>{enviando ? "Guardando…" : "Avisar a la tienda"}</button>
            <button className="pd-boton sec" onClick={() => setModo("cobrar")}>← Volver</button>
          </>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ la app

export default function Reparto() {
  useManifiesto();
  const [llave, setLlave] = useState(() => { try { return localStorage.getItem(LLAVE) || ""; } catch { return ""; } });
  const [estado, setEstado] = useState(null);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState(null);
  const [escaneando, setEscaneando] = useState(false);
  const [entregando, setEntregando] = useState(null);
  const [mapa, setMapa] = useState(null);
  const [pos, setPos] = useState(null);
  const [alta, setAlta] = useState("");
  const posRef = useRef(null);
  const qs = new URLSearchParams(window.location.search);

  const guardarLlave = (v) => { try { if (v) localStorage.setItem(LLAVE, v); else localStorage.removeItem(LLAVE); } catch { /* sin almacenamiento */ } setLlave(v); };
  const mostrar = (texto, mal = false) => { setAviso({ texto, mal }); setTimeout(() => setAviso(null), 5000); };

  // Alta con el QR de la tienda (/reparto?alta=…). Una sola vez aunque React monte la pantalla dos veces.
  useEffect(() => {
    const codigo = qs.get("alta");
    if (!codigo || altaPedida === codigo) return;
    altaPedida = codigo;
    window.history.replaceState(null, "", "/reparto" + (qs.get("p") ? `?p=${qs.get("p")}` : ""));
    setAlta("Dando de alta este móvil…");
    api("/alta", { codigo }).then((j) => { guardarLlave(j.token); setAlta(""); mostrar(`¡Hola, ${j.nombre}! Ya puedes repartir para ${j.negocio}.`); })
      .catch((e) => setAlta(e.message));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refrescar = useCallback(async (extra) => {
    if (!llave) return;
    try {
      const j = await api("/yo", { ...(posRef.current || {}), ...(extra || {}) }, llave);
      setEstado(j); setError("");
    } catch (e) {
      if (e.baja) { guardarLlave(""); setEstado(null); setAlta(e.message); }
      else setError(e.message);
    }
  }, [llave]);

  useEffect(() => { refrescar(); const t = setInterval(() => { if (!document.hidden) refrescar(); }, 10000); return () => clearInterval(t); }, [refrescar]);
  useEffect(() => { const f = () => { if (!document.hidden) refrescar(); }; document.addEventListener("visibilitychange", f); return () => document.removeEventListener("visibilitychange", f); }, [refrescar]);

  // GPS mientras está «En servicio»
  const enServicio = !!estado?.servicio;
  useEffect(() => {
    if (!enServicio || !navigator.geolocation) return undefined;
    const id = navigator.geolocation.watchPosition(
      (p) => { const v = { lat: p.coords.latitude, lng: p.coords.longitude }; posRef.current = v; setPos(v); },
      () => {}, { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 });
    return () => navigator.geolocation.clearWatch(id);
  }, [enServicio]);

  // Etiqueta escaneada con la cámara normal del móvil (/reparto?p=…): se añade sola
  const coger = useCallback(async (dato) => {
    setEscaneando(false);
    try {
      const j = await api("/coger", dato, llave);
      mostrar(j.ya_lo_tenias ? `${num(j.pedido.numero)} ya estaba en tus repartos` : `${num(j.pedido.numero)} añadido a tus repartos · ${j.pedido.direccion}`);
      refrescar();
    } catch (e) { mostrar(e.message, true); }
  }, [llave, refrescar]);
  useEffect(() => {
    const p = qs.get("p");
    if (p && llave && !qs.get("alta")) { window.history.replaceState(null, "", "/reparto"); coger({ qr: p }); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [llave]);

  const servicio = (v) => {
    if (v && navigator.geolocation) navigator.geolocation.getCurrentPosition((p) => { posRef.current = { lat: p.coords.latitude, lng: p.coords.longitude }; setPos(posRef.current); refrescar({ servicio: true }); }, () => refrescar({ servicio: true }));
    else { posRef.current = null; setPos(null); refrescar({ servicio: v }); }
  };

  const soltar = async (p) => {
    if (!window.confirm(`¿Quitar ${num(p.numero)} de tus repartos? Volverá a la tienda como pendiente de salir.`)) return;
    try { await api("/soltar", { id: p.id }, llave); refrescar(); } catch (e) { mostrar(e.message, true); }
  };

  const activarAvisos = async () => {
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        mostrar(/iphone|ipad/i.test(navigator.userAgent) ? "En iPhone: primero «Compartir → Añadir a pantalla de inicio» y abre la app desde ahí." : "Este navegador no permite avisos. Prueba con Chrome.", true);
        return;
      }
      const permiso = await Notification.requestPermission();
      if (permiso !== "granted") { mostrar("Sin permiso no te podemos avisar. Puedes darlo en los ajustes del navegador.", true); return; }
      const reg = await navigator.serviceWorker.register("/sw-reparto.js", { scope: "/reparto" });
      await navigator.serviceWorker.ready;
      let sus = await reg.pushManager.getSubscription();
      if (!sus) sus = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64aBytes(estado.vapid) });
      const j = await api("/avisos", { activar: true, probar: true, suscripcion: sus.toJSON() }, llave);
      mostrar(j.aviso_prueba ? `Activado, pero el aviso de prueba falló: ${j.aviso_prueba}` : "🔔 Avisos activados en este móvil");
      refrescar();
    } catch (e) { mostrar(`No se pudieron activar los avisos: ${e.message}`, true); }
  };
  const quitarAvisos = async () => {
    try {
      const reg = await navigator.serviceWorker?.getRegistration("/reparto");
      const sus = await reg?.pushManager.getSubscription();
      if (sus) await sus.unsubscribe();
    } catch { /* da igual */ }
    await api("/avisos", { activar: false }, llave).catch(() => {});
    refrescar();
  };

  if (!llave) {
    return (
      <div className="pd rp"><div className="rp-bienvenida">
        <div className="ic">🛵</div>
        <h2>App de reparto</h2>
        {alta ? <div className="rp-ok mal" style={{ margin: "0 0 14px" }}><span>⚠️</span>{alta}</div> : null}
        <p>Para empezar, este móvil tiene que darse de alta en la tienda:</p>
        <ol>
          <li>En el ordenador de la tienda: <b>Pedidos → Repartidores → Añadir</b>.</li>
          <li>Escanea con la cámara de este móvil el QR que sale en la pantalla.</li>
          <li>Se abre esta app con tu nombre. ¡Listo!</li>
        </ol>
        <p style={{ fontSize: 13 }}>Consejo: luego añádela a la pantalla de inicio (menú del navegador → «Añadir a pantalla de inicio») para abrirla como una app.</p>
      </div></div>
    );
  }
  if (!estado) return <div className="pd rp pd-cargando">{alta || error || "Cargando tus repartos…"}</div>;

  const mios = [...estado.mios].map((p) => ({ ...p, d: distancia(pos, p) }))
    .sort((a, b) => (a.franja || "").localeCompare(b.franja || "") || (a.d ?? 1e9) - (b.d ?? 1e9));
  const efectivo = estado.hoy.filter((x) => x.pago === "efectivo").reduce((s, x) => s + x.total, 0);
  const tarjeta = estado.hoy.filter((x) => x.pago !== "efectivo").reduce((s, x) => s + x.total, 0);
  const ruta = enlaceRuta(mios, estado.localidad);
  return (
    <div className="pd rp"><div className="pd-cont">
      <div className="rp-cab">
        <span className="av">{(estado.nombre || "?")[0].toUpperCase()}</span>
        <span><b>{estado.nombre}</b><small>{estado.negocio}</small></span>
        <button className={`rp-serv${enServicio ? " on" : ""}`} onClick={() => servicio(!enServicio)}>{enServicio ? "● En servicio" : "○ Fuera de servicio"}</button>
      </div>
      {error && <div className="rp-ok mal" style={{ marginTop: 10 }}><span>📶</span>{error}</div>}
      <button className="rp-escanear" onClick={() => setEscaneando(true)}><span>📷</span>Escanear etiqueta</button>
      {aviso && <div className={`rp-ok${aviso.mal ? " mal" : ""}`}><span>{aviso.mal ? "⚠️" : "✅"}</span>{aviso.texto}</div>}
      {estado.avisos
        ? <div className="rp-avisos on">🔔 Te avisamos de cada pedido nuevo<button onClick={quitarAvisos}>Quitar</button></div>
        : <div className="rp-avisos">🔔 ¿Aviso en el móvil cuando entre un pedido?<button onClick={activarAvisos}>Activar</button></div>}
      {estado.nuevos > 0 && <div className="rp-avisos" style={{ background: "#fffbeb", borderColor: "#fde68a", color: "#78350f" }}>🛎️ {estado.nuevos} pedido{estado.nuevos > 1 ? "s" : ""} nuevo{estado.nuevos > 1 ? "s" : ""} esperando en la tienda</div>}

      <div className="rp-tit">Mis repartos ({mios.length}){ruta && mios.length > 1 && <a href={ruta} target="_blank" rel="noreferrer">🧭 Ruta completa</a>}</div>
      {mios.length === 0 && <div className="pd-vacio">No llevas ningún pedido. Escanea la etiqueta de la bolsa para añadirlo.</div>}
      {mios.map((p, i) => {
        const cambio = p.pago === "efectivo" && p.paga_con ? p.paga_con - p.total : null;
        return (
          <div key={p.id} className="rp-ped">
            <div className="top">
              <span className="n" style={i % 2 ? { background: "var(--acento)" } : undefined}>{i + 1}</span>
              <div className="dir"><b>{p.calle} {p.portal}</b><small>{num(p.numero)} · {p.nombre}{p.franja ? ` · ${p.franja.replace("-", "–")}` : ""}</small></div>
              {p.d != null && <div className="dist">{distTxt(p.d)}<small>{andando(p.d)}</small></div>}
            </div>
            {p.vivienda === "piso" && <div className="rp-puerta"><i>PORTAL<b>{p.portal}</b></i>{p.escalera && <i>ESC.<b>{p.escalera}</b></i>}<i>PLANTA<b>{(p.planta || "").replace(".ª", "")}</b></i><i>PUERTA<b>{p.puerta}</b></i></div>}
            {p.vivienda === "bajo" && <div className="rp-puerta"><i>PORTAL<b>{p.portal}</b></i><i>BAJO<b>{p.puerta}</b></i></div>}
            <div className="rp-etq">
              {p.vivienda === "calle" && <span>🏠 Puerta a la calle</span>}
              {p.espera_portal && <span className="portal">🚪 Espera en el portal: llámale al llegar</span>}
              <span className="cobro">{PAGOS[p.pago] || p.pago} · {eur(p.total)}</span>
              {cambio > 0 && <span className="cobro">Paga con {eur(p.paga_con)} · cambio {eur(cambio)}</span>}
              <span>🛍️ {p.bultos} producto{p.bultos === 1 ? "" : "s"}</span>
            </div>
            {p.nota && <div className="rp-nota">📝 {p.nota}</div>}
            <div className="rp-bots">
              <a href={enlaceGps(p, estado.localidad)} target="_blank" rel="noreferrer">🧭 Cómo llegar</a>
              <a href={`tel:${p.telefono}`}>📞 Llamar</a>
              {p.lat != null ? <button onClick={() => setMapa(mapa === p.id ? null : p.id)}>🗺️ Mapa</button> : <button onClick={() => soltar(p)}>↩︎ Quitar</button>}
            </div>
            {mapa === p.id && p.lat != null && (
              <iframe title={`Mapa del pedido ${num(p.numero)}`} className="rp-mapa" loading="lazy"
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${p.lng - 0.004}%2C${p.lat - 0.0025}%2C${p.lng + 0.004}%2C${p.lat + 0.0025}&layer=mapnik&marker=${p.lat}%2C${p.lng}`} />
            )}
            <button className="rp-entregar" onClick={() => setEntregando(p)}>Entregar y cobrar · {eur(p.total)}</button>
          </div>
        );
      })}

      {estado.listos.length > 0 && <div className="rp-tit">Preparados en la tienda ({estado.listos.length})</div>}
      {estado.listos.map((p) => (
        <div key={p.id} className="rp-listo"><span><b>{num(p.numero)} · {p.direccion}</b><small>{p.franja ? `Entrega ${p.franja.replace("-", "–")}` : ""}</small></span><span style={{ fontSize: 20 }}>📦</span></div>
      ))}

      <div className="rp-tit">Hoy</div>
      <div className="rp-hoy">
        <div className="fl"><span>Entregados</span><b>{estado.hoy.length}</b></div>
        <div className="fl"><span>💶 Efectivo que llevas encima</span><b>{eur(efectivo)}</b></div>
        <div className="fl"><span>💳 Tarjeta y Bizum</span><b>{eur(tarjeta)}</b></div>
        <div className="fl gr"><span>Total cobrado</span><b>{eur(efectivo + tarjeta)}</b></div>
        <div style={{ fontSize: 12, color: "#64748b", marginTop: 6 }}>Al volver, entrega el efectivo en la caja: allí lo marcan como recibido.</div>
      </div>
      <div className="pd-pie">Firztnet · App de reparto · <button style={{ border: 0, background: "none", color: "#64748b", textDecoration: "underline", fontSize: 11.5 }}
        onClick={() => { if (window.confirm("¿Dar de baja este móvil? Para volver a repartir necesitarás un QR nuevo de la tienda.")) { guardarLlave(""); setEstado(null); } }}>Cerrar sesión en este móvil</button></div>

      {escaneando && <Escaner alLeer={coger} cerrar={() => setEscaneando(false)} />}
      {entregando && <Entregar p={entregando} llave={llave} pos={pos} cerrar={() => setEntregando(null)}
        hecho={(r) => { setEntregando(null); mostrar(r === "entregado" ? `${num(entregando.numero)} entregado y cobrado. La tienda ya lo tiene.` : `Aviso enviado a la tienda (${num(entregando.numero)})`); refrescar(); }} />}
    </div></div>
  );
}
