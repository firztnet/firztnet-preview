// Firztnet Central · Mantenimientos: las visitas de este mes y las cuotas que se deben (enero de 2027).
// Los estados y los plazos los calcula el servidor (app/mantenimientos.py); aquí solo se enseñan.
import React, { useState } from "react";
import { CalendarCheck, MapPin, MessageCircle, Play } from "lucide-react";

const euros = (n) => `${Number(n || 0).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const fecha = (iso) => { const [a, m, d] = iso.split("-").map(Number); return new Date(a, m - 1, d); };
const larga = (iso) => fecha(iso).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
const hoyISO = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
const ultimoDia = (iso) => { const [a, m] = iso.split("-").map(Number); return `${iso.slice(0, 7)}-${String(new Date(a, m, 0).getDate()).padStart(2, "0")}`; };

/** Enlace de WhatsApp con el texto escrito. No envía nada: lo envías tú. Sin teléfono, null. */
export function enlaceWa(telefono, texto) {
  const n = String(telefono || "").replace(/\D/g, "").replace(/^00/, "");
  if (n.length < 9) return null;
  return `https://wa.me/${n.length === 9 ? `34${n}` : n}?text=${encodeURIComponent(texto)}`;
}
const SALUDO = "Hola, te escribo de Firztnet."; // sin nombre: muchos clientes son negocios y quedaría «Hola Bar»

const ESTADO = {
  en_curso: { t: "Sin terminar", c: "azul", orden: 0 },
  atrasada: { t: "Atrasada", c: "rojo", orden: 1 },
  cita: { t: "Con cita", c: "verde", orden: 2 },
  toca: { t: "Por confirmar", c: "ambar", orden: 2 },
  sin_dia: { t: "Sin día", c: "gris", orden: 3 },
  hecha: { t: "Hecha", c: "verde", orden: 4 },
};
export const TRAMO_CUOTA = {
  proximo: { t: "Aún no toca", c: "gris" }, plazo: { t: "En plazo", c: "azul" },
  retraso: { t: "Con retraso", c: "ambar" }, vencido: { t: "Vencida", c: "rojo" },
};
export const Etiqueta = ({ c, children }) => <span className={`fz-mv-et ${c}`}>{children}</span>;

function mensajeVisita(c) {
  const v = c.visita_mes;
  if (v.estado === "cita") return `${SALUDO} Te confirmo que paso el ${larga(v.fecha)} para el mantenimiento. ¡Gracias!`;
  if (v.estado === "toca") return `${SALUDO} Me toca hacerte el mantenimiento de este mes. ¿Te viene bien el ${larga(v.fecha)}?`;
  return `${SALUDO} Me toca hacerte el mantenimiento de este mes. ¿Qué día te viene bien que pase?`;
}
function mensajeCuota(c) {
  const d = c.deuda;
  const meses = d.meses.map((m) => m.nombre.split(" ")[0]);
  const cuales = meses.length === 1 ? meses[0] : `${meses.slice(0, -1).join(", ")} y ${meses.at(-1)}`;
  return `${SALUDO} ${d.cuotas === 1 ? `Está pendiente la cuota de mantenimiento de ${cuales}` : `Están pendientes las cuotas de mantenimiento de ${cuales}`}: ${euros(d.importe)}. Si ya la has pagado, olvida este mensaje. ¡Gracias!`;
}

function Fila({ c, hoy, ocupado, onEmpezar, onFecha, onAbrir }) {
  const v = c.visita_mes, e = ESTADO[v.estado];
  const [poniendo, setPoniendo] = useState(false);
  const [dia, setDia] = useState(v.fecha && v.fecha >= hoy ? v.fecha : hoy);
  const esHoy = v.fecha === hoy;
  const f = v.fecha && fecha(v.fecha);
  const wa = v.estado !== "hecha" && v.estado !== "en_curso" && enlaceWa(c.cliente?.telefono, mensajeVisita(c));
  return (
    <li className={v.estado}>
      <div className={`dia${esHoy ? " hoy" : ""}`}>{f ? <><b>{f.getDate()}</b><small>{esHoy ? "hoy" : f.toLocaleDateString("es-ES", { weekday: "short" })}</small></> : <b>—</b>}</div>
      <div className="quien">
        <button type="button" onClick={() => onAbrir(c)}>{c.cliente?.nombre || "Sin cliente"}</button>
        <small>{c.servicio}{c.direccion ? ` · ${c.direccion}` : ""}</small>
        <div className="ets">
          <Etiqueta c={e.c}>{e.t}</Etiqueta>
          {c.pendientes.length > 0 && <Etiqueta c="gris">{c.pendientes.length} {c.pendientes.length === 1 ? "cosa pendiente" : "cosas pendientes"}</Etiqueta>}
          {c.falto_mes_pasado && v.estado !== "hecha" && <Etiqueta c="ambar">Sin visita apuntada el mes pasado</Etiqueta>}
        </div>
      </div>
      <div className="acc">
        {poniendo ? (
          <>
            <input type="date" aria-label={`Día de la visita a ${c.cliente?.nombre}`} value={dia} min={hoy} max={ultimoDia(hoy)} onChange={(x) => setDia(x.target.value)} />
            <button type="button" className="pri" disabled={!dia || ocupado} onClick={() => onFecha(c, dia).then((ok) => ok && setPoniendo(false))}>Guardar</button>
            <button type="button" onClick={() => setPoniendo(false)}>Cancelar</button>
          </>
        ) : v.estado === "hecha" || v.estado === "en_curso" ? (
          <button type="button" className={v.estado === "en_curso" ? "pri" : ""} onClick={() => onAbrir(c)}>{v.estado === "en_curso" ? "Continuar" : "Ver"}</button>
        ) : (
          <>
            <button type="button" className={esHoy || v.estado === "atrasada" ? "pri" : ""} disabled={ocupado} onClick={() => onEmpezar(c)}><Play size={14} /> Empezar</button>
            <button type="button" onClick={() => setPoniendo(true)}><CalendarCheck size={14} /> {v.estado === "cita" ? "Cambiar día" : "Poner día"}</button>
            {wa && <a href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle size={14} /> WhatsApp</a>}
            {c.direccion && <a href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(c.direccion)}`} target="_blank" rel="noopener noreferrer"><MapPin size={14} /> Ir</a>}
          </>
        )}
      </div>
    </li>
  );
}

export default function VisitasDelMes({ contratos, apiPost, apiPatch, onAbrir, onCambio }) {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const hoy = hoyISO();
  const filas = contratos.filter((c) => c.visita_mes)
    .sort((a, b) => ESTADO[a.visita_mes.estado].orden - ESTADO[b.visita_mes.estado].orden || (a.visita_mes.fecha || "9").localeCompare(b.visita_mes.fecha || "9"));
  const deben = contratos.filter((c) => c.deuda?.cuotas > 0).sort((a, b) => b.deuda.importe - a.deuda.importe);
  const hechas = filas.filter((c) => c.visita_mes.estado === "hecha").length;

  // Apunta la visita (o usa la que ya tenía cita) en ese día; con empezar, pone en marcha el reloj.
  async function apuntar(c, dia, empezar) {
    setOcupado(true); setError("");
    try {
      const id = c.visita_mes.visita_id || (await apiPost(`/mantenimientos/contratos/${c.id}/visitas`, { fecha: dia })).id;
      if (c.visita_mes.visita_id || empezar) await apiPatch(`/mantenimientos/visitas/${id}`, { fecha: dia, ...(empezar ? { empezar: true } : {}) });
      await onCambio();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally { setOcupado(false); }
  }

  if (!filas.length && !deben.length) return null;
  return (
    <div className="fz-mv">
      {filas.length > 0 && (
        <section aria-label="Visitas de este mes">
          <header><h3>Visitas de {fecha(hoy).toLocaleDateString("es-ES", { month: "long" })}</h3><span>{hechas === filas.length ? "Todas hechas" : `${hechas} de ${filas.length} hechas`}</span></header>
          <progress max={filas.length} value={hechas} aria-label="Visitas hechas" />
          {error && <p className="mal" role="alert">{error}</p>}
          <ul>{filas.map((c) => (
            <Fila key={c.id} c={c} hoy={hoy} ocupado={ocupado} onAbrir={onAbrir} onFecha={(x, d) => apuntar(x, d, false)}
              onEmpezar={async (x) => { if (await apuntar(x, hoy, true)) onAbrir(x); }} />
          ))}</ul>
        </section>
      )}
      {deben.length > 0 && (
        <section aria-label="Cuotas sin cobrar">
          <header><h3>Cuotas sin cobrar</h3><span>{euros(deben.reduce((s, c) => s + c.deuda.importe, 0))}</span></header>
          <ul>{deben.map((c) => {
            const t = TRAMO_CUOTA[c.deuda.tramo], wa = enlaceWa(c.cliente?.telefono, mensajeCuota(c));
            return (
              <li key={c.id}>
                <div className="quien">
                  <button type="button" onClick={() => onAbrir(c, c.deuda.meses[0].periodo)}>{c.cliente?.nombre || "Sin cliente"}</button>
                  <small>{c.deuda.meses.map((m) => m.nombre).join(", ")}{c.estado === "baja" ? " · contrato de baja" : ""}</small>
                  <div className="ets"><Etiqueta c={t.c}>{t.t}</Etiqueta></div>
                </div>
                <b className="imp">{euros(c.deuda.importe)}</b>
                <div className="acc">
                  <button type="button" className="pri" onClick={() => onAbrir(c, c.deuda.meses[0].periodo)}>Cobrar</button>
                  {wa && <a href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle size={14} /> Recordar</a>}
                </div>
              </li>
            );
          })}</ul>
        </section>
      )}
    </div>
  );
}

/** Lo que queda para la próxima visita: se apunta aquí y sale en la siguiente hasta que se hace. */
export function PendientesContrato({ contrato, apiPatch, onCambio }) {
  const [texto, setTexto] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  async function enviar(datos) {
    setOcupado(true); setError("");
    try { await apiPatch(`/mantenimientos/contratos/${contrato.id}`, datos); setTexto(""); onCambio(); } catch (e) { setError(e.message); }
    setOcupado(false);
  }
  return (
    <section className="fz-mv-pend" aria-label="Pendiente para la próxima visita">
      <h4>Pendiente para la próxima visita</h4>
      {contrato.pendientes.length > 0 && (
        <ul>{contrato.pendientes.map((p) => (
          <li key={p.texto}><span>{p.texto}<small>desde el {fecha(p.desde).toLocaleDateString("es-ES", { day: "numeric", month: "long" })}</small></span>
            <button type="button" disabled={ocupado} aria-label={`Quitar: ${p.texto}`} onClick={() => window.confirm(`¿Quitar «${p.texto}» de lo pendiente?`) && enviar({ pendiente_quitar: p.texto })}>Quitar</button></li>
        ))}</ul>
      )}
      <form onSubmit={(e) => { e.preventDefault(); if (texto.trim()) enviar({ pendiente_nuevo: texto }); }}>
        <input value={texto} maxLength={200} onChange={(e) => setTexto(e.target.value)} placeholder="Ej.: llevar un ratón nuevo" aria-label="Qué queda pendiente" />
        <button type="submit" disabled={!texto.trim() || ocupado}>Añadir</button>
      </form>
      {error && <p className="mal" role="alert">{error}</p>}
    </section>
  );
}

/** El equipo que te llevas (o arreglas) a raíz de la visita: abre una reparación normal, con su cobro aparte. */
export function ReparacionDesdeVisita({ contrato, visita, apiPost, apiPatch, onCreada }) {
  const [abierto, setAbierto] = useState(false);
  const [f, setF] = useState({ equipo: "", problema: "", donde: "taller" });
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  async function crear(e) {
    e.preventDefault();
    if (ocupado) return;
    setOcupado(true); setError("");
    try {
      const r = await apiPost("/reparaciones", {
        cliente_id: contrato.cliente.id, equipo: f.equipo.trim(), problema_reportado: f.problema.trim() || null, tipo_trabajo: f.donde,
        ...(f.donde === "domicilio" ? { direccion_servicio: contrato.direccion, categoria: "mantenimiento_empresas" } : {}),
      });
      const nota = `Abierta la reparación ${r.numero_orden}: ${f.equipo.trim()}.`;
      await apiPatch(`/mantenimientos/visitas/${visita.id}`, { notas: [visita.notas, nota].filter(Boolean).join("\n") }).catch(() => {});
      setAbierto(false); setF({ equipo: "", problema: "", donde: "taller" });
      onCreada(r);
    } catch (x) { setError(x.message); }
    setOcupado(false);
  }
  if (!abierto) return <button type="button" className="fz-mv-b" onClick={() => setAbierto(true)}>Abrir reparación</button>;
  return (
    <form className="fz-mv-rep" onSubmit={crear}>
      <label>Equipo<input autoFocus required maxLength={120} value={f.equipo} onChange={(e) => setF({ ...f, equipo: e.target.value })} placeholder="Ej.: portátil HP de recepción" /></label>
      <label>Qué le pasa<input maxLength={500} value={f.problema} onChange={(e) => setF({ ...f, problema: e.target.value })} /></label>
      <label>Dónde se arregla<select value={f.donde} onChange={(e) => setF({ ...f, donde: e.target.value })}><option value="taller">Me lo llevo al taller</option><option value="domicilio">En su local</option></select></label>
      <div><button type="submit" className="fz-mv-b pri" disabled={ocupado}>{ocupado ? "Abriendo…" : "Abrir reparación"}</button><button type="button" className="fz-mv-b" onClick={() => setAbierto(false)}>Cancelar</button></div>
      <small>Se cobra aparte de la cuota y sale en tu tablero de reparaciones.</small>
      {error && <p className="mal" role="alert">{error}</p>}
    </form>
  );
}

/** Lo hecho en la visita, en texto, para mandárselo al cliente. */
export function resumenVisita(contrato, visita, tareas) {
  const pendientes = contrato.pendientes.map((p) => `• ${p.texto}`).join("\n");
  return [
    `${SALUDO} Mantenimiento del ${larga(visita.fecha)}:`,
    tareas.length ? tareas.map((t) => `✓ ${t}`).join("\n") : "", visita.notas || "",
    pendientes && `Queda para la próxima visita:\n${pendientes}`, "¡Gracias!",
  ].filter(Boolean).join("\n\n");
}
