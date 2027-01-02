// Firztnet Central · Nuevo cliente (20/12/2026). Un solo botón para dar de alta a un cliente en cualquiera de tus
// sistemas sin salir de Central: eliges el sistema, rellenas sus datos y Central se lo pide a ese sistema, que lo
// crea igual que su superadministrador. La clave temporal del titular se enseña UNA sola vez (Central no la guarda):
// cópiala o mándasela por WhatsApp antes de cerrar. En unos segundos el cliente aparece en tu lista.
import { BotonesClase, DIAS_PAGO } from "./central-clases.jsx";
import React, { useEffect, useMemo, useState } from "react";
import { UserPlus, X, Copy, Check, MessageCircle, ArrowLeft, ExternalLink } from "lucide-react";
import { SISTEMAS as MARCAS } from "./central-iconos.jsx";

// Cada sistema con su icono y su color (los de central-iconos.jsx) y la dirección donde vivirá el cliente
const SISTEMAS = [
  { k: "peluquerias", n: "Peluquerías", d: "Salones y barberías: agenda, caja y equipo", c: MARCAS.peluquerias.c2, ico: MARCAS.peluquerias.Icono, dom: "peluquerias.firztnet.es" },
  { k: "hosteleria", n: "Hostelería", d: "Bares y restaurantes: carta, mesas y TPV", c: MARCAS.hosteleria.c2, ico: MARCAS.hosteleria.Icono, dom: "hosteleria.firztnet.es" },
  { k: "talleres", n: "Talleres", d: "Talleres mecánicos: órdenes, citas y facturas", c: MARCAS.talleres.c2, ico: MARCAS.talleres.Icono, dom: "talleres.firztnet.es" },
  { k: "parking", n: "Parking", d: "Parking y lavado: plazas, tickets y abonos", c: MARCAS.parking.c2, ico: MARCAS.parking.Icono, dom: "parking.firztnet.es" },
  { k: "viajes", n: "Viajes", d: "Agencias de viajes: web, presupuestos y reservas", c: MARCAS.viajes.c2, ico: MARCAS.viajes.Icono, dom: "viajes.firztnet.es" },
  { k: "reformas", n: "Reformas", d: "Empresas de reformas: obras, presupuestos y fichaje", c: MARCAS.reformas.c2, ico: MARCAS.reformas.Icono, dom: "reformas.firztnet.es" },
  { k: "logistica", n: "Logística", d: "Puntos de paquetería y reparto", c: MARCAS.logistica.c2, ico: MARCAS.logistica.Icono, dom: "logistica.firztnet.es" },
  { k: "reciclaje", n: "Reciclaje", d: "Chatarrerías: su web, fotos y opiniones", c: MARCAS.reciclaje.c2, ico: MARCAS.reciclaje.Icono, dom: "reciclar.firztnet.es" },
  { k: "finanzas", n: "Finanzas", d: "Cuentas de autónomos, empresas y particulares", c: MARCAS.finanzas.c2, ico: MARCAS.finanzas.Icono, dom: "" },
];
const POR_CLAVE = Object.fromEntries(SISTEMAS.map((s) => [s.k, s]));

const aSlug = (t) => String(t || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "");
const VACIO = { clase: "real", dia_pago: "1", nombre: "", slug: "", titular_nombre: "", titular_email: "", telefono: "", dias_prueba: "30", cuota: "", razon_social: "", nif: "", notas: "", opciones: {} };
const telWa = (t) => { const d = String(t || "").replace(/\D/g, ""); return d.length === 9 ? `34${d}` : d; };

export default function NuevoClienteCentral({ apiGet, apiPost, onCreado, sistemaInicial }) {
  const [abierto, setAbierto] = useState(false);
  const [listos, setListos] = useState(null);
  const [sistema, setSistema] = useState("");
  const [f, setF] = useState(VACIO);
  const [slugTocado, setSlugTocado] = useState(false);
  const [mas, setMas] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [hecho, setHecho] = useState(null);
  const [copiado, setCopiado] = useState("");

  useEffect(() => {
    if (!abierto || listos) return;
    apiGet("/central/alta/sistemas").then((r) => setListos(Object.fromEntries(r.sistemas.map((s) => [s.sistema, s.listo])))).catch(() => setListos({}));
  }, [abierto, listos, apiGet]);
  useEffect(() => {
    if (!abierto) return undefined;
    const tecla = (e) => { if (e.key === "Escape" && !hecho) cerrar(); };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  });

  const abrir = () => {
    setF(VACIO); setSlugTocado(false); setMas(false); setError(""); setHecho(null); setCopiado("");
    setSistema(POR_CLAVE[sistemaInicial] ? sistemaInicial : "");
    setAbierto(true);
  };
  const cerrar = () => {
    if (hecho && !window.confirm("¿Cerrar? La clave temporal no se vuelve a mostrar. Si no la has copiado ni enviado, tendrás que darle una nueva desde su sistema.")) return;
    setAbierto(false);
    if (hecho) onCreado?.(hecho);
  };
  const campo = (k) => ({ value: f[k], onChange: (e) => setF((x) => ({ ...x, [k]: e.target.value, ...(k === "nombre" && !slugTocado ? { slug: aSlug(e.target.value) } : {}) })) });
  const opcion = (k, v) => setF((x) => ({ ...x, opciones: { ...x.opciones, [k]: v } }));
  const s = POR_CLAVE[sistema];
  const listo = !listos || listos[sistema] !== false;

  const enviar = async (e) => {
    e.preventDefault();
    setError(""); setEnviando(true);
    try {
      const r = await apiPost("/central/alta", { ...f, sistema, slug: aSlug(f.slug), dia_pago: Number(f.dia_pago), dias_prueba: f.dias_prueba === "" ? 30 : Number(f.dias_prueba) });
      setHecho({ ...r, telefono: f.telefono, titular: f.titular_nombre });
    } catch (err) {
      setError(err.message || "No se ha podido dar de alta");
    } finally {
      setEnviando(false);
    }
  };

  const copiar = async (texto, que) => {
    try { await navigator.clipboard.writeText(texto); setCopiado(que); setTimeout(() => setCopiado(""), 1800); } catch { /* sin portapapeles */ }
  };
  const mensaje = useMemo(() => {
    if (!hecho) return "";
    const panel = hecho.acceso.panel || hecho.direccion || "";
    return `¡Hola${hecho.titular ? `, ${hecho.titular.split(" ")[0]}` : ""}! Ya tienes tu sistema de ${hecho.nombre_sistema} de Firztnet.\n\n`
      + `${panel ? `Entra en: ${panel}\n` : ""}Usuario: ${hecho.acceso.usuario}\nClave temporal: ${hecho.acceso.clave_temporal}\n\n`
      + "Cuando entres, cámbiala por una tuya. Cualquier duda, escríbeme.";
  }, [hecho]);

  return (
    <>
      <button type="button" className="fz-alta-boton" onClick={abrir}><UserPlus size={17} strokeWidth={2.2} />Nuevo cliente</button>
      {abierto && (
        <div className="fz-alta-velo" onMouseDown={(e) => { if (e.target === e.currentTarget && !hecho) cerrar(); }}>
          <div className="fz-alta" role="dialog" aria-modal="true" aria-label="Nuevo cliente" style={s ? { "--sc": s.c } : undefined}>
            <header className="fz-alta-cab">
              {s && !hecho ? <button type="button" className="fz-alta-x" onClick={() => setSistema("")} aria-label="Elegir otro sistema"><ArrowLeft size={18} /></button> : <span className="fz-alta-x vacio" />}
              {s && !hecho && <span className="fzq-marca-sis" style={{ background: s.c, width: 32, height: 32, borderRadius: 9 }} aria-hidden="true"><s.ico size={18} strokeWidth={1.75} /></span>}
              <div>
                <small>{hecho ? "Hecho" : s ? `Paso 2 de 2 · ${s.n}` : "Paso 1 de 2"}</small>
                <h2>{hecho ? "Cliente dado de alta" : s ? "Datos del cliente" : "¿En qué sistema?"}</h2>
              </div>
              <button type="button" className="fz-alta-x" onClick={cerrar} aria-label="Cerrar"><X size={18} /></button>
            </header>

            {!s && !hecho && (
              <div className="fz-alta-sistemas">
                {SISTEMAS.map(({ k, n, d, c, ico: Ico }) => (
                  <button key={k} type="button" style={{ "--sc": c }} className={listos && listos[k] === false ? "apagado" : ""} onClick={() => setSistema(k)}>
                    <span className="ico"><Ico size={22} strokeWidth={2} /></span>
                    <b>{n}</b>
                    <small>{listos && listos[k] === false ? "Falta su clave en Central" : d}</small>
                  </button>
                ))}
                <p className="fz-alta-nota">Las tiendas del Punto de venta se dan de alta en su sección «Punto de venta».</p>
              </div>
            )}

            {s && !hecho && (
              <form className="fz-alta-form" onSubmit={enviar}>
                {!listo && <div className="fz-alta-error">Falta la clave de {s.n} en Central: no se podrá dar de alta hasta ponerla.</div>}
                <fieldset>
                  <legend>Negocio</legend>
                  <label className="ancho"><span>Nombre del negocio</span><input required maxLength={80} autoFocus placeholder="Ej.: Peluquería Lola" {...campo("nombre")} /></label>
                  <label className="ancho"><span>Dirección</span>
                    <div className="fz-alta-slug">
                      <input required maxLength={40} pattern="[a-z0-9][a-z0-9-]*[a-z0-9]|[a-z0-9]" title="Solo minúsculas, números y guiones" value={f.slug}
                        onChange={(e) => { setSlugTocado(true); setF((x) => ({ ...x, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })); }} />
                      {s.dom && <em>.{s.dom}</em>}
                    </div>
                    <small>{s.dom ? `Su sistema quedará en https://${f.slug || "nombre"}.${s.dom}` : "Identificador del cliente dentro de Finanzas"}</small>
                  </label>
                </fieldset>
                <fieldset>
                  <legend>Titular</legend>
                  <label><span>Nombre</span><input required maxLength={80} placeholder="Nombre y apellido" {...campo("titular_nombre")} /></label>
                  <label><span>Correo (con él entra)</span><input required type="email" maxLength={160} placeholder="correo@ejemplo.es" {...campo("titular_email")} /></label>
                  <label><span>Móvil</span><input type="tel" maxLength={30} placeholder="600 000 000" required={sistema === "reciclaje"} {...campo("telefono")} /></label>
                </fieldset>
                <fieldset>
                  <legend>Condiciones</legend>
                  <div className="ancho fz-alta-clase"><span>¿Qué es?</span>
                    <BotonesClase valor={f.clase} onElegir={(v) => setF((x) => ({ ...x, clase: v }))} />
                    <small>{f.clase === "prueba" ? "Lo usas tú para probar: no cuenta en las cifras" : "Cliente de verdad, aunque empiece con un mes gratis"}</small></div>
                  <label><span>Día de pago</span><select {...campo("dia_pago")}>{DIAS_PAGO.map((n) => <option key={n} value={n}>El {n} de cada mes</option>)}</select></label>
                  <label><span>Días gratis</span><input type="number" min={0} max={365} {...campo("dias_prueba")} /><small>0 = activo desde hoy</small></label>
                  <label><span>Cuota al mes (€)</span><input inputMode="decimal" placeholder="Ej.: 39,90" maxLength={10} {...campo("cuota")} /></label>
                  {sistema === "hosteleria" && (
                    <label><span>Carta para empezar</span>
                      <select value={f.opciones.carta || "vacia"} onChange={(e) => opcion("carta", e.target.value)}><option value="vacia">Vacía</option><option value="agora">La de ejemplo (de Ágora)</option></select></label>
                  )}
                  {sistema === "parking" && <label><span>Plazas</span><input type="number" min={1} max={500} placeholder="30" value={f.opciones.plazas || ""} onChange={(e) => opcion("plazas", e.target.value)} /></label>}
                  {sistema === "viajes" && <>
                    <label><span>País</span>
                      <select value={f.opciones.pais || "colombia"} onChange={(e) => opcion("pais", e.target.value)}><option value="colombia">Colombia (pesos)</option><option value="espana">España (euros)</option></select></label>
                    <label><span>Ciudad</span><input maxLength={80} placeholder="Ej.: Barranquilla" value={f.opciones.ciudad || ""} onChange={(e) => opcion("ciudad", e.target.value)} /></label>
                  </>}
                  {sistema === "reciclaje" && <label><span>Barrio o municipio</span><input required maxLength={40} placeholder="Ej.: Hortaleza" value={f.opciones.barrio || ""} onChange={(e) => opcion("barrio", e.target.value)} /></label>}
                  {sistema === "finanzas" && (
                    <label><span>Tipo de cliente</span>
                      <select value={f.opciones.perfil || "aut"} onChange={(e) => opcion("perfil", e.target.value)}><option value="aut">Autónomo</option><option value="emp">Empresa</option><option value="asa">Particular</option></select></label>
                  )}
                  {sistema === "reformas" && <label className="check"><input type="checkbox" checked={f.opciones.web === true} onChange={(e) => opcion("web", e.target.checked)} /><span>Con su web pública</span></label>}
                </fieldset>
                <button type="button" className="fz-alta-mas" onClick={() => setMas((m) => !m)}>{mas ? "− Menos datos" : "+ Datos de factura y notas (opcional)"}</button>
                {mas && (
                  <fieldset>
                    <legend>Factura y notas</legend>
                    <label><span>Razón social</span><input maxLength={120} {...campo("razon_social")} /></label>
                    <label><span>NIF</span><input maxLength={20} {...campo("nif")} /></label>
                    <label className="ancho"><span>Notas internas</span><textarea rows={2} maxLength={1000} {...campo("notas")} /></label>
                  </fieldset>
                )}
                {error && <div className="fz-alta-error" role="alert">{error}</div>}
                <footer>
                  <span>Se crea en {s.n} igual que desde su superadministrador.</span>
                  <button type="submit" className="fz-alta-crear" disabled={enviando || !listo}>{enviando ? "Creando…" : `Dar de alta en ${s.n}`}</button>
                </footer>
              </form>
            )}

            {hecho && (
              <div className="fz-alta-hecho">
                <div className="fz-alta-ok"><Check size={26} strokeWidth={3} /></div>
                <h3>{hecho.nombre}</h3>
                <p>{hecho.nombre_sistema} · {hecho.estado === "prueba" ? `en prueba${hecho.prueba_hasta ? ` hasta el ${new Date(`${String(hecho.prueba_hasta).slice(0, 10)}T12:00:00`).toLocaleDateString("es-ES")}` : ""}` : "activo"}</p>
                <div className="fz-alta-datos">
                  {(hecho.acceso.panel || hecho.direccion) && (
                    <div><span>Entra en</span><b>{hecho.acceso.panel || hecho.direccion}</b>
                      <a href={hecho.acceso.panel || hecho.direccion} target="_blank" rel="noopener noreferrer" aria-label="Abrir"><ExternalLink size={15} /></a></div>
                  )}
                  <div><span>Usuario</span><b>{hecho.acceso.usuario}</b></div>
                  <div className="clave"><span>Clave temporal</span><b>{hecho.acceso.clave_temporal}</b>
                    <button type="button" onClick={() => copiar(hecho.acceso.clave_temporal, "clave")}>{copiado === "clave" ? <Check size={15} /> : <Copy size={15} />}</button></div>
                </div>
                <p className="fz-alta-aviso">Esta clave solo se ve ahora: Central no la guarda. Cópiala o envíasela antes de cerrar.</p>
                <div className="fz-alta-acciones">
                  {hecho.telefono && (
                    <a className="wa" href={`https://wa.me/${telWa(hecho.telefono)}?text=${encodeURIComponent(mensaje)}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={17} />Enviarle el acceso por WhatsApp</a>
                  )}
                  <button type="button" onClick={() => copiar(mensaje, "todo")}>{copiado === "todo" ? <Check size={16} /> : <Copy size={16} />}{copiado === "todo" ? "Copiado" : "Copiar el mensaje"}</button>
                  <button type="button" className="fin" onClick={() => { setAbierto(false); onCreado?.(hecho); }}>Listo</button>
                </div>
                <small className="fz-alta-nota">En unos segundos aparece en tu lista de clientes con su ficha.</small>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
