// Firztnet Central · Suspensiones (10/12/2026): suspender o reactivar a un cliente de tus sistemas
// sin entrar en su panel de superadministrador. La orden va a su sistema y allí queda apuntada.
// Sus datos no se borran nunca: suspendido, el local ve «Servicio suspendido» hasta que lo reactives.
import React, { useCallback, useEffect, useState } from "react";
import { History, Pause } from "lucide-react";
import { Aviso, Barra, Boton, Buscar, Carta, Derecha, Etiqueta, Fila, Filas, Filtros, Pagina, Quien, Vacio } from "./central-piezas.jsx";
import "./central.css";

const NOMBRE_SISTEMA = {
  hosteleria: "Hostelería", peluquerias: "Peluquerías", talleres: "Talleres", parking: "Parking", viajes: "Viajes", reformas: "Reformas", logistica: "Logística", reciclaje: "Reciclaje", pos: "Punto de venta", finanzas: "Finanzas", campus: "Campus",
};
const MOTIVOS = ["Impago", "Lo pide el cliente", "Uso indebido"];
const euros = (c) => `${Math.round((c || 0) / 100).toLocaleString("es-ES")} €`;

function acceso(c) {
  if (c.estado === "suspendido") return { txt: "Suspendido", tono: "mal", que: c.motivo_suspension || "No puede entrar" };
  if (c.estado === "prueba_vencida") return { txt: "Prueba terminada", tono: "", que: "No puede entrar hasta que se active" };
  if (c.clase === "prueba") return { txt: "De prueba", tono: "", que: "Cliente de prueba: no cuenta" };
  if (c.tramo === "retraso") return { txt: "Con retraso", tono: "ojo", que: "Entra; está en su margen, hasta el día 10 de su cuota" };
  if (c.tramo === "vencido") return { txt: "Cuota vencida", tono: "ojo", que: "Entra, con aviso de pago" };
  if (c.estado === "prueba") return { txt: "En prueba", tono: "azul", que: c.dias !== null ? `Entra; le quedan ${c.dias} días de prueba` : "Entra" };
  return { txt: "Activo", tono: "bien", que: "Entra con normalidad" };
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
  const [buscar, setBuscar] = useState("");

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

  if (!datos) return <Vacio>{error || "Cargando…"}</Vacio>;
  const q = buscar.trim().toLowerCase();
  const clientes = (datos.clientes || []).filter((c) => !q || `${c.nombre} ${NOMBRE_SISTEMA[c.sistema] || c.sistema}`.toLowerCase().includes(q));
  const ENTRA = {
    todos: () => true, activos: (c) => c.estado === "activo", prueba: (c) => c.estado === "prueba",
    vencida: (c) => acceso(c).txt === "Cuota vencida", suspendidos: (c) => c.estado === "suspendido",
  };
  const opciones = [["todos", "Todos"], ["activos", "Activos"], ["prueba", "En prueba"], ["vencida", "Con cuota vencida", "ojo"], ["suspendidos", "Suspendidos", "mal"]]
    .map(([k, texto, tono]) => [k, texto, clientes.filter(ENTRA[k]).length, tono]);
  const visibles = clientes.filter(ENTRA[filtro]);
  const historial = datos.historial || [];

  return (
    <Pagina>
      <Aviso tono={aviso?.ok ? "bien" : "mal"}>{aviso && `${aviso.ok ? "✓ " : ""}${aviso.texto}`}</Aviso>
      <div className="fzs-dos">
        <Carta>
          <Barra>
            <Filtros etiqueta="Estado" valor={filtro} onElegir={setFiltro} opciones={opciones} />
            <Derecha><Buscar valor={buscar} onCambio={setBuscar} /></Derecha>
          </Barra>
          <Filas columnas="minmax(190px,1.4fr) 132px minmax(120px,1.1fr) 104px">
            {visibles.map((c) => {
              const a = acceso(c);
              const abierto = elegido?.id === c.id;
              return (
                <React.Fragment key={c.id}>
                  <Fila className={abierto ? "fzs-on" : ""}>
                    <Quien sistema={c.sistema} nombre={c.nombre} sub={`${NOMBRE_SISTEMA[c.sistema] || c.sistema}${c.importe_cents ? ` · ${euros(c.importe_cents)}/mes` : ""}`} />
                    <span><Etiqueta tono={a.tono}>{a.txt}</Etiqueta></span>
                    <div className="fzs-tx">{a.que}</div>
                    <div className="fzs-acc">
                      {!c.se_puede ? <small className="fzs-tx">Desde su panel</small>
                        : c.estado === "suspendido" ? <Boton tipo="bien" disabled={enviando} onClick={() => reactivar(c)}>Reactivar</Boton>
                          : <Boton tipo="mal" disabled={enviando} aria-expanded={abierto} onClick={() => { setElegido(abierto ? null : c); setAviso(null); }}>Suspender</Boton>}
                    </div>
                  </Fila>
                  {/* El motivo se pide aquí mismo, debajo del cliente: en el móvil quedaba al final de la página */}
                  {abierto && (
                    <div className="fzs-detalle fzs-suspender" role="group" aria-label={`Suspender a ${c.nombre}`}>
                      <Filtros etiqueta="Motivo" valor={motivo} onElegir={setMotivo} opciones={MOTIVOS.map((m) => [m, m])} />
                      <label className="fzs-campo">Detalle (lo verás tú y su panel de superadministrador)
                        <input value={detalle} maxLength={150} autoFocus onChange={(e) => setDetalle(e.target.value)} placeholder="Por ejemplo: cuota de diciembre sin pagar" />
                      </label>
                      <div className="fzs-tx">No podrá entrar en su sistema, ni el personal ni los aparatos. Sus datos y sus ventas quedan guardados, y lo reactivas cuando quieras.</div>
                      <div className="fzs-acc">
                        <Boton onClick={() => setElegido(null)}>Cancelar</Boton>
                        <Boton tipo="fuerte" Icono={Pause} disabled={enviando} onClick={suspender}>{enviando ? "Suspendiendo…" : "Suspender ahora"}</Boton>
                      </div>
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </Filas>
          {!visibles.length && <Vacio Icono={Pause}>{q ? `Ningún cliente coincide con «${buscar}».` : "No hay clientes en este grupo."}</Vacio>}
          <p className="fzs-nota">Sus datos no se borran nunca: suspendido, ve «Servicio suspendido» hasta que lo reactives (en Reciclaje, también su web pública).
            Las tiendas del punto de venta se suspenden en <button type="button" onClick={() => onIrVista("punto-venta")}>Paneles → Punto de venta</button>: dejan de vender en su próxima conexión, pero pueden consultar sus datos.</p>
        </Carta>

        <Carta titulo="Historial" Icono={History} className="fzs-pega">
          {!historial.length && <Vacio>Todavía no hay suspensiones.</Vacio>}
          {historial.length > 0 && (
            <div className="fzs-cuerpo fzs-actividad">
              {historial.map((h, i) => (
                <div key={i} className="fzs-linea fzs-alta">
                  <i className={`fzs-punto fzs-p-${h.tipo === "suspendido" ? "mal" : "bien"}`} />
                  <span title={h.nombre}><b>{h.nombre}</b><small className="fzs-sub">{h.tipo === "suspendido" ? "Suspendido" : `Reactivado (${h.tipo === "prueba" ? "en prueba" : "activo"})`} · {new Date(h.fecha).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · {NOMBRE_SISTEMA[h.sistema] || h.sistema}</small></span>
                </div>
              ))}
            </div>
          )}
        </Carta>
      </div>
    </Pagina>
  );
}
