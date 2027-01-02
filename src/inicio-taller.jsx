// Pantalla principal de Reparaciones: saludo, dinero del mes, por dónde va cada equipo,
// cifras clave y lo que pide atención hoy. Con cuatro temas que se recuerdan en este navegador.
import React, { useEffect, useMemo, useState } from "react";
import { Plus, Flame, Users, CalendarCheck, Package, Clock, LayoutGrid } from "lucide-react";
import { cerrada } from "./orden.jsx";
import "./inicio-taller.css";

// Desde el 12/12/2026 solo quedan Central y Día (Noche, Aurora y Grafito se quitaron).
// Si alguien tenía guardado uno de los quitados, temaGuardado() le devuelve Central.
export const TEMAS_INICIO = [
  { key: "central", nombre: "Central", muestra: "linear-gradient(135deg,#FFB4A2,#A5B4FC 50%,#99F6E4)" },
  { key: "dia", nombre: "Día", muestra: "linear-gradient(135deg,#EEF2F8 50%,#1D4ED8 50%)" },
];

export function temaGuardado() {
  // Desde Firztnet Central (10/12/2026) el tema se guarda con otra clave, para que todos empiecen con «Central»
  try { const t = localStorage.getItem("fz-tema-central"); if (TEMAS_INICIO.some((x) => x.key === t)) return t; } catch { /* sin almacenamiento */ }
  return "central";
}

export function FondoInicio() {
  return <div className="fz-fondo" aria-hidden="true"><i /><i /><i /></div>;
}

const COLOR_ETAPA = {
  recibido: "var(--vio)", contratado: "var(--vio)", diagnostico: "var(--warn)", reparacion: "var(--info)", en_proceso: "var(--info)",
  listo: "var(--ok)", no_reparable: "var(--bad)", entregado: "var(--tx2)", completado: "var(--ok)",
};
const FINALES = ["entregado", "completado", "no_reparable"];
const euros = (n) => `${Number(n || 0).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const iniciales = (nombre) => (nombre || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
const equipoDe = (r) => [r.equipo, r.marca, r.modelo].filter(Boolean).join(" ") || "Equipo";
const diasDesde = (fecha) => (fecha ? Math.max(0, Math.floor((Date.now() - new Date(fecha).getTime()) / 86400000)) : null);

// Reloj con segundos: se actualiza él solo cada segundo, sin redibujar el resto de la pantalla
function RelojVivo() {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setAhora(new Date()), 1000); return () => clearInterval(t); }, []);
  return (
    <div className="fz-reloj">
      <b className="fz-num">{ahora.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</b>
      <span>{ahora.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })}</span>
    </div>
  );
}

export default function InicioTaller({
  nombre, tema, onTema, reparaciones, etapas, vistaTrabajo, selectorTrabajo,
  reporteMensual, reporteDiario, tendencia, retrasadasLista, tiempoMedioDias, numClientes, resumenMant, stockBajo,
  onNueva, onBuscar, onIrVista, onAbrir, onEtapa, cargando,
}) {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setAhora(new Date()), 30000); return () => clearInterval(t); }, []);

  const h = ahora.getHours();
  const saludo = h < 14 ? "Buenos días" : h < 21 ? "Buenas tardes" : "Buenas noches";
  const nombreBonito = (nombre || "").charAt(0).toUpperCase() + (nombre || "").slice(1);

  const delTipo = useMemo(() => reparaciones.filter((r) => (r.tipo_trabajo || "taller") === vistaTrabajo), [reparaciones, vistaTrabajo]);
  const mesActual = ahora.toISOString().slice(0, 7);
  const conteo = useMemo(() => {
    const c = {};
    for (const r of delTipo) {
      if (FINALES.includes(r.estado_actual)) {
        if (r.estado_actual === "no_reparable") { if (!cerrada(r)) c.no_reparable = (c.no_reparable || 0) + 1; }
        else if ((r.fecha_entrega || "").startsWith(mesActual)) c[r.estado_actual] = (c[r.estado_actual] || 0) + 1;
      } else c[r.estado_actual] = (c[r.estado_actual] || 0) + 1;
    }
    return c;
  }, [delTipo, mesActual]);
  const etapasVisibles = etapas.filter((e) => e.key !== "no_reparable" || conteo.no_reparable).map((e) => (e.key === "no_reparable" ? { ...e, label: "Sin reparar, por recoger" } : e));
  const enTaller = delTipo.filter((r) => !cerrada(r)).length;
  const maxEtapa = Math.max(1, ...etapasVisibles.map((e) => conteo[e.key] || 0));

  const listos = delTipo.filter((r) => r.estado_actual === "listo" || (vistaTrabajo !== "domicilio" && r.estado_actual === "no_reparable") || (vistaTrabajo === "domicilio" && r.estado_actual === "completado" && !r.fecha_entrega));
  const atencion = retrasadasLista.filter((r) => (r.tipo_trabajo || "taller") === vistaTrabajo);

  const frase = cargando ? "Cargando tu taller…" : (() => {
    const partes = [];
    if (listos.length) partes.push(<b key="l">{listos.length} {listos.length === 1 ? "equipo" : "equipos"} para entregar</b>);
    if (atencion.length) partes.push(<b key="a" style={{ color: "var(--bad)" }}>{atencion.length} {atencion.length === 1 ? "que va" : "que van"} con retraso</b>);
    if (!partes.length) return enTaller ? <>Tienes <b>{enTaller} {enTaller === 1 ? "equipo" : "equipos"} en el taller</b> y todo va en orden.</> : <>El taller está despejado. Buen momento para registrar la siguiente reparación.</>;
    return <>Hoy tienes {partes.reduce((acc, p, i) => (i ? [...acc, " y ", p] : [p]), [])}.{enTaller ? ` En total, ${enTaller} en el taller.` : ""}</>;
  })();


  const kpis = [
    { t: "Retrasadas", v: atencion.length, s: "urgentes o +5 días", c: atencion.length ? "var(--bad)" : "var(--ok)", Icono: Flame, color: atencion.length ? "var(--bad)" : undefined, ir: () => document.getElementById("fz-atencion")?.scrollIntoView({ behavior: "smooth", block: "center" }) },
    { t: "Clientes", v: numClientes ?? "—", s: "en tu fichero", c: "var(--info)", Icono: Users, ir: () => onIrVista("clientes") },
    { t: "Mantenimientos", v: resumenMant ? resumenMant.activos : "—", s: !resumenMant ? "contratos activos" : [resumenMant.porVisitar && `${resumenMant.porVisitar} por visitar`, resumenMant.sinCobrar && `${resumenMant.sinCobrar} cuota(s) sin cobrar`].filter(Boolean).join(" · ") || "todo al día", c: "var(--vio)", Icono: CalendarCheck, ir: () => onIrVista("mantenimientos") },
    { t: "Stock", v: stockBajo ?? "—", s: stockBajo === null || stockBajo === undefined ? "comprobando…" : stockBajo ? "repuestos por pedir" : "todo en orden", c: stockBajo ? "var(--warn)" : "var(--ok)", Icono: Package, ir: () => onIrVista("inventario") },
    { t: "Tiempo medio", v: tiempoMedioDias == null ? "—" : <>{tiempoMedioDias.toFixed(1).replace(".", ",")}<small style={{ fontSize: 14 }}> d</small></>, s: "de entrada a entrega", c: "var(--ok)", Icono: Clock, ir: () => onIrVista("rendimiento") },
    { t: "Sistemas", v: "Ver", s: "sistemas.firztnet.es", c: "var(--ac)", Icono: LayoutGrid, ir: () => window.open("https://sistemas.firztnet.es", "_blank", "noopener") },
  ];

  return (
    <div className="fz-inicio">
      <section className="fz-hero">
        <div className="fz-saludo fz-vidrio fz-entra">
          <RelojVivo />
          <small>{vistaTrabajo === "domicilio" ? "Trabajos in situ" : "Taller físico"} · Firztnet</small>
          <h1>{saludo}{nombreBonito ? <>, <em>{nombreBonito}</em></> : ""}</h1>
          <p>{frase}</p>
          <div className="fz-acciones">
            <button type="button" className="fz-btn pri" onClick={onNueva}><Plus size={16} /> Nueva reparación</button>
            {selectorTrabajo}
          </div>
        </div>
        <section className="fz-bloque fz-etapas-arriba fz-vidrio fz-entra" style={{ animationDelay: ".06s" }}>
          <div className="fz-cab"><h2>Por dónde va cada equipo</h2><span>{enTaller} {vistaTrabajo === "domicilio" ? "trabajos abiertos" : "en el taller"} · pulsa una etapa para verlos</span></div>
          <div className="fz-etapas" style={{ "--n": etapasVisibles.length }}>
            {etapasVisibles.map((e) => {
              const n = conteo[e.key] || 0;
              const final = FINALES.includes(e.key);
              return (
                <button key={e.key} type="button" className="fz-etapa" style={{ "--c": COLOR_ETAPA[e.key] || "var(--ac)" }} onClick={() => onEtapa(e.key)}>
                  <span className="l">{final && e.key !== "no_reparable" ? `${e.label} este mes` : e.label}</span>
                  <span className="n fz-num">{n}</span>
                  <span className="fz-barra" style={{ display: "block" }}><i style={{ width: `${Math.round((n / maxEtapa) * 100)}%` }} /></span>
                </button>
              );
            })}
          </div>
        </section>
      </section>

      <section className="fz-rejilla">
        {kpis.map((k, i) => (
          <button key={k.t} type="button" className="fz-kpi fz-vidrio fz-entra" style={{ "--c": k.c, animationDelay: `${0.16 + i * 0.03}s` }} onClick={k.ir}>
            <span className="t">{k.t}<i><k.Icono size={14} /></i></span>
            <span className="v fz-num" style={k.color ? { color: k.color } : undefined}>{k.v}</span>
            <span className="s">{k.s}</span>
          </button>
        ))}
      </section>

      <section className="fz-dos">
        <div className="fz-lista fz-vidrio fz-entra" style={{ animationDelay: ".34s" }}>
          <div className="fz-cab"><h2>Listos para entregar</h2><span>{listos.length}</span></div>
          {listos.length === 0 && <div className="fz-vacio">Ninguno esperando ahora mismo.</div>}
          {listos.slice(0, 5).map((r) => (
            <div key={r.id} className="fz-item" style={{ "--c": "var(--ok)" }} onClick={() => onAbrir(r)} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && onAbrir(r)}>
              <span className="fz-av">{iniciales(r.cliente?.nombre)}</span>
              <div><b>{r.cliente?.nombre || "Sin cliente"}</b><small>{equipoDe(r)} · #{r.numero_orden}</small></div>
              <em className="fz-num">{r.estado_actual === "no_reparable" ? "Sin reparar" : r.pago?.estado === "pagado" ? "Pagado" : r.pago?.falta ? euros(r.pago.falta) : "Avisar"}</em>
            </div>
          ))}
        </div>
        <div id="fz-atencion" className="fz-lista fz-vidrio fz-entra" style={{ animationDelay: ".38s" }}>
          <div className="fz-cab"><h2>Necesitan atención</h2><span>{atencion.length}</span></div>
          {atencion.length === 0 && <div className="fz-vacio">Nada retrasado. Todo en plazo.</div>}
          {atencion.slice(0, 5).map((r) => {
            const d = diasDesde(r.fecha_recepcion);
            return (
              <div key={r.id} className="fz-item" style={{ "--c": r.urgente ? "var(--bad)" : "var(--warn)" }} onClick={() => onAbrir(r)} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && onAbrir(r)}>
                <span className="fz-av">{iniciales(r.cliente?.nombre)}</span>
                <div><b>{r.cliente?.nombre || "Sin cliente"}</b><small>{equipoDe(r)} · {(etapas.find((e) => e.key === r.estado_actual) || {}).label || r.estado_actual}</small></div>
                <em className="fz-num">{r.urgente ? "Urgente" : d != null ? `${d} d` : ""}</em>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
