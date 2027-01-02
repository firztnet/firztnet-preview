// Firztnet Central · Clientes reales o de prueba, y su día de pago (enero de 2027).
// Un cliente «de prueba» no cuenta en ninguna cifra, no se le cobra, no se le avisa y nunca sale para suspender.
// No es lo mismo que el mes de prueba gratis de un cliente real. Las reglas están en el servidor (app/cuotas.py).
import React, { useCallback, useEffect, useState } from "react";
import "./central.css";

const NOMBRE = {
  hosteleria: "Hostelería", peluquerias: "Peluquerías", talleres: "Talleres", parking: "Parking", viajes: "Viajes",
  reformas: "Reformas", logistica: "Logística", reciclaje: "Reciclaje", pos: "Punto de venta", finanzas: "Finanzas",
};
const ESTADO = { activo: "Activo", prueba: "Mes de prueba gratis", prueba_vencida: "Prueba terminada", suspendido: "Suspendido" };
const euros = (c) => `${((c || 0) / 100).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const dia = (iso) => new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });
export const DIAS_PAGO = Array.from({ length: 28 }, (_, n) => n + 1);

/** Guarda la clase de uno o varios. Si alguno ya te ha pagado, pregunta antes de pasarlo a «de prueba». */
async function guardarClases(apiPost, clases) {
  const r = await apiPost("/central/clientes/clase", { clases });
  if (r.por_confirmar.length) {
    const quienes = r.por_confirmar.map((c) => `· ${c.nombre}: ${c.pagos} ${c.pagos === 1 ? "cobro" : "cobros"}, ${euros(c.total_cents)}`).join("\n");
    if (window.confirm(`Ya tienen cobros apuntados:\n\n${quienes}\n\n¿Seguro que son de prueba? Sus cobros siguen en «Ventas»: si no fueron de verdad, anúlalos allí.`)) {
      const ids = r.por_confirmar.map((c) => c.id);
      await apiPost("/central/clientes/clase", { clases: Object.fromEntries(ids.map((i) => [i, "prueba"])), confirmados: ids });
    }
  }
}

export function BotonesClase({ valor, onElegir, disabled, nombre }) {
  return (
    <div className="fz-clase" role="group" aria-label={`Tipo de cliente${nombre ? `: ${nombre}` : ""}`}>
      <button type="button" className={valor === "real" ? "real" : ""} aria-pressed={valor === "real"} disabled={disabled} onClick={() => onElegir("real")}>Real</button>
      <button type="button" className={valor === "prueba" ? "prueba" : ""} aria-pressed={valor === "prueba"} disabled={disabled} onClick={() => onElegir("prueba")}>De prueba</button>
    </div>
  );
}

/** Aviso «tienes clientes sin clasificar» y la lista para hacerlo de una vez. Sin ninguno, no sale nada. */
export function ClientesSinClasificar({ apiGet, apiPost, onCambio }) {
  const [lista, setLista] = useState([]);
  const [abierto, setAbierto] = useState(false);
  const [elegidos, setElegidos] = useState({});
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const cargar = useCallback(() => apiGet("/central/clientes").then((l) => setLista((l || []).filter((c) => c.estado !== "baja" && !c.clase))).catch(() => {}), [apiGet]);
  useEffect(() => { cargar(); const t = setInterval(cargar, 120000); return () => clearInterval(t); }, [cargar]);
  useEffect(() => {
    if (!abierto) return undefined;
    const tecla = (e) => { if (e.key === "Escape" && !enviando) setAbierto(false); };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [abierto, enviando]);

  async function guardar() {
    setEnviando(true); setError("");
    try { await guardarClases(apiPost, elegidos); setElegidos({}); setAbierto(false); onCambio?.(); } catch (e) { setError(e.message); }
    await cargar();
    setEnviando(false);
  }

  if (!lista.length) return null;
  const marcados = lista.filter((c) => elegidos[c.id]).length;
  return (
    <>
      <section className="fz-sin-clase" aria-label="Clientes sin clasificar">
        <div>
          <b>{lista.length === 1 ? "1 cliente sin clasificar" : `${lista.length} clientes sin clasificar`}</b>
          <span>Di cuáles son reales y cuáles de prueba. Hasta entonces cuentan como reales y las cifras no son exactas.</span>
        </div>
        <button type="button" className="fz-c-btn pri" onClick={() => setAbierto(true)}>Clasificar</button>
      </section>
      {abierto && (
        <>
          <div className="fz-cl-velo" onClick={() => !enviando && setAbierto(false)} />
          <div className="fz-pago fz-clasificar" role="dialog" aria-modal="true" aria-label="Clasificar clientes">
            <h3>¿Real o de prueba?</h3>
            <p className="fz-pago-nota">Los de prueba dejan de contar en ingresos, cobros, avisos y suspensiones. Su sistema no cambia. Puedes cambiarlo cuando quieras en su ficha.</p>
            <ul>
              {lista.map((c) => (
                <li key={c.id}>
                  <div><b>{c.nombre}</b><small>{NOMBRE[c.sistema] || c.sistema} · {ESTADO[c.estado] || c.estado}{c.ingreso_mes_cents ? ` · ${euros(c.ingreso_mes_cents)} al mes` : ""}</small></div>
                  <BotonesClase nombre={c.nombre} valor={elegidos[c.id]} disabled={enviando} onElegir={(v) => setElegidos((x) => ({ ...x, [c.id]: v }))} />
                </li>
              ))}
            </ul>
            {error && <p className="fz-pago-ojo" role="alert">{error}</p>}
            <div className="fz-cua-bot">
              <button type="button" className="fz-c-btn pri" disabled={!marcados || enviando} onClick={guardar}>{enviando ? "Guardando…" : marcados ? `Guardar ${marcados} de ${lista.length}` : "Marca alguno"}</button>
              <button type="button" className="fz-c-btn" disabled={enviando} onClick={() => setAbierto(false)}>Cancelar</button>
            </div>
          </div>
        </>
      )}
    </>
  );
}

/** En la ficha: tipo de cliente y día de pago. */
export function ClaseYDiaDePago({ f, apiGet, apiPost, apiPatch, onCambiado }) {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const suDia = f.renueva ? Number(f.renueva.slice(8, 10)) : null;

  async function hacer(tarea) {
    setEnviando(true); setError("");
    try { await tarea(); onCambiado(await apiGet(`/central/clientes/${f.id}`)); } catch (e) { setError(e.message); }
    setEnviando(false);
  }
  const cambiarDia = (n) => hacer(async () => {
    const ruta = `/central/clientes/${f.id}/dia-pago`;
    try { await apiPatch(ruta, { dia: n }); } catch (e) {
      const d = e.data || {};
      if (!d.requiere_confirmacion) throw e;
      if (!window.confirm(`Su próxima cuota pasa del ${dia(d.antes)} al ${dia(d.nueva)}.\n\nSon ${d.dias} días más${d.importe_cents ? `, que valen ${euros(d.importe_cents)}. Cóbraselos aparte si quieres: aquí no se apunta nada` : ""}.\n\n¿Lo cambio?`)) return;
      await apiPatch(ruta, { dia: n, confirmar: true });
    }
  });

  return (
    <div className="fzb-caja fz-ficha-clase">
      <div>
        <small>Tipo de cliente</small>
        <BotonesClase valor={f.clase} disabled={enviando} onElegir={(v) => v !== f.clase && hacer(() => guardarClases(apiPost, { [f.id]: v }))} />
        <em>{f.clase === "prueba" ? "No cuenta en ninguna cifra, ni se le cobra ni se le avisa." : f.clase === "real" ? "Cuenta en tus cifras." : "Sin clasificar: cuenta como real."}</em>
      </div>
      {f.clase !== "prueba" && (
        <div>
          <small>Día de pago</small>
          <select aria-label="Día de pago" value={f.dia_pago || ""} disabled={enviando} onChange={(e) => e.target.value && cambiarDia(Number(e.target.value))}>
            <option value="">{suDia ? `El ${suDia} (el de su sistema)` : "Sin poner"}</option>
            {DIAS_PAGO.map((n) => <option key={n} value={n}>El {n} de cada mes</option>)}
          </select>
          <em className={f.dia_pago && suDia && suDia !== f.dia_pago ? "ojo" : ""}>
            {f.dia_pago && suDia && suDia !== f.dia_pago ? `En su sistema aún es el ${suDia}: cámbialo allí.` : "5 días para pagar y 5 más de margen."}
          </em>
        </div>
      )}
      {error && <p className="fz-pago-ojo" role="alert">{error}</p>}
    </div>
  );
}
