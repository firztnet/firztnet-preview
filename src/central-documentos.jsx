// Facturas por revisar y contraseñas WiFi de los clientes (enero de 2027).
import React, { useEffect, useRef, useState } from "react";
import "./central.css";

const euros = (n) => `${Number(n || 0).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const gris = { fontSize: 12, color: "var(--fn-texto-suave, #64748B)", lineHeight: 1.5 };
const boton = { background: "none", border: "1px solid rgba(100,116,139,.35)", borderRadius: 7, padding: "5px 10px", fontSize: 12, cursor: "pointer", color: "inherit", fontFamily: "inherit" };

// El mismo cobro repetido (doble clic, internet que falla) lleva el mismo número; al guardarse o cambiar algo, otro.
export function useNumeroDeCobro() {
  const actual = useRef({ datos: "", id: "" });
  return {
    numero: (...datos) => {
      const clave = JSON.stringify(datos);
      if (actual.current.datos !== clave) actual.current = { datos: clave, id: `taller-${crypto.randomUUID()}` };
      return actual.current.id;
    },
    usado: () => { actual.current = { datos: "", id: "" }; },
  };
}

// La contraseña no viene con la ficha: se pide al pulsar «Ver» y se vuelve a tapar sola.
export function ClaveWifi({ ruta, tiene, apiPost, apiPatch, onCambio, soloVer = false }) {
  const [vista, setVista] = useState(null);
  const [nueva, setNueva] = useState(null);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => { setVista(null); setNueva(null); setError(""); }, [ruta]);
  useEffect(() => {
    if (!vista) return undefined;
    const t = setTimeout(() => setVista(null), 30000);
    return () => clearTimeout(t);
  }, [vista]);

  async function hacer(tarea) {
    setOcupado(true);
    setError("");
    try { await tarea(); } catch (e) { setError(e.message); } finally { setOcupado(false); }
  }
  const ver = () => hacer(async () => setVista((await apiPost(`${ruta}/wifi`, {})).wifi_password || "(vacía)"));
  const guardar = () => hacer(async () => { onCambio?.(await apiPatch(ruta, { wifi_password: nueva.trim() })); setNueva(null); setVista(null); });
  const borrar = () => window.confirm("¿Borrar la contraseña WiFi guardada?") && hacer(async () => { onCambio?.(await apiPatch(ruta, { borrar_wifi_password: true })); setVista(null); });

  if (soloVer && !tiene) return null;
  return (
    <div style={{ flex: 1, minWidth: 170, fontSize: 12 }}>
      {nueva !== null || (!tiene && !soloVer) ? (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <input aria-label="Contraseña WiFi" placeholder="Contraseña WiFi" maxLength={120} autoComplete="off" value={nueva ?? ""} onChange={(e) => setNueva(e.target.value)}
            style={{ flex: "1 1 120px", minWidth: 0, fontSize: 12, padding: "6px 8px", borderRadius: 6, border: "1px solid rgba(100,116,139,.35)", background: "transparent", color: "inherit" }} />
          <button type="button" style={boton} disabled={ocupado || !(nueva || "").trim()} onClick={guardar}>Guardar</button>
          {tiene && <button type="button" style={boton} onClick={() => setNueva(null)}>Cancelar</button>}
        </div>
      ) : (
        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
          <span style={{ fontFamily: "'IBM Plex Mono', monospace", overflowWrap: "anywhere" }}>{vista || "••••••••"}</span>
          <button type="button" style={boton} disabled={ocupado} onClick={() => (vista ? setVista(null) : ver())} aria-label={vista ? "Ocultar la contraseña WiFi" : "Ver la contraseña WiFi"}>{vista ? "Ocultar" : "Ver"}</button>
          {!soloVer && <button type="button" style={boton} onClick={() => setNueva("")}>Cambiar</button>}
          {!soloVer && <button type="button" style={boton} disabled={ocupado} onClick={borrar}>Borrar</button>}
        </div>
      )}
      {error && <div role="alert" style={{ color: "#DC2626", marginTop: 4 }}>{error}</div>}
    </div>
  );
}

// Ajustes: lo que no cuadra en las facturas ya emitidas. Aquí nada se borra ni se renumera.
export function RevisionDocumentos({ apiGet, apiPost }) {
  const [r, setR] = useState(null);
  const [wifi, setWifi] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiGet("/facturas/revision").then(setR).catch((e) => setError(e.message));
    apiGet("/wifi/estado").then(setWifi).catch(() => {});
  }, [apiGet]);

  async function explicar(numero) {
    const causa = window.prompt(`¿Por qué falta la factura ${numero}?\n\nNo se rellena ni se cambia ningún número: solo queda anotada la causa.`);
    if (!causa?.trim()) return;
    setError("");
    try { setR(await apiPost(`/facturas/revision/${numero}`, { causa })); } catch (e) { setError(e.message); }
  }

  return (
    <div style={{ display: "grid", gap: 10 }}>
      {error && <div role="alert" style={{ fontSize: 12, color: "#DC2626" }}>{error}</div>}
      {r && (
        <div style={gris}>
          {r.total} {r.total === 1 ? "factura emitida" : "facturas emitidas"}. {r.dudosas.length + r.huecos.filter((h) => !h.causa).length === 0
            ? "✓ Ninguna repite cobros y no falta ningún número."
            : "Enséñale esta lista a tu gestor antes de corregir nada."}
        </div>
      )}
      {r?.dudosas.map((d) => (
        <div key={d.id} style={{ fontSize: 12.5, borderLeft: "3px solid #D97706", paddingLeft: 10 }}>
          <strong>{d.numero}</strong> · {euros(d.total)}{d.orden && ` · orden ${d.orden}`}
          <div style={gris}>{d.motivo}.{d.rectificativas.length > 0 && ` Ya tiene rectificativa: ${d.rectificativas.join(", ")}.`}</div>
        </div>
      ))}
      {r?.huecos.map((h) => (
        <div key={h.numero} style={{ fontSize: 12.5, borderLeft: `3px solid ${h.causa ? "#16A34A" : "#D97706"}`, paddingLeft: 10, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <span>Falta la <strong>{h.numero}</strong>{h.causa && ` · ${h.causa}`}</span>
          {!h.causa && <button type="button" style={boton} onClick={() => explicar(h.numero)}>Anotar la causa</button>}
        </div>
      ))}
      {wifi && (
        <div style={gris}>
          <strong>Contraseñas WiFi de clientes:</strong> {wifi.cifradas} cifradas y {wifi.sin_cifrar} sin cifrar.
          {!wifi.llave && " Para cifrarlas falta CLAVE_DATOS en Railway."}
          {wifi.ilegibles > 0 && ` ${wifi.ilegibles} no se pueden leer: la clave de Railway no es la misma con la que se guardaron.`}
          {wifi.por_borrar > 0 && ` ${wifi.por_borrar} de trabajos terminados hace más de 7 días${wifi.borrado_activo ? ": se borran esta noche." : " (el borrado automático está apagado)."}`}
        </div>
      )}
    </div>
  );
}
