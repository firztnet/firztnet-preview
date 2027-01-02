// Firztnet Central · Apuntar un cobro y «Pagos en revisión» (enero de 2027).
// Cada ventana de cobro lleva un número propio: pulsar dos veces, o repetir porque falló internet, es un solo cobro.
// Si no se sabe si el sistema del cliente recibió un pago, no se manda otra vez a ciegas: sale aquí y decides tú.
import React, { useCallback, useEffect, useRef, useState } from "react";
import "./central.css";

const NOMBRE = {
  hosteleria: "Hostelería", peluquerias: "Peluquerías", talleres: "Talleres", parking: "Parking", viajes: "Viajes",
  reformas: "Reformas", logistica: "Logística", reciclaje: "Reciclaje", pos: "Punto de venta", finanzas: "Finanzas",
};
const euros = (c) => `${((c || 0) / 100).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const dia = (iso) => (iso ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("es-ES", { day: "2-digit", month: "short", year: "numeric" }) : "");
const hora = (iso) => new Date(iso).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
const hoy = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Madrid" });
const aNumero = (t) => Number(String(t).trim().replace(",", "."));
const numeroNuevo = () => `panel-${crypto.randomUUID()}`;
const METODOS = ["Bizum", "Transferencia", "Efectivo", "Tarjeta"];

// «cliente»: { nombre, importe_cents (de una cuota), meses_cuota, ultimo_cobro }. «enviar» recibe los datos y devuelve la respuesta.
export function VentanaCobro({ cliente: c, unidad = "cuota", sinCuotas = false, enviar, onHecho, onCerrar }) {
  const [id] = useState(numeroNuevo);
  const [cuotas, setCuotas] = useState(1);
  const [importe, setImporte] = useState(null); // null = lo que corresponde
  const [metodo, setMetodo] = useState(METODOS[0]);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const primero = useRef(null);
  const [desde, setDesde] = useState(c.primer_pago ? "dia_pago" : null); // de qué cuota es (solo Punto de venta)
  const [debe, setDebe] = useState(0); // cuotas que debe, si el servidor pregunta
  const parte = desde === "dia_pago" && c.primer_pago;
  const toca = parte ? c.primer_pago.importe_cents + c.importe_cents * (cuotas - 1) : (c.importe_cents || 0) * cuotas;
  const texto = importe ?? (toca ? (toca / 100).toFixed(2).replace(".", ",") : "");
  const valor = aNumero(texto);
  const meses = cuotas * (c.meses_cuota || 1);
  const deHoy = c.ultimo_cobro && c.ultimo_cobro.fecha === hoy();

  useEffect(() => {
    const antes = document.activeElement;
    primero.current?.focus();
    return () => antes?.focus?.();
  }, []);
  useEffect(() => {
    const tecla = (e) => { if (e.key === "Escape" && !enviando) onCerrar(); };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [enviando, onCerrar]);

  async function apuntar(e) {
    e.preventDefault();
    if (enviando) return;
    if (!(valor > 0)) { setError("Escribe cuánto te ha pagado."); return; }
    setEnviando(true); setError("");
    try {
      onHecho(await enviar({ cuotas, importe: valor, metodo, id_operacion: id, ...(desde ? { desde } : {}), ...(parte ? { dia_pago: c.primer_pago.dia } : {}) }));
    } catch (x) {
      if (x.data?.falta_elegir) { setDebe(x.data.cuotas_debidas); setDesde("atrasos"); setEnviando(false); return; }
      setError(`${x.message === "Failed to fetch" ? "No hay conexión con Central" : x.message}. Puedes pulsar otra vez en esta misma ventana: no se apuntará dos veces.`);
      setEnviando(false);
    }
  }

  return (
    <>
      <div className="fz-cl-velo" onClick={() => !enviando && onCerrar()} />
      <form className="fz-pago" role="dialog" aria-modal="true" aria-label={`Apuntar cobro de ${c.nombre}`} onSubmit={apuntar}>
        <h3>Apuntar cobro</h3>
        <p className="fz-pago-quien">{c.nombre}</p>
        {c.ultimo_cobro && (
          <p className={deHoy ? "fz-pago-ojo" : "fz-pago-nota"}>
            {deHoy ? "⚠️ Hoy ya le has apuntado un cobro de " : "Último cobro apuntado: "}{euros(c.ultimo_cobro.importe_cents)}{deHoy ? ". Sigue solo si es otro distinto." : `, el ${dia(c.ultimo_cobro.fecha)}.`}
          </p>
        )}
        {!sinCuotas && (
          <label><span>{unidad === "mes" ? "Meses" : "Cuotas"}</span>
            <select ref={primero} value={cuotas} onChange={(e) => setCuotas(Number(e.target.value))}>
              {Array.from({ length: 24 }, (_, n) => <option key={n} value={n + 1}>{n + 1}</option>)}
            </select>
          </label>
        )}
        {c.primer_pago && (
          <fieldset><legend>Es su primer pago</legend>
            <label><input type="radio" name="desde" checked={desde === "dia_pago"} onChange={() => { setDesde("dia_pago"); setImporte(null); }} />Paga cada día {c.primer_pago.dia}: ahora solo {c.primer_pago.dias} {c.primer_pago.dias === 1 ? "día" : "días"}, {euros(c.primer_pago.importe_cents)}</label>
            <label><input type="radio" name="desde" checked={desde === null} onChange={() => { setDesde(null); setImporte(null); }} />Mes completo desde hoy, {euros(c.importe_cents)}</label>
          </fieldset>
        )}
        {debe > 1 && (
          <fieldset role="alert"><legend>Debe {debe} cuotas. ¿Qué te paga?</legend>
            <label><input type="radio" name="desde" checked={desde === "atrasos"} onChange={() => setDesde("atrasos")} />Las más antiguas: le {debe - cuotas === 1 ? "queda" : "quedan"} {Math.max(0, debe - cuotas)} por pagar</label>
            <label><input type="radio" name="desde" checked={desde === "este_mes"} onChange={() => setDesde("este_mes")} />Solo desde este mes: se le perdonan las anteriores</label>
          </fieldset>
        )}
        <label><span>Importe total (€)</span>
          <input ref={sinCuotas ? primero : null} inputMode="decimal" maxLength={10} value={texto} onChange={(e) => setImporte(e.target.value)} />
        </label>
        <label><span>Cómo ha pagado</span>
          <select value={metodo} onChange={(e) => setMetodo(e.target.value)}>{METODOS.map((m) => <option key={m}>{m}</option>)}</select>
        </label>
        <p className="fz-pago-resumen">
          {valor > 0 ? <><b>{euros(Math.round(valor * 100))}</b>{sinCuotas ? "" : <>{parte ? ` hasta el ${dia(c.primer_pago.hasta)}${cuotas > 1 ? ` y ${cuotas - 1} ${cuotas === 2 ? "mes" : "meses"} más` : ""}` : ` por ${meses} ${meses === 1 ? "mes" : "meses"}`}</>}</> : "Falta el importe"}
        </p>
        {error && <p className="fz-pago-ojo" role="alert">{error}</p>}
        <div className="fz-cua-bot">
          <button type="submit" className="fz-c-btn pri" disabled={enviando}>{enviando ? "Apuntando…" : "Apuntar cobro"}</button>
          <button type="button" className="fz-c-btn" disabled={enviando} onClick={onCerrar}>Cancelar</button>
        </div>
      </form>
    </>
  );
}

// Dónde mirar en el panel de cada sistema mientras no sepa contestar él solo
function dondeMirar(p) {
  if (p.antiguo) return "Mira en su panel si la renovación ya se adelantó: este pago es de antes de tener número.";
  if (["reformas", "logistica"].includes(p.sistema)) return `En su panel, busca ${p.referencia} en la nota del pago. Si está, está aplicado.`;
  if (["finanzas", "reciclaje"].includes(p.sistema)) return `En su panel, busca ${p.referencia} en la nota del pago y comprueba también que «pagado hasta» ha avanzado.`;
  return "En su panel, mira en la actividad del cliente si hay un pago de Central de ese día y si la renovación ha avanzado.";
}

const TITULO = { revision: "No se sabe si llegó", no_enviado: "Sin mandar", rechazado: "Su sistema no lo aceptó", enviando: "Mandándose ahora" };

export function PagosEnRevision({ apiGet, apiPost, recargar, onCambio }) {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [ahora, setAhora] = useState(() => Date.now());
  const cargar = useCallback(() => apiGet("/central/pagos").then(setDatos).catch(() => {}), [apiGet]);
  useEffect(() => { cargar(); }, [cargar, recargar]);
  useEffect(() => { const t = setInterval(() => { setAhora(Date.now()); cargar(); }, 60000); return () => clearInterval(t); }, [cargar]);

  async function mover(p, accion, pregunta) {
    if (pregunta && !window.confirm(pregunta)) return;
    setEnviando(true); setError("");
    try {
      const r = await apiPost(`/central/pagos/${p.id}/${accion}`, {});
      if (r.estado === "aplicado") onCambio(`✓ Pago de ${p.nombre} aplicado${r.renueva ? `: renueva el ${dia(r.renueva)}` : ""}.`);
      else { setError(`${p.nombre}: ${r.motivo}`); onCambio(""); }
    } catch (e) { setError(e.message); }
    await cargar();
    setEnviando(false);
  }

  const abiertos = datos?.abiertos || [];
  const diferencias = datos?.diferencias || [];
  if (!abiertos.length && !diferencias.length) return null;
  return (
    <section className="fz-c-pieza fz-c-vidrio fz-cua fz-pagos" aria-label="Pagos en revisión">
      {abiertos.length > 0 && <h3>⚠️ Pagos en revisión</h3>}
      {abiertos.length > 0 && <p className="fz-pago-nota">Ya están cobrados y en «Ventas». Falta que su sistema los confirme. Mientras tanto no se suspende a nadie de esta lista.</p>}
      {error && <div className="fz-imp-error" role="alert">{error}</div>}
      {abiertos.map((p) => {
        const pronto = new Date(p.decidir_desde).getTime() > ahora;
        return (
          <div key={p.id} className="fz-cua-caso">
            <div className="fz-cua-tx">
              <b>{p.nombre}</b> · {NOMBRE[p.sistema] || p.sistema} · {euros(p.importe_cents)}{p.cuotas > 1 ? ` (${p.cuotas} cuotas)` : ""} · {dia(p.fecha)} · <code>{p.referencia}</code>
              <div><b>{TITULO[p.estado]}.</b> {p.motivo}</div>
              {p.estado === "revision" && !p.contesta && <small>{dondeMirar(p)}{pronto ? ` «No está» se puede pulsar a partir de las ${hora(p.decidir_desde)}.` : ""}</small>}
              {p.estado === "revision" && p.contesta && <small>Central se lo pregunta a su sistema cada 10 minutos.</small>}
            </div>
            <div className="fz-cua-bot">
              {p.estado === "revision" && p.contesta && <button type="button" className="fz-c-btn pri" disabled={enviando} onClick={() => mover(p, "consultar")}>Preguntar ahora</button>}
              {["no_enviado", "rechazado"].includes(p.estado) && <button type="button" className="fz-c-btn pri" disabled={enviando} onClick={() => mover(p, "enviar")}>Mandar a su sistema</button>}
              {p.estado !== "enviando" && <button type="button" className="fz-c-btn" disabled={enviando}
                onClick={() => mover(p, "aplicado", `¿Has comprobado en su panel que este pago ya está aplicado?\n\n${p.nombre} · ${euros(p.importe_cents)} · ${p.referencia}\n\nCentral no se lo mandará más.`)}>Está aplicado</button>}
              {p.estado === "revision" && <button type="button" className="fz-c-btn" disabled={enviando || pronto}
                onClick={() => mover(p, "no-esta", `¿Has comprobado en su panel que este pago NO está?\n\n${p.nombre} · ${euros(p.importe_cents)} · ${p.referencia}\n\nCentral se lo mandará otra vez. Si en realidad estaba, se le sumarían dos.`)}>No está: mandar</button>}
            </div>
          </div>
        );
      })}
      {diferencias.length > 0 && <h3>⚠️ Pagos que no cuadran</h3>}
      {diferencias.map((d) => (
        <div key={d.referencia} className="fz-cua-caso"><div className="fz-cua-tx"><b>{d.nombre}</b> · {NOMBRE[d.sistema] || d.sistema} · {euros(d.importe_cents)} · <code>{d.referencia}</code><div>{d.que}.</div></div></div>
      ))}
    </section>
  );
}
