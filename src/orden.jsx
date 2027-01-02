// Firztnet Central · La ficha de una reparación: dónde está el equipo, cómo acabó y si está pagado (enero de 2027).
// Las reglas las aplica el servidor (app/ordenes.py); aquí solo se enseñan y se pide lo que falta.
import React, { useEffect, useState } from "react";
import { Etiqueta } from "./mantenimientos-visitas.jsx";

const euros = (n) => `${Number(n || 0).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const dia = (iso) => new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" });
const MOTIVOS_SIN_CARGO = [["garantia", "Está en garantía"], ["cortesia", "Cortesía: no se lo cobro"], ["sin_arreglo", "No tenía arreglo"], ["rechazado", "El cliente no quiso repararlo"]];

export const entregada = (t) => ["entregado", "completado"].includes(t.estado_actual);
export const cerrada = (t) => entregada(t) || (t.estado_actual === "no_reparable" && t.tipo_trabajo === "domicilio");
export const sinReparar = (t) => ["sin_arreglo", "rechazado"].includes(t.resultado);

/** El nombre del estado, diciendo también cómo acabó. */
export function etiquetaOrden(t, etapa) {
  if (t.estado_actual === "no_reparable" && t.tipo_trabajo !== "domicilio") return "Sin reparar, por recoger";
  if (t.estado_actual === "entregado" && sinReparar(t)) return "Devuelto sin reparar";
  return etapa.label;
}

/** Datos que se contradicen en órdenes antiguas. Central no los cambia: te las enseña. */
export function noCuadra(t) {
  if (entregada(t) && !t.fecha_entrega) return "entregada, pero sin fecha de entrega";
  if (!entregada(t) && t.fecha_entrega) return "tiene fecha de entrega, pero sigue abierta";
  return null;
}

function textoPago(t) {
  const p = t.pago;
  if (!p) return ["—", "gris"];
  if (p.estado === "pagado") return [`Pagado · ${euros(p.cobrado)}`, "verde"];
  if (p.estado === "sin_cargo") return [entregada(t) || t.estado_actual === "no_reparable" ? `Nada que cobrar${p.motivo ? ` · ${p.motivo}` : ""}` : "Sin precio", "gris"];
  if (p.falta == null) return [entregada(t) ? "Pendiente de cobrar" : "Sin precio todavía", entregada(t) ? "rojo" : "gris"];
  return [`Falta ${euros(p.falta)}${p.cobrado > 0 ? ` de ${euros(p.total)}` : ""}`, entregada(t) ? "rojo" : "ambar"];
}

function textoSitio(t) {
  if (t.tipo_trabajo === "domicilio") return t.fecha_entrega && entregada(t) ? [`Terminado el ${dia(t.fecha_entrega)}`, "verde"] : cerrada(t) ? ["No realizado", "rojo"] : ["Servicio abierto", "azul"];
  if (entregada(t)) return [t.fecha_entrega ? `Entregado el ${dia(t.fecha_entrega)}` : "Entregado", "verde"];
  return ["listo", "no_reparable"].includes(t.estado_actual) ? ["En el taller, por recoger", "ambar"] : ["En el taller", "azul"];
}

const RESULTADO = { reparado: ["Reparado", "verde"], sin_arreglo: ["No tenía arreglo", "rojo"], rechazado: ["El cliente no quiso", "ambar"] };

/** Lo que pide el servidor cuando se entrega sin haberlo cobrado todo. */
export function DialogoEntrega({ t, onEntregar, onCobrar }) {
  const p = t.pago || {};
  const [como, setComo] = useState(t.garantia_de_id && !(p.cobrado > 0) ? "sin_cargo" : "");
  const [motivo, setMotivo] = useState(t.garantia_de_id ? "garantia" : "");
  const [importe, setImporte] = useState("");
  const pideImporte = como === "pendiente" && !p.total;
  const listo = como === "pendiente" ? !pideImporte || Number(importe.replace(",", ".")) > 0 : como === "sin_cargo" && !!motivo;
  return (
    <form className="fz-mv-rep fz-or-entrega" onSubmit={(e) => { e.preventDefault(); onEntregar(como === "pendiente" ? { cobro: como, ...(pideImporte ? { importe } : {}) } : { cobro: como, sin_cargo: motivo }); }}>
      <b>{p.cobrado > 0 ? `Faltan ${euros(p.falta)} por cobrar. ` : "No hay ningún cobro apuntado. "}¿Cómo queda?</b>
      <button type="button" className="fz-mv-b pri" onClick={onCobrar}>Cobrar antes de entregar</button>
      <label className="op"><input type="radio" name="cobro" checked={como === "pendiente"} onChange={() => setComo("pendiente")} /> Se lo lleva y queda pendiente de pago</label>
      {pideImporte && <label>¿Cuánto tiene que pagar? (€)<input inputMode="decimal" value={importe} onChange={(e) => setImporte(e.target.value)} autoFocus /></label>}
      {!(p.cobrado > 0) && <label className="op"><input type="radio" name="cobro" checked={como === "sin_cargo"} onChange={() => setComo("sin_cargo")} /> Sin cargo: no se cobra</label>}
      {como === "sin_cargo" && <label>Motivo<select value={motivo} onChange={(e) => setMotivo(e.target.value)}><option value="">Elige uno…</option>{MOTIVOS_SIN_CARGO.slice(0, 2).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select></label>}
      <div><button type="submit" className="fz-mv-b" disabled={!listo}>Entregar así</button></div>
    </form>
  );
}

/** Arriba de la ficha: las tres respuestas, y lo que se puede hacer con una orden ya cerrada. */
export function SituacionOrden({ t, apiGet, apiPost, onCambio, onAbrir }) {
  const [d, setD] = useState({ historial: [], garantias: [] });
  const [abierto, setAbierto] = useState(null); // garantia | deshacer | sin_cargo
  const [texto, setTexto] = useState("");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    let vivo = true;
    apiGet(`/reparaciones/${t.id}`).then((x) => { if (vivo) setD({ historial: x.historial || [], garantias: x.garantias || [], garantia_de: x.garantia_de }); }).catch(() => {});
    return () => { vivo = false; };
  }, [t, apiGet]);

  const abrir = (x) => { setAbierto(abierto === x ? null : x); setTexto(""); setError(""); };
  async function enviar(e, extra) {
    e?.preventDefault();
    if (ocupado) return;
    setOcupado(true); setError("");
    try {
      if (abierto === "garantia") onAbrir(await apiPost(`/reparaciones/${t.id}/garantia`, { problema: texto, ...extra }), true);
      else if (abierto === "deshacer") onCambio(await apiPost(`/reparaciones/${t.id}/deshacer-entrega`, { motivo: texto }));
      else onCambio(await apiPost(`/reparaciones/${t.id}/sin-cargo`, { sin_cargo: texto }));
      setAbierto(null);
    } catch (x) {
      if (x.data?.error === "garantia_terminada" && !extra) {
        setOcupado(false);
        if (window.confirm(x.data.mensaje)) return enviar(null, { confirmar: true });
        return undefined;
      }
      setError(x.data?.mensaje || x.message);
    } finally { setOcupado(false); }
    return undefined;
  }

  const caja = (titulo, [x, color]) => <div><small>{titulo}</small><Etiqueta c={color}>{x}</Etiqueta></div>;
  const debe = entregada(t) && t.pago?.estado === "pendiente" && !(t.pago.cobrado > 0);
  return (
    <section className="fz-or">
      <div className="tres">
        {caja(t.tipo_trabajo === "domicilio" ? "Servicio" : "Dónde está", textoSitio(t))}
        {caja("Cómo acabó", RESULTADO[t.resultado] || ["Sin terminar", "gris"])}
        {caja("Pago", textoPago(t))}
      </div>
      {t.estado_actual === "no_reparable" && t.motivo_no_reparable && <p><b>Motivo:</b> {t.motivo_no_reparable}</p>}
      {noCuadra(t) && <p className="mal">Revísala: {noCuadra(t)}.</p>}
      {d.garantia_de && <p>Ha vuelto por garantía de la orden <button type="button" className="enl" onClick={() => onAbrir(d.garantia_de)}>#{d.garantia_de.numero_orden}</button></p>}
      {d.garantias.map((g) => <p key={g.id}>Volvió por garantía: orden <button type="button" className="enl" onClick={() => onAbrir(g)}>#{g.numero_orden}</button></p>)}
      {entregada(t) && (
        <>
          <p className="nota">Orden cerrada: la recepción, las piezas y el presupuesto ya no cambian. Puedes cobrar lo pendiente, recoger la firma y apuntar notas.</p>
          <div className="fz-mv-pies">
            {t.resultado === "reparado" && !d.garantias.some((g) => !["entregado", "completado"].includes(g.estado_actual)) && <button type="button" className="fz-mv-b" aria-expanded={abierto === "garantia"} onClick={() => abrir("garantia")}>Vuelve por garantía</button>}
            {debe && <button type="button" className="fz-mv-b" aria-expanded={abierto === "sin_cargo"} onClick={() => abrir("sin_cargo")}>No se cobra</button>}
            {d.garantias.length === 0 && <button type="button" className="fz-mv-b" aria-expanded={abierto === "deshacer"} onClick={() => abrir("deshacer")}>Deshacer entrega</button>}
          </div>
        </>
      )}
      {abierto && (
        <form className="fz-mv-rep" onSubmit={enviar}>
          {abierto === "garantia" && <label>¿Qué le pasa ahora al equipo?<input value={texto} onChange={(e) => setTexto(e.target.value)} autoFocus /><small>Se abre una orden nueva unida a esta. Esta no cambia.</small></label>}
          {abierto === "deshacer" && <label>¿Por qué la deshaces?<input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Ej.: la marqué por error" autoFocus /><small>Solo si la entrega fue un error. Los cobros no se tocan. Si el equipo ha vuelto averiado, usa «Vuelve por garantía».</small></label>}
          {abierto === "sin_cargo" && <label>¿Por qué no se cobra?<select value={texto} onChange={(e) => setTexto(e.target.value)}><option value="">Elige uno…</option>{MOTIVOS_SIN_CARGO.map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select></label>}
          <div><button type="submit" className="fz-mv-b pri" disabled={ocupado || !texto.trim()}>{abierto === "garantia" ? "Abrir orden de garantía" : abierto === "deshacer" ? "Deshacer la entrega" : "Guardar"}</button>
            <button type="button" className="fz-mv-b" onClick={() => setAbierto(null)}>Cancelar</button></div>
          {error && <p className="mal" role="alert">{error}</p>}
        </form>
      )}
      <Notas t={t} historial={d.historial} apiPost={apiPost} onHistorial={(historial) => setD((x) => ({ ...x, historial }))} />
    </section>
  );
}

function Notas({ t, historial, apiPost, onHistorial }) {
  const [ver, setVer] = useState(false);
  const [texto, setTexto] = useState("");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  async function guardar(e) {
    e.preventDefault();
    if (ocupado || !texto.trim()) return;
    setOcupado(true); setError("");
    try { onHistorial(await apiPost(`/reparaciones/${t.id}/notas`, { texto })); setTexto(""); setVer(true); } catch (x) { setError(x.data?.mensaje || x.message); } finally { setOcupado(false); }
  }
  return (
    <div className="notas">
      <form onSubmit={guardar}>
        <input aria-label="Nota interna" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Nota interna (el cliente no la ve)" maxLength={1000} />
        <button type="submit" className="fz-mv-b" disabled={ocupado || !texto.trim()}>Apuntar</button>
      </form>
      {error && <p className="mal" role="alert">{error}</p>}
      {historial.length > 0 && <button type="button" className="enl" aria-expanded={ver} onClick={() => setVer(!ver)}>{ver ? "Ocultar" : "Ver"} notas y cambios ({historial.length})</button>}
      {ver && (
        <ul>
          {historial.map((h, i) => (
            <li key={`${h.fecha}-${i}`}>
              <small>{dia(h.fecha)}{h.que === "nota" ? " · Nota" : ""}</small>{h.texto}
              {h.motivo && <em>Motivo: {h.motivo}</em>}
              {h.antes && <em>Antes ponía: {Object.entries(h.antes).map(([k, v]) => `${k}: ${v}`).join(" · ")}</em>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
