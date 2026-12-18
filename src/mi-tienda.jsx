// «Ventas en el móvil» (extra del punto de venta): la página del titular, central.firztnet.es/mi-tienda?t=<enlace privado>.
// No hay usuario ni contraseña: el enlace largo es la llave (se cambia desde la Configuración del POS).
// Los datos los manda la tienda en su parte (cada 10 min y al cerrar caja). Nunca hay datos de sus clientes.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./mi-tienda.css";

const API_BASE = import.meta.env.VITE_API_BASE || "https://firztnet-backend-production.up.railway.app/api";
const DIAS_SEM = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

export const esMiTienda = (path = window.location.pathname) => path.replace(/\/+$/, "") === "/mi-tienda";

const eur = (n, dec = 2) => (Number(n) || 0).toLocaleString("es-ES", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + " €";
const eur0 = (n) => eur(n, Math.abs(n) >= 1000 ? 0 : 2);
const fechaD = (iso) => new Date(iso + "T12:00:00");
const nombreDia = (iso, hoyIso) => {
  if (iso === hoyIso) return "Hoy";
  const d = fechaD(iso), h = fechaD(hoyIso);
  const dif = Math.round((h - d) / 86400000);
  if (dif === 1) return "Ayer";
  return `${DIAS_SEM[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`;
};
const hace = (iso, ahora) => {
  if (!iso) return "sin datos todavía";
  const seg = Math.max(0, Math.round((new Date(ahora) - new Date(iso)) / 1000));
  if (seg < 10) return "ahora mismo";
  if (seg < 60) return `hace ${seg} s`;
  const min = Math.round(seg / 60);
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h ${min % 60 ? (min % 60) + " min" : ""}`.trim();
  return `hace ${Math.floor(h / 24)} días`;
};
const DESCONECTADA_MS = 25 * 60000;   // la tienda informa al menos cada 10 min (y tras cada venta): más de 25 min sin nada = apagada o sin internet
const horaDe = (iso) => new Date(iso).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
const pct = (a, b) => (b > 0 ? Math.round(((a - b) / b) * 100) : null);
const sumar = (filas) => filas.reduce((s, d) => ({ vendido: s.vendido + d[1], ganancia: s.ganancia + d[2], ventas: s.ventas + d[3], efectivo: s.efectivo + d[4], tarjeta: s.tarjeta + d[5] }),
  { vendido: 0, ganancia: 0, ventas: 0, efectivo: 0, tarjeta: 0 });

function Comparacion({ actual, antes, texto }) {
  const p = pct(actual, antes);
  if (p === null) return <span className="mt-cmp mt-cmp-n">{texto}: sin ventas</span>;
  const cls = p > 2 ? "mt-cmp-up" : p < -2 ? "mt-cmp-down" : "mt-cmp-n";
  return <span className={`mt-cmp ${cls}`}>{p > 0 ? "▲" : p < 0 ? "▼" : "="} {Math.abs(p)} % {texto} <small>({eur0(antes)})</small></span>;
}

function GraficoHoras({ hoy, ayer }) {
  const mapa = (l) => Object.fromEntries((l || []).map(([h, t]) => [h, t]));
  const a = mapa(hoy), b = mapa(ayer);
  const horas = [...Object.keys(a), ...Object.keys(b)].map(Number);
  if (!horas.length) return <p className="mt-vacio">Todavía no hay ventas hoy.</p>;
  const desde = Math.min(8, ...horas), hasta = Math.max(21, ...horas);
  const lista = []; for (let h = desde; h <= hasta; h++) lista.push(h);
  const max = Math.max(1, ...lista.map((h) => Math.max(a[h] || 0, b[h] || 0)));
  const ahora = new Date().getHours();
  return (
    <div className="mt-horas">
      {lista.map((h) => (
        <div key={h} className={`mt-hora${h === ahora ? " mt-hora-ya" : ""}`} title={`${h}:00 · hoy ${eur(a[h] || 0)} · ayer ${eur(b[h] || 0)}`}>
          <div className="mt-hora-barras">
            <i className="mt-b-ayer" style={{ height: `${((b[h] || 0) / max) * 100}%` }} />
            <i className="mt-b-hoy" style={{ height: `${((a[h] || 0) / max) * 100}%` }} />
          </div>
          <span>{h}</span>
        </div>
      ))}
    </div>
  );
}

function GraficoDias({ dias, elegido, onElegir }) {
  const max = Math.max(1, ...dias.map((d) => d[1]));
  const compacto = dias.length > 16;   // en «Mes» solo se rotulan los lunes
  return (
    <div className={`mt-dias${compacto ? " mt-dias-compacto" : ""}`}>
      {dias.map((d) => {
        const f = fechaD(d[0]);
        const finde = f.getDay() === 0 || f.getDay() === 6;
        return (
          <button key={d[0]} type="button" className={`mt-dia${d[0] === elegido ? " on" : ""}${finde ? " finde" : ""}`} onClick={() => onElegir(d[0])}
            title={`${nombreDia(d[0], dias[dias.length - 1][0])}: ${eur(d[1])}`}>
            <div className="mt-dia-barra"><i style={{ height: `${(d[1] / max) * 100}%` }} /><b style={{ height: `${(Math.max(0, d[2]) / max) * 100}%` }} /></div>
            <span>{compacto ? (f.getDay() === 1 ? "L" : "") : "DLMXJVS"[f.getDay()]}</span>
            <small>{compacto && f.getDay() !== 1 && d[0] !== elegido ? "" : f.getDate()}</small>
          </button>
        );
      })}
    </div>
  );
}

function Top({ filas }) {
  if (!filas?.length) return <p className="mt-vacio">Sin ventas en este periodo.</p>;
  const max = Math.max(...filas.map((f) => f[3]), 1);
  return (
    <ol className="mt-top">
      {filas.map(([nombre, cant, unidad, vendido, ganancia], i) => (
        <li key={i}>
          <span className="mt-top-n">{i + 1}</span>
          <div className="mt-top-cuerpo">
            <div className="mt-top-fila"><b>{nombre}</b><em>{eur(vendido)}</em></div>
            <div className="mt-top-barra"><i style={{ width: `${(vendido / max) * 100}%` }} /></div>
            <small>{Number(cant).toLocaleString("es-ES", { maximumFractionDigits: 3 })} {unidad === "kg" ? "kg" : "uds."} · ganancia {eur(ganancia)}</small>
          </div>
        </li>
      ))}
    </ol>
  );
}

export default function MiTienda() {
  const token = new URLSearchParams(window.location.search).get("t") || "";
  const [r, setR] = useState(null);
  const [error, setError] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [tema, setTema] = useState(() => localStorage.getItem("mt-tema") || (window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "oscuro" : "claro"));
  const [vista, setVista] = useState("dia");        // dia | semana | mes
  const [dia, setDia] = useState(null);
  const [topDe, setTopDe] = useState("hoy");

  const ultimo = useRef(null);   // «recibido» de lo que ya tenemos: Central solo manda datos si hay algo nuevo
  const cargar = useCallback(async () => {
    if (!token) { setError("Falta el enlace. Ábrelo desde el código QR de la Configuración de tu punto de venta."); setCargando(false); return; }
    try {
      const desde = ultimo.current ? `?desde=${encodeURIComponent(ultimo.current)}` : "";
      const res = await fetch(`${API_BASE}/central/pos/entrada/movil/${encodeURIComponent(token)}${desde}`);
      const j = await res.json().catch(() => ({}));
      if (!res.ok) { setError(j.error || "No se pudo abrir"); setR(null); ultimo.current = null; }
      else if (j.sin_cambios) { setR((x) => (x ? { ...x, ahora: j.ahora } : x)); setError(null); }   // nada nuevo: pocos bytes
      else { setR(j); setError(null); ultimo.current = j.recibido || null; }
    } catch {
      setError("Sin conexión. Se volverá a intentar solo.");
    } finally { setCargando(false); }
  }, [token]);

  // Casi en directo: cada 30 s, solo con la página a la vista (con la pantalla apagada no gasta nada)
  useEffect(() => {
    cargar();
    const t = setInterval(() => { if (!document.hidden) cargar(); }, 30000);
    const alVolver = () => { if (!document.hidden) cargar(); };
    document.addEventListener("visibilitychange", alVolver);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", alVolver); };
  }, [cargar]);
  useEffect(() => { localStorage.setItem("mt-tema", tema); document.documentElement.style.colorScheme = tema === "oscuro" ? "dark" : "light"; }, [tema]);
  useEffect(() => { document.title = r?.negocio ? `${r.negocio} · Ventas` : "Mis ventas · Firztnet"; }, [r?.negocio]);

  const d = r?.datos;
  const dias = d?.dias || [];
  const hoyIso = dias.length ? dias[dias.length - 1][0] : null;
  const elegido = dia && dias.some((x) => x[0] === dia) ? dia : hoyIso;

  const bloque = useMemo(() => {
    if (!dias.length) return null;
    const i = dias.findIndex((x) => x[0] === elegido);
    if (vista === "dia") {
      const x = dias[i];
      const semanaPasada = dias[i - 7];
      return { titulo: nombreDia(elegido, hoyIso), vendido: x[1], ganancia: x[2], ventas: x[3], efectivo: x[4], tarjeta: x[5],
        antes: elegido === hoyIso ? d.ayer_a_esta_hora?.[0] : dias[i - 1]?.[1], antesTexto: elegido === hoyIso ? "que ayer a esta hora" : "que el día anterior",
        semana: semanaPasada?.[1], semanaTexto: `que el ${DIAS_SEM[fechaD(elegido).getDay()]} pasado` };
    }
    const n = vista === "semana" ? 7 : 30;
    const act = dias.slice(Math.max(0, i - n + 1), i + 1), prev = dias.slice(Math.max(0, i - 2 * n + 1), Math.max(0, i - n + 1));
    const s = sumar(act), p = sumar(prev);
    return { titulo: vista === "semana" ? "Últimos 7 días" : "Últimos 30 días", sub: `del ${fechaD(act[0][0]).getDate()} de ${MESES[fechaD(act[0][0]).getMonth()]} ${["Hoy", "Ayer"].includes(nombreDia(elegido, hoyIso)) ? "a " + nombreDia(elegido, hoyIso).toLowerCase() : "al " + nombreDia(elegido, hoyIso)}`,
      ...s, antes: prev.length === n ? p.vendido : null, antesTexto: vista === "semana" ? "que los 7 días anteriores" : "que los 30 días anteriores" };
  }, [dias, elegido, vista, hoyIso, d]);

  const avisos = useMemo(() => {
    if (!d) return [];
    const l = [];
    const ult = (d.cierres || [])[0];
    if (ult && Math.abs(ult[3] || 0) >= 0.5) l.push({ t: ult[3] < 0 ? "mal" : "ojo", txt: `El último cierre de caja no cuadró: ${ult[3] < 0 ? "faltaron" : "sobraron"} ${eur(Math.abs(ult[3]))}.` });
    if (d.caja?.abierta && d.caja.desde && new Date(d.caja.desde.replace(" ", "T")) < new Date(Date.now() - 26 * 3600000))
      l.push({ t: "ojo", txt: "La caja lleva abierta más de un día sin hacer el corte." });
    if (d.ultima_venta && hoyIso && d.ultima_venta.slice(0, 10) === hoyIso) {
      const min = Math.round((new Date(d.generado) - new Date(d.ultima_venta.replace(" ", "T"))) / 60000);
      const h = new Date(d.generado).getHours();
      if (min >= 90 && h >= 9 && h < 21) l.push({ t: "info", txt: `Llevan ${Math.floor(min / 60)} h ${min % 60} min sin vender nada.` });
    }
    if (r?.recibido && new Date(r.ahora) - new Date(r.recibido) > DESCONECTADA_MS)
      l.push({ t: "ojo", txt: `La tienda está desconectada desde las ${horaDe(r.recibido)} (${hace(r.recibido, r.ahora)}): el ordenador está apagado o sin internet. Ves las últimas ventas que llegaron; cuando se conecte se pone al día solo.` });
    if (d.sin_coste_hoy > 0 && vista === "dia" && elegido === hoyIso) l.push({ t: "info", txt: `Hoy se vendieron ${eur(d.sin_coste_hoy)} de productos sin precio de coste: la ganancia real es algo menor.` });
    return l;
  }, [d, r, hoyIso, vista, elegido]);

  const cuerpo = () => {
    if (cargando) return <div className="mt-estado"><div className="mt-spin" />Cargando las ventas…</div>;
    if (error && !r) return <div className="mt-estado mt-estado-err"><b>No se puede mostrar</b><p>{error}</p></div>;
    if (!d) return <div className="mt-estado"><b>{r.negocio}</b><p>Activado. Las ventas aparecerán aquí en cuanto el ordenador de la tienda se conecte (cada 10 minutos).</p></div>;
    const margen = bloque.vendido > 0 ? Math.round((bloque.ganancia / bloque.vendido) * 100) : 0;
    const totPago = bloque.efectivo + bloque.tarjeta;
    const esHoy = vista === "dia" && elegido === hoyIso;
    return (
      <>
        <section className="mt-hero">
          <div className="mt-hero-top">
            <div>
              <h2>{bloque.titulo}</h2>
              {bloque.sub && <small>{bloque.sub}</small>}
            </div>
            {esHoy && (r?.recibido && new Date(r.ahora) - new Date(r.recibido) <= DESCONECTADA_MS
              ? <span className="mt-vivo"><i />en directo</span>
              : <span className="mt-vivo mt-vivo-off">sin conexión</span>)}
          </div>
          <div className="mt-grande">{eur(bloque.vendido)}</div>
          <div className="mt-grande-et">vendido{esHoy ? " hasta ahora" : ""}</div>
          <div className="mt-cmps">
            {bloque.antes != null && <Comparacion actual={bloque.vendido} antes={bloque.antes} texto={bloque.antesTexto} />}
            {vista === "dia" && bloque.semana != null && <Comparacion actual={bloque.vendido} antes={bloque.semana} texto={bloque.semanaTexto} />}
          </div>
          <div className="mt-kpis">
            <div><b className="mt-verde">{eur0(bloque.ganancia)}</b><span>ganancia {margen}%</span></div>
            <div><b>{bloque.ventas}</b><span>ventas</span></div>
            <div><b>{eur(bloque.ventas ? bloque.vendido / bloque.ventas : 0)}</b><span>ticket medio</span></div>
          </div>
          {totPago > 0 && (
            <div className="mt-pago">
              <div className="mt-pago-barra"><i style={{ width: `${(bloque.efectivo / totPago) * 100}%` }} /></div>
              <div className="mt-pago-et"><span>💶 Efectivo <b>{eur(bloque.efectivo)}</b></span><span>💳 Tarjeta <b>{eur(bloque.tarjeta)}</b></span></div>
            </div>
          )}
        </section>

        {avisos.length > 0 && (
          <section className="mt-avisos">
            {avisos.map((a, i) => <div key={i} className={`mt-aviso mt-aviso-${a.t}`}>{a.t === "mal" ? "⚠️" : a.t === "ojo" ? "🔔" : "ℹ️"} {a.txt}</div>)}
          </section>
        )}

        <section className="mt-tarjeta">
          <div className="mt-tar-cab"><h3>Día a día</h3><small>toca un día para verlo</small></div>
          <GraficoDias dias={dias.slice(-(vista === "mes" ? 30 : 14))} elegido={elegido} onElegir={(x) => { setDia(x); setVista("dia"); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
          <div className="mt-leyenda"><span><i className="mt-l-v" />vendido</span><span><i className="mt-l-g" />ganancia</span></div>
        </section>

        {esHoy && (
          <section className="mt-tarjeta">
            <div className="mt-tar-cab"><h3>Hoy por horas</h3><small>comparado con ayer</small></div>
            <GraficoHoras hoy={d.horas_hoy} ayer={d.horas_ayer} />
            <div className="mt-leyenda"><span><i className="mt-l-v" />hoy</span><span><i className="mt-l-a" />ayer</span></div>
          </section>
        )}

        <section className="mt-tarjeta">
          <div className="mt-tar-cab"><h3>💰 Caja</h3></div>
          {d.caja?.abierta ? (
            <div className="mt-caja">
              <div className="mt-caja-estado on">Abierta {d.caja.desde ? `desde las ${d.caja.desde.slice(11, 16)}` : ""}{d.caja.desde && d.caja.desde.slice(0, 10) !== hoyIso ? ` del ${fechaD(d.caja.desde.slice(0, 10)).getDate()}/${fechaD(d.caja.desde.slice(0, 10)).getMonth() + 1}` : ""}</div>
              <div className="mt-caja-num"><span>Debería haber en el cajón</span><b>{eur(d.caja.esperado)}</b></div>
              <div className="mt-caja-det"><span>Fondo inicial {eur(d.caja.inicial)}</span>{d.caja.entradas > 0 && <span>Entradas {eur(d.caja.entradas)}</span>}{d.caja.salidas > 0 && <span>Salidas {eur(d.caja.salidas)}</span>}</div>
            </div>
          ) : <div className="mt-caja"><div className="mt-caja-estado">Cerrada</div></div>}
          {(d.cierres || []).length > 0 && (
            <>
              <h4 className="mt-sub">Últimos cierres</h4>
              <ul className="mt-cierres">
                {d.cierres.slice(0, 6).map(([cuando, esperado, contado, dif], i) => {
                  const ok = Math.abs(dif || 0) < 0.5;
                  return (
                    <li key={i}>
                      <span>{cuando ? `${fechaD(cuando.slice(0, 10)).getDate()}/${fechaD(cuando.slice(0, 10)).getMonth() + 1} · ${cuando.slice(11, 16)}` : "—"}</span>
                      <span>contado <b>{eur(contado)}</b></span>
                      <em className={ok ? "ok" : dif < 0 ? "mal" : "ojo"}>{ok ? "✓ cuadra" : `${dif > 0 ? "+" : "−"}${eur(Math.abs(dif))}`}</em>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>

        <section className="mt-tarjeta">
          <div className="mt-tar-cab">
            <h3>Lo que más se vende</h3>
            <div className="mt-pills">
              {[["hoy", "Hoy"], ["7", "7 días"], ["30", "30 días"]].map(([k, t]) => <button key={k} type="button" className={topDe === k ? "on" : ""} onClick={() => setTopDe(k)}>{t}</button>)}
            </div>
          </div>
          <Top filas={topDe === "hoy" ? d.top_hoy : topDe === "7" ? d.top_7 : d.top_30} />
        </section>

        {esHoy && (
          <section className="mt-tarjeta">
            <div className="mt-tar-cab"><h3>Las cuentas de hoy</h3></div>
            <dl className="mt-cuentas">
              <div><dt>Vendido (con IVA)</dt><dd>{eur(d.hoy.vendido)}</dd></div>
              <div><dt>− IVA (es de Hacienda)</dt><dd>{eur(d.hoy.iva)}</dd></div>
              <div><dt>− Coste de la mercancía</dt><dd>{eur(d.hoy.coste)}</dd></div>
              <div className="tot"><dt>= Ganancia</dt><dd>{eur(d.hoy.ganancia)}</dd></div>
              {d.hoy.devoluciones > 0 && <div className="nota"><dt>Devoluciones ({d.hoy.num_devoluciones})</dt><dd>{eur(d.hoy.devoluciones)}</dd></div>}
              {d.hoy.descuentos > 0 && <div className="nota"><dt>Descuentos hechos</dt><dd>{eur(d.hoy.descuentos)}</dd></div>}
              {d.hoy.credito > 0 && <div className="nota"><dt>Fiado (a cuenta)</dt><dd>{eur(d.hoy.credito)}</dd></div>}
            </dl>
          </section>
        )}
      </>
    );
  };

  return (
    <div className={`mt mt-${tema}`}>
      <header className="mt-cab">
        <div className="mt-marca">
          <span className="mt-logo">{(r?.negocio || "F").trim().charAt(0).toUpperCase()}</span>
          <div><h1>{r?.negocio || "Mis ventas"}</h1><small>{r?.recibido
            ? (new Date(r.ahora) - new Date(r.recibido) > DESCONECTADA_MS
              ? <span className="mt-con off">○ Tienda desconectada desde las {horaDe(r.recibido)}</span>
              : <span className="mt-con on">● Tienda conectada · {hace(r.recibido, r.ahora)}</span>)
            : "Firztnet · Punto de venta"}</small></div>
        </div>
        <div className="mt-cab-bot">
          <button type="button" onClick={cargar} aria-label="Actualizar">↻</button>
          <button type="button" onClick={() => setTema(tema === "oscuro" ? "claro" : "oscuro")} aria-label="Cambiar tema">{tema === "oscuro" ? "☀" : "☾"}</button>
        </div>
      </header>
      {d && (
        <nav className="mt-vistas">
          {[["dia", "Día"], ["semana", "Semana"], ["mes", "Mes"]].map(([k, t]) => (
            <button key={k} type="button" className={vista === k ? "on" : ""} onClick={() => setVista(k)}>{t}</button>
          ))}
                    <select value={elegido || ""} onChange={(e) => { setDia(e.target.value); }} aria-label="Elegir día">
            {[...dias].reverse().map((x) => <option key={x[0]} value={x[0]}>{nombreDia(x[0], hoyIso)}</option>)}
          </select>
        </nav>
      )}
      <main className="mt-main">{cuerpo()}</main>
      <footer className="mt-pie">Firztnet · Punto de venta — datos de la tienda, sin datos de clientes</footer>
    </div>
  );
}
