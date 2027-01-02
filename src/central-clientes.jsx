// Firztnet Central · Clientes (11/12/2026). Pantalla limpia y sobria:
//  · arriba, cuatro cifras (clientes, necesitan atención, en prueba, cuotas al mes) y el buscador;
//  · debajo, el selector de sistema (Todos, Hostelería… y el taller de Reparaciones);
//  · y un único panel con los estados de ese sistema como pestañas y su lista a lo ancho.
// Colores: neutros; el acento del tema solo marca lo elegido; rojo = hay que actuar, ámbar = pronto.
// Al pulsar un cliente se abre su ficha a la derecha.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Coffee, Scissors, Home, Truck, Recycle, Wallet, ShoppingBasket, Wrench, Layers, Car, CircleParking, Plane } from "lucide-react";
import { ClientesSinClasificar } from "./central-clases.jsx";
import "./central.css";

export const NOMBRES_SISTEMA_CLIENTES = {
  hosteleria: "Hostelería", peluquerias: "Peluquerías", talleres: "Talleres", parking: "Parking", viajes: "Viajes", reformas: "Reformas", logistica: "Logística",
  reciclaje: "Reciclaje", finanzas: "Finanzas", pos: "Punto de venta", taller: "Reparaciones",
};
const ORDEN_SISTEMAS = ["hosteleria", "peluquerias", "talleres", "parking", "viajes", "reformas", "logistica", "reciclaje", "finanzas", "pos"];
// Iconos de una sola tinta (sin colores de marca) para el selector de sistema
const ICONO_SISTEMA = { hosteleria: Coffee, peluquerias: Scissors, talleres: Car, parking: CircleParking, viajes: Plane, reformas: Home, logistica: Truck, reciclaje: Recycle, finanzas: Wallet, pos: ShoppingBasket, taller: Wrench };
const nombreSis = (k) => NOMBRES_SISTEMA_CLIENTES[k] || k || "Otro";

// [clave, nombre de la pestaña, tono, nombre en cada fila]: tono "mal" (actuar ya), "aviso" (pronto) o "" (neutro)
const EST_SIS = [
  ["suspendido", "Suspendidos", "mal", "Suspendido"],
  ["atrasado", "Pago vencido", "mal", "Pago vencido"],
  ["retraso", "Con retraso", "aviso", "Con retraso"], // del día 6 al 10: todavía en margen
  ["prueba", "Mes de prueba", "", "Mes de prueba"], // incluye las que terminan ya y las terminadas, con su nota
  ["corriente", "Al corriente", "", "Al corriente"],
  ["inventado", "De prueba (no cuentan)", "", "De prueba"],
  ["baja", "De baja", "", "De baja"],
];
const EST_TALLER = [
  ["cobrar", "Pendiente de cobro", "mal", "Por cobrar"],
  ["listo", "Listo para recoger", "aviso", "Listo"],
  ["curso", "En reparación", "", "En reparación"],
  ["mant", "Con mantenimiento", "", "Mantenimiento"],
  ["garantia", "En garantía", "", "En garantía"],
  ["corriente", "Al corriente", "", "Al corriente"],
  ["inactivo", "Sin actividad", "", "Sin actividad"],
];

const eurosC = (c) => `${Math.round((c || 0) / 100).toLocaleString("es-ES")} €`;
const euros = (e) => `${Math.round(e || 0).toLocaleString("es-ES")} €`;
const fechaCorta = (iso) => { try { return new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "short" }); } catch { return ""; } };
const iniciales = (n) => String(n || "?").replace(/[^\p{L}\p{N} ]/gu, "").split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "?";

export function estadoSistema(l) {
  if (l.clase === "prueba" && l.estado !== "baja") return "inventado";
  if (l.estado === "suspendido") return "suspendido";
  if (l.estado === "baja") return "baja";
  if (l.estado === "prueba" || l.estado === "prueba_vencida") return "prueba";
  if (l.tramo === "vencido") return "atrasado";
  if (l.tramo === "retraso") return "retraso";
  return "corriente";
}

function plazoSistema(l, e) {
  if (e === "suspendido") return l.motivo_suspension || "Sin acceso";
  if (e === "baja") return "Ya no usa el sistema";
  if (e === "prueba") {
    if (l.estado === "prueba_vencida") return l.prueba_hasta ? `La prueba terminó el ${fechaCorta(l.prueba_hasta)}` : "La prueba terminó";
    if (l.dias === null || l.dias === undefined) return "En su mes de prueba";
    return l.dias <= 0 ? "La prueba termina hoy" : l.dias === 1 ? "La prueba termina mañana" : `Le quedan ${l.dias} días de prueba`;
  }
  if (e === "inventado") return "Cliente de prueba: no cuenta en las cifras";
  const debe = l.cuotas_debidas > 1 ? ` · debe ${l.cuotas_debidas} cuotas` : "";
  if (e === "retraso") return `Cuota del ${fechaCorta(l.renueva)}, margen hasta el ${fechaCorta(l.margen_hasta)}${debe}`;
  if (l.tramo === "plazo") return `Puede pagar hasta el ${fechaCorta(l.pagar_hasta)}${debe}`;
  if (e === "atrasado" && debe) return `Cuota vencida el ${fechaCorta(l.renueva)}${debe}`;
  if (e === "atrasado") return l.renueva ? `Cuota vencida el ${fechaCorta(l.renueva)}` : "Cuota vencida";
  return l.renueva ? `Renueva el ${fechaCorta(l.renueva)}` : "Todo en orden";
}

// Una prueba que termina en 3 días o menos, o que ya terminó, se marca en ámbar dentro de «En prueba»
const pruebaApurada = (l) => l.estado === "prueba_vencida" || (l.estado === "prueba" && l.dias !== null && l.dias !== undefined && l.dias <= 3);

function Estado({ tono, children }) {
  return <span className={`fz-cl-estado ${tono || ""}`}><i />{children}</span>;
}

export default function ClientesTablero({ apiGet, apiPost, onIrVista, renderFicha, cabecera, accion }) {
  const [sistemas, setSistemas] = useState(null);
  const [taller, setTaller] = useState(null);
  const [error, setError] = useState("");
  const [pestana, setPestana] = useState("hosteleria");
  const [elegida, setOpcion] = useState(null); // null = la primera pestaña de estado que tenga clientes
  const [buscar, setBuscar] = useState("");
  const [abierto, setAbierto] = useState(null); // { tipo: "sis" | "taller", c }

  const cargar = useCallback(async () => {
    const [a, b] = await Promise.allSettled([apiGet("/central/clientes"), apiGet("/central/clientes-taller")]);
    setSistemas(a.status === "fulfilled" ? a.value : []);
    setTaller(b.status === "fulfilled" ? b.value : []);
    setError(a.status === "rejected" && b.status === "rejected" ? "No se pudieron cargar los clientes." : "");
  }, [apiGet]);
  useEffect(() => { cargar(); const t = setInterval(cargar, 120000); return () => clearInterval(t); }, [cargar]);
  // Al cerrar una ficha se recarga la lista (p. ej. si le has activado un módulo, su cuota cambia)
  const habiaFicha = useRef(false);
  useEffect(() => { if (abierto) habiaFicha.current = true; else if (habiaFicha.current) { habiaFicha.current = false; cargar(); } }, [abierto, cargar]);
  useEffect(() => {
    if (!abierto) return undefined;
    const tecla = (e) => { if (e.key === "Escape") setAbierto(null); };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [abierto]);

  const sis = useMemo(() => (sistemas || []).map((l) => ({ ...l, _e: estadoSistema(l) })), [sistemas]);
  const t = buscar.trim().toLowerCase();

  if (!sistemas || !taller) return <div className="fz-cl-cargando">{error || "Cargando clientes…"}</div>;

  const esTaller = pestana === "taller";
  const estados = esTaller ? EST_TALLER : EST_SIS;
  const tonoDe = (e) => (estados.find(([k]) => k === e) || [])[2] || "";
  const nombreDe = (e) => (estados.find(([k]) => k === e) || [])[1] || "";
  const unoDe = (e) => (estados.find(([k]) => k === e) || [])[3] || "";
  const coincide = (txt) => !t || txt.toLowerCase().includes(t);

  // Lo que pide atención y lo que deja cada sistema (sale en los botones y bajo el título)
  const atencionSis = (k) => sis.filter((l) => l.sistema === k && (["suspendido", "atrasado", "retraso"].includes(l._e) || (l._e === "prueba" && pruebaApurada(l)))).length;
  const atencionTaller = taller.filter((c) => c.estado === "cobrar" || c.estado === "listo").length;
  const cuotasSis = (k) => sis.filter((l) => l.sistema === k && ["corriente", "atrasado", "retraso"].includes(l._e)).reduce((s, l) => s + (l.ingreso_mes_cents || 0), 0);

  const otros = [...new Set(sis.map((l) => l.sistema))].filter((k) => !ORDEN_SISTEMAS.includes(k));
  const selector = [
    ...[...ORDEN_SISTEMAS, ...otros].map((k) => [k, nombreSis(k), sis.filter((l) => l.sistema === k && l._e !== "baja" && l._e !== "inventado").length]),
  ];

  const base = esTaller
    ? taller.filter((c) => coincide(`${c.nombre} ${c.telefono || ""} ${c.email || ""} ${c.codigo || ""}`))
    : sis.filter((l) => l.sistema === pestana && coincide(`${l.nombre} ${l.contacto_nombre || ""} ${l.contacto_telefono || ""} ${l.contacto_email || ""} ${l.slug || ""}`));
  const estadoDe = (c) => (esTaller ? c.estado : c._e);
  const orden = Object.fromEntries(estados.map(([k], n) => [k, n]));
  // Sin «Todos»: si aún no has elegido estado, se abre el primero que tenga clientes (o el primero)
  const opcion = elegida || (estados.find(([e]) => base.some((c) => estadoDe(c) === e)) || estados[0])[0];
  // Buscando: salen los de este sistema que coincidan, sea cual sea su estado
  const lista = (t ? base : base.filter((c) => estadoDe(c) === opcion))
    .sort((a, b) => orden[estadoDe(a)] - orden[estadoDe(b)] || a.nombre.localeCompare(b.nombre, "es"));
  const total = esTaller
    ? (lista.some((c) => c.pendiente > 0) ? `${euros(lista.reduce((s, c) => s + (c.pendiente || 0), 0))} por cobrar` : "")
    : (lista.length ? `${eurosC(lista.reduce((s, l) => s + (l.ingreso_mes_cents || 0), 0))} al mes` : "");
  const elegir = (k) => { setPestana(k); setOpcion(null); };

  return (
    <div className="fz-cl">
      <ClientesSinClasificar apiGet={apiGet} apiPost={apiPost} onCambio={cargar} />
      {/* Arriba a la derecha: «Nuevo cliente» (da de alta en cualquier sistema sin salir de Central) */}
      {accion && <div className="fz-cl-acciones">{accion({ recargar: cargar, sistema: pestana })}</div>}
      {/* Sistema */}
      <div className="fz-cl-sistemas" role="tablist" aria-label="Sistema">
        {[...selector, ["taller", "Reparaciones", taller.length]].map(([k, n, num]) => {
          const Icono = ICONO_SISTEMA[k] || Layers;
          const at = k === "taller" ? atencionTaller : atencionSis(k);
          return (
            <button key={k} type="button" role="tab" aria-selected={pestana === k} className={`${pestana === k ? "on" : ""}${k === "taller" ? " taller" : ""}`} onClick={() => elegir(k)}>
              <span className="ico"><Icono size={17} strokeWidth={1.9} /></span>
              <span className="txt">
                <b>{n}</b>
                <small>{num} cliente{num === 1 ? "" : "s"}</small>
              </span>
              {at > 0 && <span className="alerta" title={`${at} por atender`}>{at}</span>}
            </button>
          );
        })}
      </div>

      {/* Estados y lista */}
      <section className="fz-cl-panel">
        <div className="fz-cl-estados" role="tablist" aria-label="Estado">
          {estados.map(([e, nombre, tono]) => {
            const n = base.filter((c) => estadoDe(c) === e).length;
            return (
              <button key={e} type="button" role="tab" aria-selected={!t && opcion === e} className={`${!t && opcion === e ? "on" : ""}${n && tono ? ` ${tono}` : ""}${n ? "" : " cero"}`} onClick={() => { setOpcion(e); setBuscar(""); }}>
                {nombre}<em>{n}</em>
              </button>
            );
          })}
          <label className="fz-cl-buscar">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder={`Buscar en ${nombreSis(pestana)}`} aria-label="Buscar cliente" />
          </label>
        </div>

        <div className="fz-cl-titulo">
          <div>
            <h3>{t ? `Resultados de «${buscar.trim()}» en ${nombreSis(pestana)}` : `${nombreSis(pestana)} · ${nombreDe(opcion)}`}</h3>
            {/* Resumen del sistema: cuántos clientes tiene, cuántos piden atención y lo que deja al mes */}
            <p>
              {esTaller ? (
                <>{taller.length} clientes en el taller
                  {atencionTaller > 0 && <> · <b className="mal">{atencionTaller} necesitan atención</b></>}
                  {taller.some((c) => c.pendiente > 0) && <> · {euros(taller.reduce((s, c) => s + (c.pendiente || 0), 0))} por cobrar en total</>}</>
              ) : (
                <>{sis.filter((l) => l.sistema === pestana && l._e !== "baja" && l._e !== "inventado").length} clientes en {nombreSis(pestana)}
                  {atencionSis(pestana) > 0 && <> · <b className="mal">{atencionSis(pestana)} necesitan atención</b></>}
                  {" · "}{eurosC(cuotasSis(pestana))} al mes en cuotas</>
              )}
            </p>
          </div>
          <span>{lista.length} cliente{lista.length === 1 ? "" : "s"}{total ? ` · ${total}` : ""}</span>
        </div>

        <div className="fz-cl-tabla" role="table">
          <div className="fz-cl-fila cab" role="row">
            <span role="columnheader">Cliente</span>
            <span role="columnheader">Situación</span>
            <span role="columnheader">Estado</span>
            <span role="columnheader" className="der">{esTaller ? "Importe" : "Cuota"}</span>
            <span />
          </div>
          {!lista.length && <div className="fz-cl-vacio">No hay clientes aquí ahora mismo.</div>}
          {lista.map((c) => {
            const e = estadoDe(c);
            const tono = !esTaller && e === "prueba" && pruebaApurada(c) ? "aviso" : tonoDe(e);
            return (
              <button key={`${esTaller ? "t" : "s"}${c.id}`} type="button" role="row" className="fz-cl-fila" onClick={() => setAbierto({ tipo: esTaller ? "taller" : "sis", c })}>
                <span className="cli">
                  <span className="ini">{iniciales(c.nombre)}</span>
                  <span><b>{c.nombre}</b>{!esTaller && (c.modulos || []).some((m) => m.clave === "resenas" && m.activo) && <em className="fz-cl-extra" title="Tiene activado el módulo de reseñas">★ Reseñas</em>}
                    {!esTaller && (c.modulos || []).some((m) => m.clave === "tarjeta" && m.activo) && <em className="fz-cl-extra" title="Tiene activada la tarjeta digital">📇 Tarjeta</em>}
                    {!esTaller && (c.modulos || []).some((m) => (m.clave === "web" || m.clave === "web_parking") && m.activo) && <em className="fz-cl-extra" title="Tiene activada su web">🌐 Web</em>}
                    {!esTaller && (c.modulos || []).some((m) => m.clave === "lavados" && m.activo) && <em className="fz-cl-extra" title="Tiene activado el lavadero">🧽 Lavados</em>}
                    {(c.modulos || []).some((m) => m.clave === "verifactu" && m.activo) && <em className="fz-cl-extra" title="Tiene contratado Veri*Factu (Hacienda)">🧾 Veri*Factu</em>}
                    {(c.modulos || []).some((m) => m.clave === "ventas_movil" && m.activo) && <em className="fz-cl-extra" title="El titular ve las ventas en su móvil">📱 Ventas en el móvil</em>}
                    <small>{esTaller ? [c.codigo, c.telefono].filter(Boolean).join(" · ") : [nombreSis(c.sistema), c.contacto_nombre, c.contacto_telefono].filter(Boolean).join(" · ")}</small>
                  </span>
                </span>
                <span className={`sit ${tono}`}>{esTaller ? c.detalle : plazoSistema(c, e)}</span>
                <span><Estado tono={tono}>{!esTaller && e === "prueba" && c.estado === "prueba_vencida" ? "Prueba terminada" : unoDe(e)}</Estado></span>
                <span className="der imp">
                  {esTaller
                    ? (c.pendiente > 0 ? <b className="mal">{euros(c.pendiente)}</b> : <span className="suave">{euros(c.gastado)} cobrados</span>)
                    : (c.ingreso_mes_cents > 0 ? <><b>{eurosC(c.ingreso_mes_cents)}</b><small>/mes</small></> : <span className="suave">—</span>)}
                </span>
                <span className="flecha" aria-hidden="true">›</span>
              </button>
            );
          })}
        </div>
      </section>

      {cabecera && <div className="fz-cl-pie">{cabecera}</div>}

      {abierto && (
        <>
          <div className="fz-cl-velo" onClick={() => setAbierto(null)} />
          <aside className={`fz-cl-ficha${abierto.tipo === "taller" ? "" : " ancha"}`} role="dialog" aria-label={`Ficha de ${abierto.c.nombre}`}>
            <div className="fz-cl-ficha-cab">
              <button type="button" className="x" onClick={() => setAbierto(null)} aria-label="Cerrar">✕</button>
              <span className="ini">{iniciales(abierto.c.nombre)}</span>
              <div>
                <small>{abierto.tipo === "taller" ? "Cliente del taller" : nombreSis(abierto.c.sistema)}</small>
                <h2>{abierto.c.nombre}</h2>
                {(() => {
                  const ests = abierto.tipo === "taller" ? EST_TALLER : EST_SIS;
                  const e = ests.find(([k]) => k === (abierto.tipo === "taller" ? abierto.c.estado : abierto.c._e));
                  if (!e) return null;
                  if (abierto.tipo !== "taller" && e[0] === "prueba") return <Estado tono={pruebaApurada(abierto.c) ? "aviso" : ""}>{abierto.c.estado === "prueba_vencida" ? "Prueba terminada" : "Mes de prueba"}</Estado>;
                  return <Estado tono={e[2]}>{e[3]}</Estado>;
                })()}
              </div>
            </div>
            <div className="fz-cl-ficha-cuerpo">
              {abierto.tipo === "taller" ? (
                <>
                  <dl className="fz-cl-datos">
                    <div><dt>Situación</dt><dd>{abierto.c.detalle}</dd></div>
                    <div><dt>Pendiente de cobro</dt><dd className={abierto.c.pendiente > 0 ? "mal" : ""}>{abierto.c.pendiente > 0 ? euros(abierto.c.pendiente) : abierto.c.estado === "cobrar" ? "Sin importe apuntado" : "Nada"}</dd></div>
                    <div><dt>Reparaciones</dt><dd>{abierto.c.reparaciones}</dd></div>
                    <div><dt>Cobrado en total</dt><dd>{euros(abierto.c.gastado)}</dd></div>
                    <div className="ancho"><dt>Contacto</dt><dd>{[abierto.c.telefono, abierto.c.email].filter(Boolean).join(" · ") || "—"}</dd></div>
                  </dl>
                  <div className="fz-cl-acc">
                    <button type="button" className="pri" onClick={() => { setAbierto(null); onIrVista?.("clientes"); }}>Abrir en Clientes del taller</button>
                    {abierto.c.telefono && (
                      <a href={`https://wa.me/34${String(abierto.c.telefono).replace(/\D/g, "").replace(/^34(?=\d{9}$)/, "")}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
                    )}
                    <button type="button" onClick={() => { setAbierto(null); onIrVista?.("reparaciones"); }}>Ver órdenes</button>
                  </div>
                </>
              ) : (
                renderFicha ? renderFicha(abierto.c.id, () => { setAbierto(null); cargar(); },
                  (d) => setAbierto((a) => a && { ...a, c: { ...a.c, ...d, _e: estadoSistema(d) } })) : null
              )}
            </div>
          </aside>
        </>
      )}
    </div>
  );
}
