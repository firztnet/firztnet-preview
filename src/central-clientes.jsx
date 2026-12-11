// Firztnet Central · Clientes en tablero (11/12/2026): una pestaña por sistema (y el taller de Reparaciones)
// y una columna por estado, de lo más urgente a lo que va bien. Cada cliente es una tarjeta del color de su
// sistema; al pulsarla se abre su ficha a la derecha.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import "./central.css";

export const CATEGORIAS_CLIENTES = {
  hosteleria: { n: "Hostelería", l: "H", c1: "#E0A04A", c2: "#A24F22" },
  peluquerias: { n: "Peluquerías", l: "P", c1: "#D06A9A", c2: "#7A3F93" },
  reformas: { n: "Reformas", l: "Rf", c1: "#3D6FA3", c2: "#0E1B33" },
  logistica: { n: "Logística", l: "L", c1: "#4F8EF7", c2: "#1E40AF" },
  reciclaje: { n: "Reciclaje", l: "Rc", c1: "#E98A46", c2: "#3A3F44" },
  finanzas: { n: "Finanzas", l: "Fi", c1: "#34D399", c2: "#0E7490" },
  pos: { n: "Punto de venta", l: "PV", c1: "#22A06B", c2: "#0B5D3B" },
  taller: { n: "Reparaciones", l: "R", c1: "#F59E0B", c2: "#B45309" },
};
const ORDEN_SISTEMAS = ["hosteleria", "peluquerias", "reformas", "logistica", "reciclaje", "finanzas", "pos"];
const OTRO = { n: "Otro", l: "?", c1: "#94A3B8", c2: "#475569" };
const cat = (k) => CATEGORIAS_CLIENTES[k] || { ...OTRO, n: k || "Otro" };

// Estados de los clientes de tus sistemas, de lo más urgente a lo que va bien
const EST_SIS = [
  ["suspendido", "Suspendidos", "var(--bad)"],
  ["atrasado", "Pago atrasado", "#E11D48"],
  ["vence", "Prueba termina ya", "var(--warn)"],
  ["terminada", "Prueba terminada", "#A16207"],
  ["prueba", "En prueba", "var(--info)"],
  ["corriente", "Al corriente", "var(--ok)"],
  ["baja", "De baja", "var(--tx2)"],
];
const EST_TALLER = [
  ["cobrar", "Pendiente de cobro", "var(--bad)"],
  ["listo", "Listo para recoger", "var(--warn)"],
  ["curso", "Reparación en curso", "var(--info)"],
  ["mant", "Con mantenimiento", "var(--vio)"],
  ["garantia", "En garantía", "#0891B2"],
  ["corriente", "Al corriente", "var(--ok)"],
  ["inactivo", "Sin actividad +6 meses", "var(--tx2)"],
];

const eurosC = (c) => `${Math.round((c || 0) / 100).toLocaleString("es-ES")} €`;
const euros = (e) => `${Math.round(e || 0).toLocaleString("es-ES")} €`;
const fechaCorta = (iso) => { try { return new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "short" }); } catch { return ""; } };

export function estadoSistema(l) {
  if (l.estado === "suspendido") return "suspendido";
  if (l.estado === "baja") return "baja";
  if (l.estado === "prueba_vencida") return "terminada";
  if (l.estado === "prueba") return l.dias !== null && l.dias !== undefined && l.dias <= 3 ? "vence" : "prueba";
  if (l.renovacion_vencida || (l.estado === "activo" && l.dias !== null && l.dias !== undefined && l.dias < 0)) return "atrasado";
  return "corriente";
}

function plazoSistema(l, e) {
  if (e === "suspendido") return l.motivo_suspension || "Suspendido";
  if (e === "baja") return "De baja";
  if (e === "terminada") return l.prueba_hasta ? `Prueba terminó el ${fechaCorta(l.prueba_hasta)}` : "Prueba terminada";
  if (e === "vence") return l.dias === 0 ? "La prueba termina hoy" : l.dias === 1 ? "La prueba termina mañana" : `La prueba termina en ${l.dias} d`;
  if (e === "prueba") return l.dias !== null && l.dias !== undefined ? `Prueba: quedan ${l.dias} días` : "En prueba";
  if (e === "atrasado") return l.renueva ? `Cuota vencida el ${fechaCorta(l.renueva)}` : "Cuota vencida";
  return l.renueva ? `Renueva el ${fechaCorta(l.renueva)}` : "Al corriente";
}

// Cuánto lleva gastado de la prueba (para la barrita)
function avancePrueba(l) {
  if (l.dias === null || l.dias === undefined) return null;
  const ini = l.alta ? new Date(l.alta) : null, fin = l.prueba_hasta ? new Date(l.prueba_hasta) : null;
  const total = ini && fin && fin > ini ? Math.round((fin - ini) / 86400000) : 30;
  return Math.max(4, Math.min(100, ((total - l.dias) / total) * 100));
}

function Marca({ k, peque }) {
  const c = cat(k);
  return <span className={`fz-k-marca${peque ? " peque" : ""}`} style={{ "--c1": c.c1, "--c2": c.c2 }}>{c.l}</span>;
}

export default function ClientesTablero({ apiGet, onIrVista, renderFicha, cabecera }) {
  const [sistemas, setSistemas] = useState(null);
  const [taller, setTaller] = useState(null);
  const [error, setError] = useState("");
  const [pestana, setPestana] = useState("todos");
  const [buscar, setBuscar] = useState("");
  const [abierto, setAbierto] = useState(null); // { tipo: "sis" | "taller", c }

  const cargar = useCallback(async () => {
    const [a, b] = await Promise.allSettled([apiGet("/central/clientes"), apiGet("/central/clientes-taller")]);
    setSistemas(a.status === "fulfilled" ? a.value : []);
    setTaller(b.status === "fulfilled" ? b.value : []);
    setError(a.status === "rejected" && b.status === "rejected" ? "No se pudieron cargar los clientes." : "");
  }, [apiGet]);
  useEffect(() => { cargar(); const t = setInterval(cargar, 120000); return () => clearInterval(t); }, [cargar]);
  useEffect(() => {
    if (!abierto) return undefined;
    const tecla = (e) => { if (e.key === "Escape") setAbierto(null); };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [abierto]);

  const sis = useMemo(() => (sistemas || []).map((l) => ({ ...l, _e: estadoSistema(l) })), [sistemas]);
  const t = buscar.trim().toLowerCase();
  const coincide = (txt) => !t || txt.toLowerCase().includes(t);

  if (!sistemas || !taller) return <div className="fz-k-cargando">{error || "Cargando clientes…"}</div>;

  const esTaller = pestana === "taller";
  const pestanas = [
    ["todos", "Todos", sis.filter((l) => l._e !== "baja").length],
    ...ORDEN_SISTEMAS.map((k) => [k, cat(k).n, sis.filter((l) => l.sistema === k && l._e !== "baja").length]),
    ...[...new Set(sis.map((l) => l.sistema))].filter((k) => !ORDEN_SISTEMAS.includes(k)).map((k) => [k, cat(k).n, sis.filter((l) => l.sistema === k).length]),
    ["taller", "Reparaciones", taller.length],
  ];
  const columnas = esTaller ? EST_TALLER : EST_SIS;
  const lista = esTaller
    ? taller.filter((c) => coincide(`${c.nombre} ${c.telefono || ""} ${c.email || ""} ${c.codigo || ""}`))
    : sis.filter((l) => (pestana === "todos" || l.sistema === pestana) && coincide(`${l.nombre} ${l.contacto_nombre || ""} ${l.contacto_telefono || ""} ${l.contacto_email || ""} ${l.slug || ""}`));
  const mes = sis.filter((l) => l._e === "corriente" || l._e === "atrasado").reduce((s, l) => s + (l.ingreso_mes_cents || 0), 0);

  return (
    <div className="fz-k">
      <div className="fz-k-cab">
        <p className="fz-k-resumen">
          <b>{sis.filter((l) => l._e !== "baja").length}</b> clientes en tus sistemas · <b>{taller.length}</b> en el taller · <b>{eurosC(mes)}/mes</b> en cuotas
        </p>
        <input className="fz-k-buscar" value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar por nombre, contacto o teléfono…" aria-label="Buscar cliente" />
      </div>
      {cabecera}
      <div className="fz-k-pestanas" role="tablist">
        {pestanas.map(([k, n, num]) => {
          const c = k === "todos" ? { c1: "#6366F1", c2: "#EC4899", l: "∑" } : cat(k);
          return (
            <button key={k} type="button" role="tab" aria-selected={pestana === k} className={pestana === k ? "on" : ""} style={{ "--c1": c.c1, "--c2": c.c2 }} onClick={() => setPestana(k)}>
              <span className="fz-k-marca peque" style={{ "--c1": c.c1, "--c2": c.c2 }}>{c.l}</span>{n}<em>{num}</em>
            </button>
          );
        })}
      </div>

      <div className="fz-k-tablero">
        {columnas.map(([e, nombre, color]) => {
          const L = lista.filter((c) => (esTaller ? c.estado : c._e) === e);
          const suma = esTaller
            ? (e === "cobrar" && L.some((c) => c.pendiente) ? `${euros(L.reduce((s, c) => s + (c.pendiente || 0), 0))} por cobrar` : "")
            : (L.length ? `${eurosC(L.reduce((s, l) => s + (l.ingreso_mes_cents || 0), 0))}/mes` : "");
          return (
            <section key={e} className="fz-k-col" style={{ "--k": color }} aria-label={nombre}>
              <header><b>{nombre}</b><span>{L.length}</span></header>
              {suma && <div className="fz-k-suma">{suma}</div>}
              {L.map((c) => esTaller ? (
                <button key={`t${c.id}`} type="button" className="fz-k-tarj" style={{ "--c1": cat("taller").c1, "--c2": cat("taller").c2 }} onClick={() => setAbierto({ tipo: "taller", c })}>
                  <span className="t1"><Marca k="taller" peque /><b>{c.nombre}</b></span>
                  <span className="t2"><span className={e === "cobrar" || e === "listo" ? "urg" : ""}>{c.detalle}</span>{c.pendiente > 0 && <b className="malo">{euros(c.pendiente)}</b>}</span>
                </button>
              ) : (
                <button key={`s${c.id}`} type="button" className="fz-k-tarj" style={{ "--c1": cat(c.sistema).c1, "--c2": cat(c.sistema).c2 }} onClick={() => setAbierto({ tipo: "sis", c })}>
                  <span className="t1"><Marca k={c.sistema} peque /><b>{c.nombre}</b></span>
                  <span className="t2"><span className={["suspendido", "atrasado", "vence"].includes(e) ? "urg" : ""}>{plazoSistema(c, e)}</span>{c.ingreso_mes_cents > 0 && <b>{eurosC(c.ingreso_mes_cents)}</b>}</span>
                  {(e === "prueba" || e === "vence") && avancePrueba(c) !== null && <span className="bar"><i style={{ width: `${avancePrueba(c)}%` }} /></span>}
                </button>
              ))}
              {!L.length && <div className="fz-k-nadie">Nadie aquí</div>}
            </section>
          );
        })}
      </div>

      {abierto && (
        <>
          <div className="fz-k-velo" onClick={() => setAbierto(null)} />
          <aside className="fz-k-ficha" role="dialog" aria-label={`Ficha de ${abierto.c.nombre}`}
            style={{ "--c1": cat(abierto.tipo === "taller" ? "taller" : abierto.c.sistema).c1, "--c2": cat(abierto.tipo === "taller" ? "taller" : abierto.c.sistema).c2 }}>
            <div className="fz-k-ficha-cab">
              <button type="button" className="x" onClick={() => setAbierto(null)} aria-label="Cerrar">✕</button>
              <small>{abierto.tipo === "taller" ? "Cliente del taller" : cat(abierto.c.sistema).n}</small>
              <h2>{abierto.c.nombre}</h2>
              <span className="fz-k-estado">
                {(abierto.tipo === "taller" ? EST_TALLER : EST_SIS).find(([k]) => k === (abierto.tipo === "taller" ? abierto.c.estado : abierto.c._e))?.[1]}
              </span>
            </div>
            <div className="fz-k-ficha-cuerpo">
              {abierto.tipo === "taller" ? (
                <>
                  <div className="fz-k-datos">
                    <div><span>Situación</span><b>{abierto.c.detalle}</b></div>
                    <div><span>Pendiente de cobro</span><b>{abierto.c.pendiente > 0 ? euros(abierto.c.pendiente) : abierto.c.estado === "cobrar" ? "Sin importe apuntado" : "Nada"}</b></div>
                    <div><span>Reparaciones</span><b>{abierto.c.reparaciones}</b></div>
                    <div><span>Cobrado en total</span><b>{euros(abierto.c.gastado)}</b></div>
                    <div className="ancho"><span>Contacto</span><b>{[abierto.c.telefono, abierto.c.email].filter(Boolean).join(" · ") || "—"}</b></div>
                  </div>
                  <div className="fz-k-acc">
                    <button type="button" className="pri" onClick={() => { setAbierto(null); onIrVista?.("clientes"); }}>Abrir en Clientes del taller</button>
                    {abierto.c.telefono && (
                      <a href={`https://wa.me/34${String(abierto.c.telefono).replace(/\D/g, "").replace(/^34(?=\d{9}$)/, "")}`} target="_blank" rel="noopener noreferrer">💬 WhatsApp</a>
                    )}
                    <button type="button" onClick={() => { setAbierto(null); onIrVista?.("reparaciones"); }}>Ver órdenes</button>
                  </div>
                </>
              ) : (
                renderFicha ? renderFicha(abierto.c.id, () => { setAbierto(null); cargar(); }) : null
              )}
            </div>
          </aside>
        </>
      )}
    </div>
  );
}
