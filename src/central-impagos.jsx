// Firztnet Central · Suspensión por impago (20/12/2026; condiciones y máximos, enero de 2027). Va dentro de «Cobros».
// Apagado: nada. Proponer: cada mañana a las 9:00 Central te dice a quién toca suspender y tú confirmas aquí.
// Automático: todavía cerrado (espera a que los pagos sean seguros de principio a fin). Antes de suspender, el
// servidor comprueba seis condiciones (central_extra.py). Al apuntar su pago en «Cobros», se reactiva solo.
import React, { useCallback, useEffect, useState } from "react";
import { Pause } from "lucide-react";

const NOMBRE_SISTEMA = {
  hosteleria: "Hostelería", peluquerias: "Peluquerías", talleres: "Talleres", parking: "Parking", viajes: "Viajes", reformas: "Reformas",
  logistica: "Logística", reciclaje: "Reciclaje", pos: "Punto de venta", finanzas: "Finanzas",
};
const ACCION = {
  suspender: { txt: "Listo para suspender", color: "#dc2626" },
  avisar: { txt: "Falta avisarle", color: "#d97706" },
  esperar: { txt: "Dentro del margen", color: "#2563eb" },
  nada: { txt: "No se suspende", color: "#64748b" },
  suspendido: { txt: "Suspendido por impago", color: "#7f1d1d" },
};
const MODOS = [["apagado", "Apagado"], ["proponer", "Proponer"], ["automatico", "Automático"]];
const fecha = (iso) => (iso ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("es-ES", { day: "2-digit", month: "short" }) : "");
const euros = (c) => `${((c || 0) / 100).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

export default function ImpagoAutomatico({ apiGet, apiPost, recargar }) {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");
  const [abierto, setAbierto] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    try { setDatos(await apiGet("/central/impagos")); setError(""); } catch (e) { setError(e.message); }
  }, [apiGet]);
  useEffect(() => { cargar(); }, [cargar, recargar]);

  async function guardar(cambio) {
    setGuardando(true);
    try { setDatos(await apiPost("/central/impagos/config", { ...datos.config, ...cambio })); setError(""); } catch (e) { setError(e.message); }
    setGuardando(false);
  }
  async function exento(c, valor) {
    try { setDatos(await apiPost(`/central/impagos/${c.id}/exento`, { exento: valor })); } catch (e) { setError(e.message); }
  }

  if (!datos) return error ? <div className="fz-imp-error">{error}</div> : null;
  const { config, clientes = [], exentos = [], pasa = [] } = datos;
  const listos = clientes.filter((c) => c.accion === "suspender");
  const pronto = clientes.filter((c) => c.accion === "avisar");

  function parar() {
    if (!config.parado && !window.confirm("¿Parar todas las suspensiones?\n\nCentral no suspenderá a nadie, ni aunque lo pidas a mano, hasta que vuelvas a permitirlas.")) return;
    guardar({ parado: !config.parado });
  }
  async function avisado(c) {
    setGuardando(true);
    try { setDatos(await apiPost(`/central/impagos/${c.id}/avisado`, {})); setError(""); } catch (e) { setError(e.message); }
    setGuardando(false);
  }
  async function suspender(c) {
    if (!window.confirm(`¿Suspender ${c.nombre}?\n\nDebe la cuota desde el ${fecha(c.renueva)} (${c.atraso} días). No podrá entrar en su sistema hasta que pague. Sus datos no se borran.`)) return;
    setGuardando(true);
    const ruta = `/central/impagos/${c.id}/suspender`;
    let fallo = "";
    try { await apiPost(ruta, {}); } catch (e) {
      if (e.message.startsWith("Se pasa el máximo") && window.confirm(`${e.message}.\n\n¿Suspender a ${c.nombre} de todas formas?`)) {
        try { await apiPost(ruta, { pasar_maximo: true }); } catch (e2) { fallo = e2.message; }
      } else fallo = e.message;
    }
    await cargar();
    if (fallo) setError(`${c.nombre}: ${fallo}`);
    setGuardando(false);
  }

  return (
    <section className={`fz-imp ${config.activo ? "on" : ""}`}>
      <div className="fz-imp-cab">
        <div className="fz-imp-icono" aria-hidden="true"><Pause size={18} strokeWidth={1.75} /></div>
        <div className="fz-imp-tit">
          <strong>Suspensión por impago</strong>
          <span>
            {config.parado ? "Parada: no se suspende a nadie, ni a mano. Reactivar sí se puede."
              : config.modo === "apagado" ? "Apagada: Central no suspende ni propone a nadie."
                : config.modo === "proponer" ? `A los ${config.dias} días sin pagar, Central te lo propone y tú confirmas. Al apuntar su pago, se reactiva solo.`
                  : `A los ${config.dias} días sin pagar se suspende solo, hasta ${config.max_dia} al día. Al apuntar su pago, se reactiva solo.`}
          </span>
        </div>
        <div className="fz-imp-cifras">
          {listos.length > 0 && <b style={{ background: "#dc2626" }}>{listos.length} por confirmar</b>}
          {pronto.length > 0 && <b style={{ background: "#d97706" }}>{pronto.length} con aviso</b>}
        </div>
        <div className="fz-imp-modos" role="group" aria-label="Modo de la suspensión por impago">
          {MODOS.map(([clave, texto]) => (
            <button key={clave} type="button" className={config.modo === clave ? "on" : ""} aria-pressed={config.modo === clave}
              disabled={guardando || (clave === "automatico" && !config.automatico_listo)}
              title={clave === "automatico" && !config.automatico_listo ? "Se abrirá cuando los pagos sean seguros de principio a fin" : undefined}
              onClick={() => config.modo !== clave && guardar({ modo: clave })}>{texto}</button>
          ))}
        </div>
        <button type="button" className={`fz-imp-parar ${config.parado ? "on" : ""}`} disabled={guardando} onClick={parar}>
          {config.parado ? "Volver a permitirlas" : "Parar todas las suspensiones"}
        </button>
        <button type="button" className="fz-imp-ver" onClick={() => setAbierto(!abierto)} aria-expanded={abierto}>
          {abierto ? "Ocultar" : "Ajustes y lista"}
        </button>
      </div>
      {error && <div className="fz-imp-error">{error}</div>}
      {abierto && (
        <div className="fz-imp-cuerpo">
          <div className="fz-imp-ajustes">
            <label>Días de margen tras vencer la cuota
              <input type="number" min="10" max="90" defaultValue={config.dias} key={`d${config.dias}`}
                onBlur={(e) => { const v = parseInt(e.target.value, 10); if (v && v !== config.dias) guardar({ dias: v, aviso_dias: Math.min(config.aviso_dias, v) }); }} />
            </label>
            <label>Avisar al cliente antes (días)
              <input type="number" min="0" max={config.dias} defaultValue={config.aviso_dias} key={`a${config.aviso_dias}`}
                onBlur={(e) => { const v = parseInt(e.target.value, 10); if (!Number.isNaN(v) && v !== config.aviso_dias) guardar({ aviso_dias: v }); }} />
            </label>
            <label>Máximo al día
              <input type="number" min="0" max="50" defaultValue={config.max_dia} key={`m${config.max_dia}`}
                onBlur={(e) => { const v = parseInt(e.target.value, 10); if (!Number.isNaN(v) && v !== config.max_dia) guardar({ max_dia: v }); }} />
            </label>
            <label>Máximo por sistema (%)
              <input type="number" min="1" max="100" defaultValue={config.max_pct} key={`p${config.max_pct}`}
                onBlur={(e) => { const v = parseInt(e.target.value, 10); if (v && v !== config.max_pct) guardar({ max_pct: v }); }} />
            </label>
            <p>Solo se puede suspender a quien debe la cuota en dos días distintos, recibió el aviso hace 3 días o más y no tiene ningún pago a medias,
              y solo si su sistema mandó sus datos hace menos de 1 hora. Por sistema siempre se permite al menos 1.
              El punto de venta ya se bloquea solo con sus días de gracia.</p>
          </div>
          {pasa.length > 0 && <div className="fz-imp-aviso">⚠️ Son más de lo normal: {pasa.join("; ")}. Revísalo bien antes de confirmar.</div>}
          {clientes.length === 0
            ? <div className="fz-imp-vacio">✓ Nadie tiene la cuota vencida.</div>
            : (
              <ul className="fz-imp-lista">
                {clientes.map((c) => {
                  const a = ACCION[c.accion];
                  return (
                    <li key={c.id}>
                      <span className="pt" style={{ background: a.color }} />
                      <div className="q">
                        <strong>{c.nombre}</strong> <small>· {NOMBRE_SISTEMA[c.sistema] || c.sistema}</small>
                        <div>
                          {c.accion === "suspendido"
                            ? (c.reactivacion_pendiente ? "Ha pagado, pero su sistema no responde: se intenta cada 10 minutos" : `Cuota del ${fecha(c.renueva)} · al apuntar su pago se reactiva solo`)
                            : `Vencida el ${fecha(c.renueva)} (${c.atraso} día${c.atraso === 1 ? "" : "s"})${c.importe_cents ? ` · ${euros(c.importe_cents)}` : ""}`}
                          {(c.accion === "avisar" || c.accion === "esperar") && ` · se podría suspender desde el ${fecha(c.suspende_el)}`}
                          {c.motivo_no && ` · ${c.motivo_no}`}
                          {c.avisado_el && ` · avisado el ${fecha(c.avisado_el)}`}
                        </div>
                      </div>
                      <span className="tag" style={{ color: a.color, borderColor: a.color }}>{a.txt}</span>
                      {c.accion === "suspender" && config.activo && !config.parado && (
                        <button type="button" className="fz-imp-parar" disabled={guardando} onClick={() => suspender(c)}>Suspender</button>
                      )}
                      {c.accion === "avisar" && !c.avisado && (
                        <button type="button" className="fz-imp-ver" disabled={guardando} onClick={() => avisado(c)}>Ya le he avisado</button>
                      )}
                      {c.accion !== "suspendido" && (
                        <label className="ex"><input type="checkbox" checked={c.exento} onChange={(e) => exento(c, e.target.checked)} /> No suspender nunca</label>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          {exentos.length > 0 && (
            <div className="fz-imp-exentos">Nunca se suspenden: {exentos.map((c) => (
              <button key={c.id} type="button" onClick={() => exento(c, false)} title="Quitar de la lista">{c.nombre} ✕</button>
            ))}</div>
          )}
        </div>
      )}
    </section>
  );
}
