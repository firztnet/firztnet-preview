// Firztnet Central · Suspensión automática por impago (20/12/2026). Va dentro de «Cobros».
// Tú lo enciendes y eliges los días de margen. Cada mañana a las 9:00 Central suspende a quien pase de ese
// margen sin pagar y, unos días antes, se lo avisa (correo) y te lo cuenta por Telegram. Al apuntar su pago
// en «Cobros», si lo suspendió Central por esto, se reactiva solo. Aquí ves a quién le toca antes de encenderlo.
import React, { useCallback, useEffect, useState } from "react";

const NOMBRE_SISTEMA = {
  hosteleria: "Hostelería", peluquerias: "Peluquerías", talleres: "Talleres", parking: "Parking", viajes: "Viajes", reformas: "Reformas",
  logistica: "Logística", reciclaje: "Reciclaje", pos: "Punto de venta", finanzas: "Finanzas",
};
const ACCION = {
  suspender: { txt: "Se suspende en la próxima ronda (9:00)", color: "#dc2626" },
  avisar: { txt: "Aviso antes de suspender", color: "#d97706" },
  esperar: { txt: "Dentro del margen", color: "#2563eb" },
  nada: { txt: "No se suspende", color: "#64748b" },
  suspendido: { txt: "Suspendido por impago", color: "#7f1d1d" },
};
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
  const { config, clientes = [], exentos = [] } = datos;
  const mañana = clientes.filter((c) => c.accion === "suspender");
  const pronto = clientes.filter((c) => c.accion === "avisar");

  function encender() {
    if (!config.activo && mañana.length
      && !window.confirm(`Al encenderlo, en la próxima ronda (9:00) se suspenderán ${mañana.length} cliente(s): ${mañana.map((c) => c.nombre).join(", ")}.\n\n¿Encender la suspensión automática?`)) return;
    guardar({ activo: !config.activo });
  }

  return (
    <section className={`fz-imp ${config.activo ? "on" : ""}`}>
      <div className="fz-imp-cab">
        <div className="fz-imp-icono" aria-hidden="true">{config.activo ? "⛔" : "⏸️"}</div>
        <div className="fz-imp-tit">
          <strong>Suspensión automática por impago</strong>
          <span>
            {config.activo
              ? `Encendida: a los ${config.dias} días sin pagar se suspende solo${config.aviso_dias ? `, con aviso ${config.aviso_dias} día(s) antes` : ""}. Al apuntar su pago, se reactiva solo.`
              : "Apagada: Central no suspende a nadie. Enciéndela para no tener que hacerlo tú."}
          </span>
        </div>
        <div className="fz-imp-cifras">
          {mañana.length > 0 && <b style={{ background: "#dc2626" }}>{mañana.length} a las 9:00</b>}
          {pronto.length > 0 && <b style={{ background: "#d97706" }}>{pronto.length} con aviso</b>}
        </div>
        <button type="button" className={`fz-imp-switch ${config.activo ? "on" : ""}`} role="switch" aria-checked={config.activo}
          aria-label="Suspensión automática por impago" disabled={guardando} onClick={encender}><i /></button>
        <button type="button" className="fz-imp-ver" onClick={() => setAbierto(!abierto)} aria-expanded={abierto}>
          {abierto ? "Ocultar" : "Ajustes y lista"}
        </button>
      </div>
      {error && <div className="fz-imp-error">{error}</div>}
      {abierto && (
        <div className="fz-imp-cuerpo">
          <div className="fz-imp-ajustes">
            <label>Días de margen tras vencer la cuota
              <input type="number" min="1" max="90" defaultValue={config.dias} key={`d${config.dias}`}
                onBlur={(e) => { const v = parseInt(e.target.value, 10); if (v && v !== config.dias) guardar({ dias: v, aviso_dias: Math.min(config.aviso_dias, v) }); }} />
            </label>
            <label>Avisar al cliente antes (días)
              <input type="number" min="0" max={config.dias} defaultValue={config.aviso_dias} key={`a${config.aviso_dias}`}
                onBlur={(e) => { const v = parseInt(e.target.value, 10); if (!Number.isNaN(v) && v !== config.aviso_dias) guardar({ aviso_dias: v }); }} />
            </label>
            <p>El aviso le llega por correo si tiene y tú recibes un Telegram cada mañana con los avisados y los suspendidos.
              No se toca a quien no paga cuota, a los marcados «no suspender nunca» ni a quien su sistema no manda datos hace 2 días.
              El punto de venta ya se bloquea solo con sus días de gracia.</p>
          </div>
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
                            ? `Cuota del ${fecha(c.renueva)} · al apuntar su pago se reactiva solo`
                            : `Vencida el ${fecha(c.renueva)} (${c.atraso} día${c.atraso === 1 ? "" : "s"})${c.importe_cents ? ` · ${euros(c.importe_cents)}` : ""}`}
                          {(c.accion === "avisar" || c.accion === "esperar") && ` · se suspende el ${fecha(c.suspende_el)}`}
                          {c.motivo_no && ` · ${c.motivo_no}`}
                          {c.avisado && " · ya avisado"}
                        </div>
                      </div>
                      <span className="tag" style={{ color: a.color, borderColor: a.color }}>{a.txt}</span>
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
