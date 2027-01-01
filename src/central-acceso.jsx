// Acceso a Central (enero de 2027): código de 6 cifras, sesiones abiertas, contraseña y registro de operaciones.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./central-acceso.css";

// ---------- El código otra vez, para las acciones peligrosas ----------
// Si el servidor contesta «pide_codigo_reciente» todavía no ha hecho nada: se pide el código y se repite la misma orden.
let abrirVentana = null;
let esperando = null;

export async function fetchConCodigo(url, opciones) {
  const res = await window.fetch(url, opciones);
  if (res.status !== 403 || !abrirVentana) return res;
  const datos = await res.clone().json().catch(() => null);
  if (!datos?.pide_codigo_reciente) return res;
  esperando ||= new Promise(abrirVentana).finally(() => { esperando = null; });
  return (await esperando) ? window.fetch(url, opciones) : res;
}

export function VentanaCodigo({ apiPost }) {
  const [listo, setListo] = useState(null);
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    abrirVentana = (resolver) => { setCodigo(""); setError(""); setListo(() => resolver); };
    return () => { abrirVentana = null; };
  }, []);
  if (!listo) return null;
  const cerrar = (vale) => { listo(vale); setListo(null); };
  async function enviar(e) {
    e.preventDefault();
    setOcupado(true);
    setError("");
    try { await apiPost("/auth/codigo/confirmar", { codigo }); cerrar(true); } catch (x) { setError(x.message); setCodigo(""); } finally { setOcupado(false); }
  }
  return createPortal(
    <div className="fza-velo" role="dialog" aria-modal="true" aria-labelledby="fza-titulo" onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Escape") cerrar(false); }}>
      <form onSubmit={enviar}>
        <h3 id="fza-titulo">Confirma que eres tú</h3>
        <p className="suave">Escribe el código de tu aplicación. Vale para los próximos 10 minutos.</p>
        <input autoFocus aria-label="Código" autoComplete="one-time-code" maxLength={19} value={codigo} onChange={(e) => setCodigo(e.target.value)} />
        {error && <p className="mal" role="alert">{error}</p>}
        <div className="pie">
          <button type="button" onClick={() => cerrar(false)}>Cancelar</button>
          <button className="si" disabled={ocupado || !codigo.trim()}>Continuar</button>
        </div>
      </form>
    </div>, document.body);
}

// ---------- Ajustes → Acceso y seguridad ----------
const cuando = (iso) => new Date(iso).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

function aparato(ua = "") {
  const sistema = [["iPhone", /iPhone/], ["iPad", /iPad/], ["Android", /Android/], ["Windows", /Windows/], ["Mac", /Macintosh/], ["Linux", /Linux/]].find(([, r]) => r.test(ua))?.[0];
  const navegador = [["Edge", /Edg/], ["Opera", /OPR/], ["Chrome", /Chrome|CriOS/], ["Firefox", /Firefox|FxiOS/], ["Safari", /Safari/]].find(([, r]) => r.test(ua))?.[0];
  return [sistema, navegador].filter(Boolean).join(" · ") || "Aparato desconocido";
}

function Recuperacion({ codigos, onListo }) {
  const [aviso, setAviso] = useState("");
  const texto = `Códigos de recuperación de Firztnet Central\nCada uno sirve una sola vez.\n\n${codigos.join("\n")}\n`;
  function descargar() {
    const url = URL.createObjectURL(new Blob([texto], { type: "text/plain" }));
    Object.assign(document.createElement("a"), { href: url, download: "codigos-recuperacion-central.txt" }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <div>
      <h4>Guarda estos 10 códigos ahora</h4>
      <p>Sirven para entrar si pierdes el móvil. Cada uno vale una vez y no se vuelven a enseñar. Guárdalos en papel, lejos del móvil.</p>
      <div className="diez">{codigos.map((c) => <span key={c}>{c}</span>)}</div>
      <div className="fila">
        <button type="button" onClick={descargar}>Descargar</button>
        <button type="button" onClick={() => navigator.clipboard.writeText(texto).then(() => setAviso("Copiados"), () => setAviso("No se han podido copiar"))}>Copiar</button>
        <button type="button" className="si" onClick={onListo}>Ya los he guardado</button>
        <span role="status">{aviso}</span>
      </div>
    </div>
  );
}

function CodigoDeAcceso({ estado, recargar, apiPost }) {
  const [clave, setClave] = useState("");
  const [codigo, setCodigo] = useState("");
  const [nuevo, setNuevo] = useState(null);
  const [diez, setDiez] = useState(null);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const hacer = (tarea) => async (e) => {
    e?.preventDefault();
    setOcupado(true);
    setError("");
    try { await tarea(); } catch (x) { setError(x.message); } finally { setOcupado(false); }
  };
  const preparar = hacer(async () => { setNuevo(await apiPost("/auth/codigo/preparar", { clave })); setClave(""); });
  const activar = hacer(async () => { setDiez((await apiPost("/auth/codigo/activar", { codigo })).recuperacion); setNuevo(null); setCodigo(""); });
  const otros = hacer(async () => { if (window.confirm("Los códigos de recuperación que tienes dejarán de valer. ¿Crear 10 nuevos?")) setDiez((await apiPost("/auth/codigo/recuperacion", {})).recuperacion); });
  const quitar = hacer(async () => { if (window.confirm("Central dejará de pedir el código. Cualquiera que sepa la contraseña podrá entrar. ¿Quitarlo?")) { await apiPost("/auth/codigo/quitar", {}); recargar(); } });

  let cuerpo;
  if (diez) cuerpo = <Recuperacion codigos={diez} onListo={() => { setDiez(null); recargar(); }} />;
  else if (estado.codigo_activo) cuerpo = (
    <>
      {estado.emergencia && <p className="mal">Ahora mismo se entra sin código, porque está puesta la variable ACCESO_EMERGENCIA en Railway. Quítala en cuanto puedas.</p>}
      <p>✓ Activado. Te {estado.recuperacion === 1 ? "queda 1 código" : `quedan ${estado.recuperacion} códigos`} de recuperación.</p>
      <div className="fila">
        <button type="button" disabled={ocupado} onClick={otros}>Crear códigos de recuperación nuevos</button>
        <button type="button" disabled={ocupado} onClick={quitar}>Quitar el código</button>
      </div>
    </>
  );
  else if (nuevo) cuerpo = (
    <form onSubmit={activar}>
      <p>1. Abre tu aplicación de códigos (Google Authenticator, Microsoft Authenticator u otra) y escanea este QR.</p>
      <img className="qr" src={nuevo.qr} alt="QR para la aplicación de códigos" />
      <p className="suave">Si no puedes escanearlo, escribe esta clave: <span className="clave">{nuevo.secreto}</span></p>
      <p>2. Escribe el código que te sale. Hasta que no lo compruebes, no cambia nada.</p>
      <div className="fila">
        <input aria-label="Código de 6 cifras" inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={codigo} onChange={(e) => setCodigo(e.target.value)} />
        <button className="si" disabled={ocupado || !codigo.trim()}>Comprobar y activar</button>
        <button type="button" onClick={() => setNuevo(null)}>Cancelar</button>
      </div>
    </form>
  );
  else cuerpo = (
    <form onSubmit={preparar}>
      <p>Sin activar. Con él, saber la contraseña no basta para entrar: hace falta también tu móvil. Lo pedirá otra vez antes de eliminar, suspender, abrir un superadministrador, descargar copias o anular ventas.</p>
      <div className="fila">
        <input type="password" aria-label="Tu contraseña" placeholder="Tu contraseña" autoComplete="current-password" value={clave} onChange={(e) => setClave(e.target.value)} />
        <button className="si" disabled={ocupado || !clave}>Activar el código</button>
      </div>
    </form>
  );
  return <><h4>Código de 6 cifras</h4>{cuerpo}{error && <p className="mal" role="alert">{error}</p>}</>;
}

function Contrasena({ estado, apiPost, onSalir }) {
  const [v, setV] = useState({ actual: "", nueva: "", otra: "" });
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const campo = (k, texto, ac) => <input type="password" aria-label={texto} placeholder={texto} autoComplete={ac} maxLength={200} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />;
  async function guardar(e) {
    e.preventDefault();
    if (v.nueva !== v.otra) { setError("La contraseña nueva no es igual las dos veces"); return; }
    setOcupado(true);
    setError("");
    try {
      await apiPost("/auth/clave", { actual: v.actual, nueva: v.nueva });
      window.alert("Contraseña cambiada. Entra otra vez con la nueva.");
      onSalir();
    } catch (x) { setError(x.message); setOcupado(false); }
  }
  return (
    <form onSubmit={guardar}>
      <h4>Contraseña</h4>
      <p className="suave">{estado.clave_propia ? "Es la que pusiste aquí." : "Ahora es la que está en Railway."} Al cambiarla se cierran todas las sesiones. Mínimo 12 caracteres.</p>
      <div className="fila">{campo("actual", "Contraseña actual", "current-password")}{campo("nueva", "Contraseña nueva", "new-password")}{campo("otra", "Repite la nueva", "new-password")}</div>
      <button disabled={ocupado || !v.actual || !v.nueva || !v.otra}>Cambiar la contraseña</button>
      {error && <p className="mal" role="alert">{error}</p>}
    </form>
  );
}

function Sesiones({ apiGet, apiPost }) {
  const [lista, setLista] = useState(null);
  const [error, setError] = useState("");
  const cargar = useCallback(() => apiGet("/auth/sesiones").then(setLista, (e) => setError(e.message)), [apiGet]);
  useEffect(() => { cargar(); }, [cargar]);
  const cerrar = (ruta) => apiPost(ruta, {}).then(cargar, (e) => setError(e.message));
  return (
    <>
      <h4>Sesiones abiertas</h4>
      {error && <p className="mal" role="alert">{error}</p>}
      {!lista ? !error && <p className="suave">Cargando…</p> : (
        <>
          <ul>{lista.map((s) => (
            <li key={s.id}>
              <div>
                <b>{aparato(s.aparato || "")}</b>{s.actual && " · esta"}{s.confianza && " · aparato de confianza"}<br />
                <span className="suave">{s.ip ? `IP ${s.ip} · ` : ""}último uso {cuando(s.ultima)} · caduca {cuando(s.caduca)}</span>
              </div>
              {!s.actual && <button type="button" onClick={() => cerrar(`/auth/sesiones/${s.id}/cerrar`)}>Cerrar</button>}
            </li>
          ))}</ul>
          {lista.length > 1 && <button type="button" onClick={() => cerrar("/auth/sesiones/cerrar-las-demas")}>Cerrar todas las demás</button>}
        </>
      )}
    </>
  );
}

const NOMBRES = {
  entrar: "Entrar en Central", crear: "Añadido", cambiar: "Cambiado", borrar: "Borrado", "cambiar varios": "Cambiados varios", "borrar varios": "Borrados varios",
  "central.eliminar_cliente": "Eliminar cliente", "central.cambiar_suspension": "Suspender o reactivar", "central.confirmar_suspension": "Suspender por impago",
  "central.guardar_impagos": "Ajustes de impagos", "central.abrir_panel_sistema": "Abrir superadministrador", "backup.descargar_backup": "Descargar copia",
  "backup.enviar_backup_telegram": "Enviar copia por Telegram", "ventas.crear_venta": "Apuntar venta", "ventas.actualizar_venta": "Cambiar venta", "ventas.borrar_venta": "Anular venta",
  "configuracion.actualizar_configuracion": "Cambiar ajustes", "auth.cambiar_clave": "Cambiar la contraseña", "auth.activar_codigo": "Activar el código", "auth.quitar_codigo": "Quitar el código",
  "auth.salir": "Salir", "auth.cerrar_sesion": "Cerrar una sesión", "auth.cerrar_las_demas": "Cerrar las demás sesiones",
};
const nombreDe = (a) => NOMBRES[a] || a.replace(/^.*\./, "").replaceAll("_", " ").replace(/^./, (x) => x.toUpperCase());
const resultadoDe = (r) => (/^2/.test(r) ? "hecho" : /^[45]/.test(r) ? `no se hizo (${r})` : r);
const valor = (x) => (x === null ? "vacío" : x === true ? "sí" : x === false ? "no" : String(x));

function Registro({ apiGet }) {
  const [abierto, setAbierto] = useState(false);
  const [lista, setLista] = useState([]);
  const [mas, setMas] = useState(false);
  const [busca, setBusca] = useState("");
  const [nota, setNota] = useState("");
  const turno = useRef(0);
  const pedir = useCallback(async (q, antes) => {
    const mio = ++turno.current;
    try {
      const r = await apiGet(`/auditoria?q=${encodeURIComponent(q)}${antes ? `&antes_de=${antes}` : ""}`);
      if (mio !== turno.current) return;
      setLista((l) => (antes ? [...l, ...r.apuntes] : r.apuntes));
      setMas(r.hay_mas);
      setNota("");
    } catch (e) { if (mio === turno.current) setNota(e.message); }
  }, [apiGet]);
  useEffect(() => {
    if (!abierto) return undefined;
    const t = setTimeout(() => pedir(busca.trim()), 300);
    return () => clearTimeout(t);
  }, [abierto, busca, pedir]);
  const repasar = () => apiGet("/auditoria/comprobar").then((r) => setNota(r.bien ? `✓ Los ${r.total} apuntes están completos y sin cambios.` : `🚨 El registro no cuadra desde el apunte ${r.falla_en}. Alguien lo ha tocado por fuera.`), (e) => setNota(e.message));
  return (
    <>
      <h4>Registro de operaciones</h4>
      <p className="suave">Quién hizo qué, sobre quién y cuándo. Nadie puede borrarlo ni cambiarlo desde Central.</p>
      <div className="fila">
        <button type="button" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>{abierto ? "Ocultar" : "Ver el registro"}</button>
        {abierto && <button type="button" onClick={repasar}>Comprobar que nadie lo ha tocado</button>}
        {abierto && <input aria-label="Buscar en el registro" placeholder="Buscar: parking/mi-parking, ventas…" value={busca} onChange={(e) => setBusca(e.target.value)} />}
      </div>
      <p role="status">{nota}</p>
      {abierto && (
        <>
          <ul>{lista.map((a) => (
            <li key={a.id}>
              <div>
                <b>{nombreDe(a.accion)}</b>{a.sobre && ` · ${a.sobre}`} · {resultadoDe(a.resultado)}<br />
                <span className="suave">{cuando(a.fecha)} · {a.quien}{a.ip && ` · IP ${a.ip}`}</span>
                {a.cambios && <details><summary>Qué cambió</summary>{Object.entries(a.cambios).map(([k, [antes, despues]]) => <div key={k}>{k.replaceAll("_", " ")}: {valor(antes)} → {valor(despues)}</div>)}</details>}
              </div>
            </li>
          ))}</ul>
          {!lista.length && !nota && <p className="suave">No hay apuntes.</p>}
          {mas && <button type="button" onClick={() => pedir(busca.trim(), lista[lista.length - 1].id)}>Ver más antiguos</button>}
        </>
      )}
    </>
  );
}

export function AccesoYSeguridad({ apiGet, apiPost, onSalir }) {
  const [estado, setEstado] = useState(null);
  const [error, setError] = useState("");
  const recargar = useCallback(() => apiGet("/auth/seguridad").then(setEstado, (e) => setError(e.message)), [apiGet]);
  useEffect(() => { recargar(); }, [recargar]);
  if (error) return <div className="fza"><p className="mal">{error}</p></div>;
  if (!estado) return <div className="fza"><p className="suave">Cargando…</p></div>;
  return (
    <div className="fza">
      <CodigoDeAcceso estado={estado} recargar={recargar} apiPost={apiPost} />
      <Contrasena estado={estado} apiPost={apiPost} onSalir={onSalir} />
      <Sesiones key={estado.codigo_activo} apiGet={apiGet} apiPost={apiPost} />
      <Registro apiGet={apiGet} />
    </div>
  );
}
