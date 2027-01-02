// Firztnet Central · Suspensiones (10/12/2026): suspender o reactivar a un cliente de tus sistemas
// sin entrar en su panel de superadministrador. La orden va a su sistema y allí queda apuntada.
// Sus datos no se borran nunca: suspendido, el local ve «Servicio suspendido» hasta que lo reactives.
import React, { useCallback, useEffect, useState } from "react";
import "./central.css";

const NOMBRE_SISTEMA = {
  hosteleria: "Hostelería", peluquerias: "Peluquerías", talleres: "Talleres", parking: "Parking", viajes: "Viajes", reformas: "Reformas", logistica: "Logística", reciclaje: "Reciclaje", pos: "Punto de venta", finanzas: "Finanzas", campus: "Campus",
};
const COLOR_SISTEMA = { hosteleria: "#f97316", peluquerias: "#ec4899", talleres: "#2563eb", parking: "#ca8a04", viajes: "#e2563b", reformas: "#8b5cf6", logistica: "#14b8a6", reciclaje: "#22c55e", pos: "#3b82f6", finanzas: "#10b981" };
const MOTIVOS = ["Impago", "Lo pide el cliente", "Uso indebido"];
const euros = (c) => `${Math.round((c || 0) / 100).toLocaleString("es-ES")} €`;

function acceso(c) {
  if (c.estado === "suspendido") return { txt: "Suspendido", color: "#dc2626", que: c.motivo_suspension || "No puede entrar" };
  if (c.estado === "prueba_vencida") return { txt: "Prueba terminada", color: "#64748b", que: "No puede entrar hasta que se active" };
  if (c.clase === "prueba") return { txt: "De prueba", color: "#64748b", que: "Cliente de prueba: no cuenta" };
  if (c.tramo === "retraso") return { txt: "Con retraso", color: "#d97706", que: "Entra; está en su margen, hasta el día 10 de su cuota" };
  if (c.tramo === "vencido") return { txt: "Cuota vencida", color: "#d97706", que: "Entra, con aviso de pago" };
  if (c.estado === "prueba") return { txt: "En prueba", color: "#6366f1", que: c.dias !== null ? `Entra; le quedan ${c.dias} días de prueba` : "Entra" };
  return { txt: "Activo", color: "#059669", que: "Entra con normalidad" };
}

export default function SuspensionesView({ apiGet, apiPost, onIrVista }) {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");
  const [elegido, setElegido] = useState(null); // cliente al que vas a suspender
  const [motivo, setMotivo] = useState(MOTIVOS[0]);
  const [detalle, setDetalle] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState(null); // { ok, texto }
  const [filtro, setFiltro] = useState("todos");

  const cargar = useCallback(() => apiGet("/central/suspensiones").then((d) => { setDatos(d); setError(""); }).catch(() => setError("No se pudo cargar la lista.")), [apiGet]);
  useEffect(() => { cargar(); }, [cargar]);

  async function ordenar(c, accion, motivoFinal) {
    setEnviando(true); setAviso(null);
    try {
      const r = await apiPost(`/central/suspensiones/${c.id}`, { accion, motivo: motivoFinal || "" });
      setAviso({ ok: true, texto: accion === "suspender" ? `${c.nombre} queda suspendido. Sus datos siguen guardados.` : `${c.nombre} vuelve a funcionar (${r.estado === "prueba" ? "en prueba" : "activo"}).` });
      setElegido(null); setDetalle("");
      cargar();
    } catch (e) {
      setAviso({ ok: false, texto: e.message || "No se pudo hacer el cambio" });
    } finally {
      setEnviando(false);
    }
  }
  function suspender() {
    const texto = [motivo, detalle.trim()].filter(Boolean).join(": ");
    if (!window.confirm(`¿Suspender ${elegido.nombre}?\n\nNo podrá entrar en su sistema hasta que lo reactives. Sus datos no se borran.\nMotivo: ${texto}`)) return;
    ordenar(elegido, "suspender", texto);
  }
  function reactivar(c) {
    if (!window.confirm(`¿Reactivar ${c.nombre}? Podrá volver a entrar en su sistema ahora mismo.`)) return;
    ordenar(c, "reactivar");
  }

  if (!datos) return <div className="fz-c-vacio">{error || "Cargando…"}</div>;
  const clientes = datos.clientes || [];
  const cuenta = (f) => clientes.filter(f).length;
  const resumen = [
    ["todos", "Todos", clientes.length, "#334155"],
    ["activos", "Activos", cuenta((c) => c.estado === "activo"), "#059669"],
    ["prueba", "En prueba", cuenta((c) => c.estado === "prueba"), "#6366f1"],
    ["vencida", "Con cuota vencida", cuenta((c) => acceso(c).txt === "Cuota vencida"), "#d97706"],
    ["suspendidos", "Suspendidos", cuenta((c) => c.estado === "suspendido"), "#dc2626"],
  ];
  const visibles = clientes.filter((c) => filtro === "todos" || (filtro === "activos" && c.estado === "activo") || (filtro === "prueba" && c.estado === "prueba")
    || (filtro === "vencida" && acceso(c).txt === "Cuota vencida") || (filtro === "suspendidos" && c.estado === "suspendido"));

  return (
    <div className="fz-s">
      <p className="fz-s-intro">Suspende o reactiva a cualquier cliente de <b>Hostelería</b>, <b>Peluquerías</b>, <b>Talleres</b>, <b>Parking</b>, <b>Viajes</b>, <b>Reformas</b>, <b>Logística</b>, <b>Reciclaje</b>, <b>Finanzas</b> y las tiendas del <b>Punto de venta</b> desde aquí. Sus datos no se borran nunca: suspendido, ve «Servicio suspendido» al entrar hasta que lo reactives (en Reciclaje, también su web pública; en el Punto de venta, la tienda deja de poder vender en su próxima conexión, pero puede consultar sus datos).
        Las tiendas del punto de venta se suspenden en <button type="button" onClick={() => onIrVista("punto-venta")}>Clientes → Tiendas</button>.</p>
      {aviso && <div className={`fz-s-aviso ${aviso.ok ? "ok" : "mal"}`}>{aviso.ok ? "✓ " : ""}{aviso.texto}</div>}

      <div className="fz-s-resumen">
        {resumen.map(([k, l, n, c]) => (
          <button key={k} type="button" className={`fz-c-vidrio ${filtro === k ? "fz-on" : ""}`} style={{ "--c": c }} onClick={() => setFiltro(k)}>
            <small>{l}</small><b>{n}</b>
          </button>
        ))}
      </div>

      <div className="fz-s-cuerpo">
        <div className="fz-c-vidrio fz-s-tabla">
          {!visibles.length && <div className="fz-c-vacio">No hay clientes en este grupo.</div>}
          {visibles.map((c) => {
            const a = acceso(c);
            return (
              <div key={c.id} className={`fz-s-fila${elegido?.id === c.id ? " fz-on" : ""}`}>
                <span className="fz-c-marca" style={{ background: COLOR_SISTEMA[c.sistema] || "#6366f1" }}>{(NOMBRE_SISTEMA[c.sistema] || c.sistema || "?").slice(0, 1)}</span>
                <span className="fz-s-quien"><b>{c.nombre}</b><small>{NOMBRE_SISTEMA[c.sistema] || c.sistema}{c.importe_cents ? ` · ${euros(c.importe_cents)}/mes` : ""}</small></span>
                <span className="fz-c-chip" style={{ "--c": a.color }}>{a.txt}</span>
                <span className="fz-s-que">{a.que}</span>
                <span className="fz-s-acc">
                  {!c.se_puede ? <small className="fz-s-nota">Desde su panel</small>
                    : c.estado === "suspendido" ? <button type="button" className="fz-s-btn ok" disabled={enviando} onClick={() => reactivar(c)}>Reactivar</button>
                      : <button type="button" className="fz-s-btn mal" disabled={enviando} onClick={() => { setElegido(c); setAviso(null); }}>Suspender</button>}
                </span>
              </div>
            );
          })}
        </div>

        <div className="fz-s-lado">
          <div className="fz-c-vidrio fz-s-caja">
            {!elegido ? (
              <>
                <h3>Suspender a un cliente</h3>
                <p className="fz-c-vacio" style={{ padding: 0 }}>Pulsa «Suspender» en la lista para elegir a quién. Te pediremos el motivo y lo confirmarás antes de hacerlo.</p>
              </>
            ) : (
              <>
                <h3>Suspender a {elegido.nombre}</h3>
                <div className="fz-s-label">Motivo</div>
                <div className="fz-s-chips">
                  {MOTIVOS.map((m) => <button key={m} type="button" className={motivo === m ? "fz-on" : ""} onClick={() => setMotivo(m)}>{m}</button>)}
                </div>
                <div className="fz-s-label">Detalle (lo verás tú y su panel de superadministrador)</div>
                <input className="fz-s-input" value={detalle} maxLength={150} onChange={(e) => setDetalle(e.target.value)} placeholder="Por ejemplo: cuota de diciembre sin pagar" />
                <ul className="fz-s-lista">
                  <li>No podrá entrar en su sistema (ni el personal ni los aparatos).</li>
                  <li>Sus datos, su carta y sus ventas quedan guardados.</li>
                  <li>Lo reactivas con un botón cuando quieras.</li>
                </ul>
                <div className="fz-s-botones">
                  <button type="button" className="fz-s-btn" onClick={() => setElegido(null)}>Cancelar</button>
                  <button type="button" className="fz-s-btn mal fuerte" disabled={enviando} onClick={suspender}>{enviando ? "Suspendiendo…" : "Suspender ahora"}</button>
                </div>
              </>
            )}
          </div>
          <div className="fz-c-vidrio fz-s-caja">
            <h3>Historial</h3>
            {!(datos.historial || []).length && <div className="fz-c-vacio" style={{ padding: 0 }}>Todavía no hay suspensiones.</div>}
            {(datos.historial || []).map((h, i) => (
              <div key={i} className="fz-s-hist">
                <i style={{ background: h.tipo === "suspendido" ? "#dc2626" : "#059669" }} />
                <span><b>{h.nombre}</b> {h.tipo === "suspendido" ? "suspendido" : `reactivado (${h.tipo === "prueba" ? "en prueba" : "activo"})`}
                  <small>{new Date(h.fecha).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · {NOMBRE_SISTEMA[h.sistema] || h.sistema}</small></span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
