// Firztnet Central · Panel «Punto de venta» (enero de 2027): tus tiendas con Firztnet POS, dentro de Paneles.
// El programa vive en el ordenador de cada tienda, así que no hay web que abrir: este panel se hace con lo que cada
// tienda cuenta a Central cada 10 minutos (solo totales: nunca qué vendió ni a quién). Aquí se dan de alta, se cobran,
// se suspenden y se actualizan. Diseño: piezas de central-piezas.jsx y central-diseno.css.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Banknote, CalendarDays, CheckCircle2, CloudDownload, Copy, Eye, FileText, HardDrive, KeyRound, LockKeyhole, MessageCircle, Monitor, Pencil, Phone, Plus,
  ReceiptText, Store, Trash2, TriangleAlert, TrendingUp, Upload, X,
} from "lucide-react";
import { Aviso, Barra, Boton, Buscar, Cabecera, Carta, Cifras, Derecha, Etiqueta, Fila, Filas, Filtros, Pagina, Quien, Vacio } from "./central-piezas.jsx";
import { VentanaCobro } from "./central-pagos.jsx";
import { DIAS_PAGO } from "./central-clases.jsx";

const ESTADO_TIENDA = { prueba: ["En prueba", "azul"], activa: ["Activa", "bien"], suspendida: ["Suspendida", "mal"], baja: ["De baja", ""] };
const TIENDA_VACIA = { nombre: "", nif: "", contacto_nombre: "", contacto_telefono: "", contacto_email: "", modo: "cuota", cuota: "", max_equipos: 1, dias_gracia: 9, dias_sin_conexion: 15, notas: "" };
const MIN = 60000;
const euros = (c) => ((c || 0) / 100).toLocaleString("es-ES", { style: "currency", currency: "EUR", useGrouping: "always" });
const numero = (n) => (n || 0).toLocaleString("es-ES", { useGrouping: "always" });
const fecha = (iso) => (iso ? new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" }) : "—");
const diaMadrid = (d) => new Date(d).toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
const minutos = (iso) => (iso ? (Date.now() - new Date(iso).getTime()) / MIN : Infinity);
function hace(iso) {
  const min = Math.round(minutos(iso));
  if (min === Infinity || Number.isNaN(min)) return "nunca";
  if (min < 2) return "ahora mismo";
  if (min < 60) return `hace ${min} min`;
  if (min < 48 * 60) return `hace ${Math.round(min / 60)} h`;
  return `hace ${Math.round(min / 1440)} días`;
}
function whatsapp(tel, texto) {
  const n = String(tel || "").replace(/\D/g, "").replace(/^(?!34)(\d{9})$/, "34$1");
  return n.length >= 9 ? `https://wa.me/${n}?text=${encodeURIComponent(texto)}` : null;
}
const mensajeCodigo = (c) => `Hola${c.persona ? ` ${c.persona.split(/[ ,]/)[0]}` : ""}, ya tienes listo Firztnet Punto de venta para ${c.nombre}.\n\nTu código de activación: ${c.codigo}\n\n1. Abre el programa en el ordenador de la tienda.\n2. Pulsa «Tengo un código».\n3. Escríbelo y pulsa «Activar».\n\nCualquier duda, me dices.`;

/** Lo que cuenta una tienda, sumando sus ordenadores. Un aviso de otro día no cuenta como «hoy». */
function resumen(t) {
  const vivos = t.equipos.filter((e) => e.activo);
  const ultimo = vivos.map((e) => e.ultimo_parte).filter(Boolean).sort().pop() || null;
  const hoy = diaMadrid(Date.now());
  const deHoy = vivos.filter((e) => e.ultimo_parte && diaMadrid(e.ultimo_parte) === hoy);
  const suma = (l, k) => l.reduce((s, e) => s + (e.datos?.[k] || 0), 0);
  return {
    vivos, ultimo, conHoy: deHoy.length > 0, hoy: suma(deHoy, "ventas_hoy_cents"), tickets: suma(deHoy, "tickets_hoy"),
    conSemana: vivos.some((e) => e.datos?.ventas_7d_cents !== undefined && minutos(e.ultimo_parte) < 48 * 60),
    semana: suma(vivos.filter((e) => minutos(e.ultimo_parte) < 48 * 60), "ventas_7d_cents"),
  };
}
function conexion(r) {
  if (!r.vivos.length) return ["Sin activar", "ojo"];
  const m = minutos(r.ultimo);
  if (m <= 30) return ["Conectada", "bien"];
  return m > 24 * 60 ? ["Sin conexión", "mal"] : ["Apagada", ""];
}
/** Qué pide atención en una tienda: [texto, tono], lo más grave primero. */
function avisosDe(t, r, ultima) {
  if (!["activa", "prueba"].includes(t.estado)) return [];
  const a = [];
  if (t.clase !== "prueba") {
    if (t.impago) a.push(["Cuota vencida", "mal"]);
    else if (t.tramo === "retraso") a.push(["Cuota con retraso", "ojo"]);
  }
  if (t.estado === "prueba" && t.prueba_hasta) {
    const d = Math.round((new Date(`${t.prueba_hasta}T12:00:00`) - Date.now()) / 86400000);
    if (d <= 3) a.push([d < 0 ? "Se le ha acabado la prueba" : `La prueba acaba el ${fecha(t.prueba_hasta)}`, "ojo"]);
  }
  if (!r.vivos.length) a.push(["Falta activar su ordenador", "ojo"]);
  r.vivos.forEach((e) => {
    const de = r.vivos.length > 1 ? ` (${e.nombre || "ordenador"})` : "";
    const sin = minutos(e.ultimo_parte) > 24 * 60;
    if (sin) a.push([`${e.ultimo_parte ? `Sin conexión ${hace(e.ultimo_parte).replace("hace", "desde hace")}` : "Todavía no se ha conectado"}${de}`, "mal"]);
    if (e.datos?.bloqueado) a.push([`Bloqueada: no puede vender${de}`, "mal"]);
    if (!sin && !(minutos(e.ultima_copia) <= 48 * 60)) a.push([`${e.ultima_copia ? `Última copia ${hace(e.ultima_copia)}` : "Todavía sin copia"}${de}`, "ojo"]);
    if (e.reloj_atrasado) a.push([`Reloj mal puesto${de}`, "ojo"]);
    if (e.datos?.errores?.length) a.push([`${e.datos.errores.length} ${e.datos.errores.length === 1 ? "error" : "errores"} en el programa${de}`, "ojo"]);
    const o = ultima?.ordenadores?.find((x) => x.id === e.id);
    if (o && ["fallida", "manual", "aceptar"].includes(o.estado)) a.push([`${{ fallida: `La versión ${ultima.version} no se pudo instalar`, manual: `Hay que instalarle la ${ultima.version} a mano`, aceptar: `Le falta aceptar la versión ${ultima.version}` }[o.estado]}${de}`, o.estado === "fallida" ? "mal" : "ojo"]);
  });
  return a.sort((x, y) => (y[1] === "mal") - (x[1] === "mal"));
}

const Cifra = ({ texto, valor, sub, Icono, mal }) => (
  <div className="fzd-cifra"><div>{texto}<i className={`fzd-ico${mal ? " fzd-mal" : ""}`}><Icono size={16} strokeWidth={1.75} /></i></div><b>{valor}</b>{sub && <small>{sub}</small>}</div>
);

function FormTienda({ inicial, onGuardar, onCancelar }) {
  const [f, setF] = useState({ ...TIENDA_VACIA, clase: "real", dia_pago: 1, ...inicial, cuota: inicial?.cuota ? String(inicial.cuota).replace(".", ",") : "" });
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const esNueva = !inicial?.id;
  const poner = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const campo = (k, texto, props = {}) => <label>{texto}<input value={f[k] ?? ""} onChange={(e) => poner(k, e.target.value)} {...props} /></label>;
  async function enviar(e) {
    e.preventDefault();
    if (guardando) return; // dos pulsaciones seguidas no crean dos tiendas
    setError(""); setGuardando(true);
    try { await onGuardar(f); } catch (x) { setError(x.message); setGuardando(false); }
  }
  return (
    <Carta titulo={esNueva ? "Nueva tienda" : `Editar ${inicial.nombre}`} Icono={esNueva ? Store : Pencil} lado={<Boton Icono={X} title="Cerrar sin guardar" onClick={onCancelar} />}>
      <form onSubmit={enviar}>
        <div className="fzs-alta-pos">
          <fieldset><legend>La tienda</legend>
            {campo("nombre", "Nombre de la tienda", { required: true, autoFocus: true, maxLength: 120 })}
            {campo("nif", "NIF (opcional)", { maxLength: 20 })}
          </fieldset>
          <fieldset><legend>Con quién hablas</legend>
            {campo("contacto_nombre", "Persona de contacto")}
            {campo("contacto_telefono", "Teléfono (WhatsApp)", { inputMode: "tel" })}
            {campo("contacto_email", "Correo (opcional)", { type: "email" })}
          </fieldset>
          <fieldset><legend>Cómo paga</legend>
            <label>Forma de pago<select value={f.modo} onChange={(e) => poner("modo", e.target.value)}><option value="cuota">Cuota mensual</option><option value="unico">Pago único</option></select></label>
            {campo("cuota", f.modo === "cuota" ? "Cuota al mes (€)" : "Precio pagado (€)", { inputMode: "decimal" })}
            {esNueva && f.modo === "cuota" && <label>Día de pago<select value={f.dia_pago} onChange={(e) => poner("dia_pago", Number(e.target.value))}>{DIAS_PAGO.map((n) => <option key={n} value={n}>El {n} de cada mes</option>)}</select></label>}
          </fieldset>
          <fieldset><legend>El programa</legend>
            {campo("max_equipos", "Ordenadores que pueden usarlo", { type: "number", min: 1, max: 20 })}
            {f.modo === "cuota" && campo("dias_gracia", "Días de margen si no paga", { type: "number", min: 9, max: 60 })}
            {f.modo === "cuota" && campo("dias_sin_conexion", "Días máximo sin internet", { type: "number", min: 3, max: 90 })}
          </fieldset>
        </div>
        <div className="fzs-form" style={{ paddingTop: 0 }}>
          <label className="fzs-ancho">Notas (solo las ves tú)<textarea rows={2} value={f.notas ?? ""} onChange={(e) => poner("notas", e.target.value)} /></label>
        </div>
        {error && <div className="fzs-cuerpo"><Aviso tono="mal">{error}</Aviso></div>}
        <div className="fzs-pie">
          {esNueva && <><Filtros etiqueta="Tipo de cliente" valor={f.clase} onElegir={(v) => poner("clase", v)} opciones={[["real", "Cliente real"], ["prueba", "De prueba, no cuenta"]]} /></>}
          <Derecha>
            <Boton onClick={onCancelar}>Cancelar</Boton>
            <Boton tipo="pri" type="submit" disabled={guardando}>{guardando ? "Guardando…" : esNueva ? "Crear tienda y ver su código" : "Guardar cambios"}</Boton>
          </Derecha>
        </div>
      </form>
    </Carta>
  );
}

/** Un código grande para dictar, copiar o mandar por WhatsApp. */
function CartaCodigo({ titulo, Icono, codigo, children, onCopiar, onCerrar, extra }) {
  const ref = useRef(null);
  useEffect(() => { ref.current?.scrollIntoView({ behavior: "smooth", block: "center" }); }, [codigo]);
  return (
    <div ref={ref}>
      <Carta titulo={titulo} Icono={Icono} className="fzs-destaca" lado={<Boton Icono={X} title="Cerrar" onClick={onCerrar} />}>
        <div className="fzs-codigo"><strong>{codigo}</strong><div className="fzs-acc"><Boton tipo="pri" Icono={Copy} onClick={onCopiar}>Copiar</Boton>{extra}</div><div className="fzs-tx">{children}</div></div>
      </Carta>
    </div>
  );
}

export default function PuntoVentaPanel({ apiGet, apiPost, apiPatch, apiDelete, pedir, visible = true, recarga = 0 }) {
  const [apartado, setApartado] = useState("tiendas");
  const [filtro, setFiltro] = useState("");
  const [buscar, setBuscar] = useState("");
  const [tiendas, setTiendas] = useState(null);
  const [cuando, setCuando] = useState(null);
  const [fallo, setFallo] = useState("");
  const [versiones, setVersiones] = useState(null);
  const [config, setConfig] = useState(null);
  const [nueva, setNueva] = useState(false);
  const [editando, setEditando] = useState(null);
  const [abierta, setAbierta] = useState(null);
  const [detalle, setDetalle] = useState(null);
  const [aviso, setAviso] = useState("");
  const [codigo, setCodigo] = useState(null);
  const [pagando, setPagando] = useState(null);
  const [licencia, setLicencia] = useState(null);
  const [rescate, setRescate] = useState(null);

  const turno = useRef(0);
  // Si Central no contesta un momento, se queda lo último que se vio (y se dice): nunca «no hay tiendas»
  const cargar = useCallback(async () => {
    const n = ++turno.current; // si dos peticiones se cruzan, solo vale la última
    try { const l = await apiGet("/central/pos/tiendas"); if (n !== turno.current) return; setTiendas(l); setCuando(new Date().toISOString()); setFallo(""); }
    catch (e) { if (n === turno.current) setFallo(e.message === "Failed to fetch" ? "No hay conexión con Central" : e.message); }
  }, [apiGet]);
  const cargarVersiones = useCallback(() => apiGet("/central/pos/versiones").then(setVersiones).catch(() => setVersiones((v) => v || { versiones: [], fallo: true })), [apiGet]);
  useEffect(() => { cargar(); cargarVersiones(); apiGet("/central/pos/estado").then(setConfig).catch(() => setConfig(null)); }, [cargar, cargarVersiones, apiGet, recarga]);
  useEffect(() => {
    if (!visible) return undefined;
    const t = setInterval(() => { if (!document.hidden) cargar(); }, MIN);
    return () => clearInterval(t);
  }, [visible, cargar]);
  useEffect(() => {
    if (!abierta) { setDetalle(null); return undefined; }
    let vale = true;
    apiGet(`/central/pos/tiendas/${abierta}`).then((d) => vale && setDetalle(d)).catch(() => {});
    return () => { vale = false; };
  }, [abierta, tiendas, apiGet]);

  const bien = (texto) => setAviso(`✓ ${texto}`);
  const copiar = async (texto, que) => { try { await navigator.clipboard.writeText(texto); bien(`${que} copiado`); } catch { setAviso("No se pudo copiar: selecciónalo y cópialo a mano."); } };
  const verSolo = (x) => { setCodigo(x.codigo || null); setLicencia(x.licencia || null); setRescate(x.rescate || null); };
  const paraCodigo = (t, c, nuevo) => ({ nombre: t.nombre, persona: t.contacto_nombre, telefono: t.contacto_telefono, codigo: c, nuevo });

  async function crear(f) {
    const r = await apiPost("/central/pos/tiendas", f);
    setNueva(false);
    bien(`Tienda creada: ${r.nombre}`);
    verSolo({ codigo: { ...paraCodigo({ ...f, nombre: r.nombre }, r.codigo, true), alta: true } });
    await cargar();
  }
  async function guardar(t, f) {
    await apiPatch(`/central/pos/tiendas/${t.id}`, f);
    setEditando(null);
    bien(`Guardado: ${f.nombre}`);
    await cargar();
  }
  async function nuevoCodigo(t) {
    if (!window.confirm(`¿Crear un código nuevo para ${t.nombre}? El anterior deja de valer (los ordenadores ya activados siguen funcionando).`)) return;
    try { const r = await apiPost(`/central/pos/tiendas/${t.id}/codigo`, {}); verSolo({ codigo: paraCodigo(t, r.codigo, true) }); await cargar(); } catch (e) { setAviso(e.message); }
  }
  async function verCodigo(t) {
    try { const r = await apiGet(`/central/pos/tiendas/${t.id}/codigo`); verSolo({ codigo: paraCodigo(t, r.codigo, false) }); } catch (e) { setAviso(e.message); }
  }
  async function pagoHecho(r) {
    setPagando(null);
    bien(`Pago apuntado en «Ventas»${r.pagado_hasta ? `. Pagado hasta el ${fecha(r.pagado_hasta)}` : ""}. La tienda lo recibe en su próxima conexión.`);
    await cargar();
  }
  async function cambiarEstado(t, estado) {
    const textos = { suspendida: `¿Suspender ${t.nombre}? En su próxima conexión dejará de poder vender (podrá consultar sus datos).`, activa: `¿Reactivar ${t.nombre}?` };
    if (!window.confirm(textos[estado])) return;
    try { await apiPatch(`/central/pos/tiendas/${t.id}`, { estado }); await cargar(); } catch (e) { setAviso(e.message); }
  }
  async function borrar(t) {
    const vivos = t.equipos.filter((e) => e.activo).length;
    const texto = `¿Borrar la tienda «${t.nombre}»?\n\nSe borran de tu panel: la tienda, sus ordenadores y sus copias de seguridad guardadas aquí. Los cobros ya apuntados en «Ventas» se quedan.\n\n`
      + (vivos ? `Atención: tiene ${vivos} ordenador(es) activado(s). Dejarán de informarte, pero el programa NO se bloquea solo. Si quieres que deje de vender, pulsa «Cancelar» y usa antes «Suspender».\n\n` : "")
      + "Esto no se puede deshacer.";
    if (!window.confirm(texto)) return;
    try { await apiDelete(`/central/pos/tiendas/${t.id}`); setAbierta(null); bien(`Tienda borrada: ${t.nombre}`); await cargar(); } catch (e) { setAviso(e.message); }
  }
  async function licenciaManual(t) {
    const id = window.prompt(`Licencia sin internet para ${t.nombre}.\nEscribe el ID del equipo (12 cifras) que sale en su pantalla de activación, pestaña «Sin internet»:`);
    if (!id) return;
    try { const r = await apiPost(`/central/pos/tiendas/${t.id}/licencia-manual`, { machine_id: id }); verSolo({ licencia: { nombre: t.nombre, texto: r.licencia } }); } catch (e) { setAviso(e.message); }
  }
  async function codigoRescate(t, e) {
    const usuario = window.prompt(`Contraseña olvidada en «${e.nombre}» (${t.nombre}).\nEscribe el usuario del punto de venta (normalmente «admin»):`, "admin");
    if (!usuario) return;
    try { const r = await apiPost(`/central/pos/equipos/${e.id}/rescate`, { usuario }); verSolo({ rescate: { ...r, tienda: t.nombre } }); } catch (x) { setAviso(x.message); }
  }
  async function desactivar(e) {
    if (!window.confirm(`¿Desactivar el ordenador «${e.nombre}»? Dejará de informar y tendrá que activarse con un código nuevo.`)) return;
    try { await apiPost(`/central/pos/equipos/${e.id}/desactivar`, {}); await cargar(); } catch (x) { setAviso(x.message); }
  }
  async function descargar(t, e, nombre) {
    try {
      const res = await pedir(`/central/pos/equipos/${e.id}/copias/${nombre}`);
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "No se pudo descargar");
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url; a.download = `pos-${t.slug || "tienda"}-${nombre.slice(0, 15)}.db`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (x) { setAviso(x.message); }
  }

  const ultima = useMemo(() => (versiones?.versiones || []).find((v) => v.estado === "publicada"), [versiones]);
  const lista = useMemo(() => (tiendas || []).map((t) => { const r = resumen(t); return { t, r, avisos: avisosDe(t, r, ultima) }; }), [tiendas, ultima]);
  if (!tiendas) return <Pagina>{fallo ? <Aviso tono="mal">{fallo}. Pulsa recargar, arriba a la derecha.</Aviso> : <div className="fzs-tx" role="status">Cargando tus tiendas…</div>}</Pagina>;

  const q = buscar.trim().toLowerCase();
  const pasa = { "": () => true, atencion: (x) => x.avisos.length > 0 };
  const visibles = lista.filter((x) => (pasa[filtro] ? pasa[filtro](x) : x.t.estado === filtro) && (!q || `${x.t.nombre} ${x.t.contacto_nombre || ""} ${x.t.contacto_telefono || ""} ${x.t.nif || ""}`.toLowerCase().includes(q)));
  const reales = lista.filter((x) => x.t.clase !== "prueba"); // las de prueba se ven en la lista, pero no cuentan
  const vivas = reales.filter((x) => ["activa", "prueba"].includes(x.t.estado));
  const conHoy = vivas.filter((x) => x.r.conHoy);
  const total = (l, k) => l.reduce((s, x) => s + x.r[k], 0);
  const enPrueba = reales.filter((x) => x.t.estado === "prueba").length;
  const conCuota = reales.filter((x) => x.t.estado === "activa" && x.t.modo === "cuota");
  const impagos = reales.filter((x) => x.t.impago).length;
  const atencion = lista.filter((x) => x.avisos.length);
  const abrirTienda = (id) => { setApartado("tiendas"); setFiltro(""); setBuscar(""); setEditando(null); setAbierta(id); setTimeout(() => document.getElementById(`pos-tienda-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 60); };

  const fila = ({ t, r, avisos }) => {
    if (editando === t.id) return <div key={t.id} className="fzs-dentro-fila"><FormTienda inicial={t} onGuardar={(f) => guardar(t, f)} onCancelar={() => setEditando(null)} /></div>;
    const [conTexto, conTono] = conexion(r);
    const ab = abierta === t.id;
    const equipos = detalle?.id === t.id ? detalle.equipos : t.equipos;
    const pago = t.modo !== "cuota" ? "" : t.impago ? "vencida" : t.tramo === "retraso" ? "con retraso" : t.tramo === "plazo" ? "le toca pagar" : "al mes";
    const wa = whatsapp(t.contacto_telefono, `Hola${t.contacto_nombre ? ` ${t.contacto_nombre.split(/[ ,]/)[0]}` : ""}, te escribo de Firztnet por el punto de venta de ${t.nombre}.`);
    return (
      <React.Fragment key={t.id}>
        <Fila id={`pos-tienda-${t.id}`} className={`fzs-web${ab ? " fzs-on" : ""}`}>
          <Quien sistema="pos" nombre={t.nombre} titulo="Ver la tienda" onAbrir={() => setAbierta(ab ? null : t.id)} sub={[t.contacto_nombre, t.contacto_telefono].filter(Boolean).join(" · ") || "Sin contacto"}
            extra={<>{t.estado !== "activa" && <Etiqueta tono={(ESTADO_TIENDA[t.estado] || ESTADO_TIENDA.baja)[1]}>{(ESTADO_TIENDA[t.estado] || ESTADO_TIENDA.baja)[0]}</Etiqueta>}{t.clase === "prueba" && <Etiqueta title="No cuenta en las cifras ni se le cobra">De prueba</Etiqueta>}</>} />
          <div className="fzs-conexion"><span><i className={`fzs-punto fzs-p-${conTono || "nada"}`} />{conTexto}</span><small>{r.ultimo ? hace(r.ultimo) : avisos.length ? "falta su código" : ""}</small></div>
          <div className="fzs-num fzs-der" data-nombre="Hoy">{r.conHoy ? <>{euros(r.hoy)}<small>{numero(r.tickets)} {r.tickets === 1 ? "ticket" : "tickets"}</small></> : <span className="fzs-sin" title="Hoy todavía no se ha conectado">—</span>}</div>
          <div className="fzs-num fzs-der" data-nombre="7 días">{r.conSemana ? euros(r.semana) : <span className="fzs-sin">—</span>}</div>
          <div className="fzs-num fzs-der" data-nombre="Cuota">{t.modo === "cuota" ? <>{euros(Math.round((t.cuota || 0) * 100))}<small className={t.impago ? "fzs-t-mal" : t.tramo === "retraso" ? "fzs-t-ojo" : undefined}>{pago}</small></> : <>Pago único</>}</div>
          <div className="fzs-acc">
            <Boton aria-expanded={ab} onClick={() => setAbierta(ab ? null : t.id)}>{ab ? "Cerrar" : "Ver"}</Boton>
            <Boton tipo="fila" onClick={() => setPagando(t)}>Apuntar pago</Boton>
          </div>
        </Fila>
        {ab && (
          <div className="fzs-detalle fzs-tienda">
            {avisos.length > 0 && <div className="fzs-acc fzs-izq">{avisos.map(([texto, tono]) => <Etiqueta key={texto} tono={tono}>{texto}</Etiqueta>)}</div>}
            <div className="fzs-acc fzs-izq">
              <Boton Icono={Pencil} onClick={() => setEditando(t.id)}>Editar</Boton>
              {t.codigo_guardado && <Boton Icono={Eye} onClick={() => verCodigo(t)}>Ver código</Boton>}
              <Boton Icono={KeyRound} onClick={() => nuevoCodigo(t)}>Código nuevo</Boton>
              <Boton Icono={FileText} onClick={() => licenciaManual(t)}>Licencia sin internet</Boton>
              {t.contacto_telefono && <Boton Icono={Phone} title={`Llamar al ${t.contacto_telefono}`} href={`tel:${t.contacto_telefono}`} />}
              {wa && <Boton tipo="wa" Icono={MessageCircle} href={wa}>WhatsApp</Boton>}
              <span className="fzs-hueco" />
              {["suspendida", "baja"].includes(t.estado) ? <Boton tipo="bien" onClick={() => cambiarEstado(t, "activa")}>Reactivar</Boton> : <Boton tipo="mal" onClick={() => cambiarEstado(t, "suspendida")}>Suspender</Boton>}
              <Boton tipo="mal" Icono={Trash2} title="Borrar la tienda" onClick={() => borrar(t)} />
            </div>
            <dl className="fzs-datos">
              {t.modo === "cuota" && t.estado !== "prueba" && <div><dt>Pagado hasta</dt><dd>{fecha(t.pagado_hasta)}</dd></div>}
              {t.estado === "prueba" && <div><dt>Prueba hasta</dt><dd>{fecha(t.prueba_hasta)}</dd></div>}
              <div><dt>Ordenadores</dt><dd>{r.vivos.length} de {t.max_equipos}</dd></div>
              <div><dt>Máximo sin internet</dt><dd>{t.dias_sin_conexion} días</dd></div>
              {t.contacto_email && <div><dt>Correo</dt><dd>{t.contacto_email}</dd></div>}
              {t.nif && <div><dt>NIF</dt><dd>{t.nif}</dd></div>}
              <div><dt>Alta</dt><dd>{fecha(t.creado)}</dd></div>
            </dl>
            {t.notas && <div className="fzs-tx">{t.notas}</div>}
            {equipos.map((e) => (
              <div key={e.id} className={`fzs-equipo${e.activo ? "" : " fzs-quitado"}`}>
                <div className="fzs-acc fzs-izq">
                  <Monitor size={16} strokeWidth={1.75} aria-hidden="true" /><b>{e.nombre || "Ordenador"}</b><span className="fzs-tx">ID {e.machine_id}</span>
                  {!e.activo && <Etiqueta>Desactivado</Etiqueta>}
                  <span className="fzs-hueco" />
                  {e.activo && <Boton Icono={LockKeyhole} onClick={() => codigoRescate(t, e)}>Contraseña olvidada</Boton>}
                  {e.activo && <Boton tipo="mal" onClick={() => desactivar(e)}>Desactivar</Boton>}
                </div>
                <dl className="fzs-datos">
                  <div><dt>Versión</dt><dd>{e.version || "—"}</dd></div>
                  <div><dt>Último aviso</dt><dd>{hace(e.ultimo_parte)}</dd></div>
                  <div><dt>Última venta</dt><dd>{e.datos?.ultima_venta ? new Date(e.datos.ultima_venta.replace(" ", "T")).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—"}</dd></div>
                  <div><dt>Productos</dt><dd>{e.datos?.productos !== undefined ? numero(e.datos.productos) : "—"}</dd></div>
                  <div><dt>Última copia</dt><dd>{hace(e.ultima_copia)}</dd></div>
                </dl>
                {e.actualizacion && (
                  <div className={`fzs-tx${e.actualizacion.estado === "fallida" ? " fzs-t-mal" : ""}`}>
                    {{ instalada: `Actualizado a la ${e.actualizacion.version} ${hace(e.actualizacion.fecha)}`, descargada: `Versión ${e.actualizacion.version} descargada: falta que la tienda pulse «Actualizar»`, fallida: `La ${e.actualizacion.version} no arrancó y volvió a la anterior: ${e.actualizacion.detalle || ""}` }[e.actualizacion.estado]}
                  </div>
                )}
                {e.datos?.errores?.length > 0 && <div className="fzs-tx fzs-t-mal">Errores: {e.datos.errores.slice(-3).join(" · ")}</div>}
                {e.copias?.length > 0 && (
                  <div className="fzs-acc fzs-izq"><span className="fzs-tx">Descargar copia</span>
                    {e.copias.slice(0, 7).map((c) => <Boton key={c} title="Descargar la copia de ese día" onClick={() => descargar(t, e, c)}>{`${c.slice(6, 8)}/${c.slice(4, 6)} ${c.slice(9, 11)}:${c.slice(11, 13)}`}</Boton>)}
                  </div>
                )}
              </div>
            ))}
            {t.equipos.length === 0 && <div className="fzs-tx">Aún no hay ningún ordenador activado. En la tienda: abrir el programa → «Tengo un código».</div>}
          </div>
        )}
      </React.Fragment>
    );
  };

  return (
    <Pagina>
      {pagando && <VentanaCobro unidad="mes" sinCuotas={pagando.modo !== "cuota"} cliente={{ nombre: pagando.nombre, importe_cents: Math.round((pagando.cuota || 0) * 100), primer_pago: pagando.primer_pago }}
        enviar={({ cuotas, ...d }) => apiPost(`/central/pos/tiendas/${pagando.id}/pago`, { ...d, meses: cuotas })} onHecho={pagoHecho} onCerrar={() => setPagando(null)} />}

      <header className="fzs-portada">
        <div><h1>Punto de venta</h1><small role="status">{fallo ? <span className="fzs-t-mal">{fallo}: ves lo último que llegó</span> : `Actualizado ${hace(cuando)}`}</small></div>
        <div className="fzd-pestanas" role="tablist" aria-label="Apartados del punto de venta">
          {[["tiendas", "Tiendas"], ["actualizaciones", "Actualizaciones"]].map(([k, n]) => <button key={k} type="button" role="tab" aria-selected={apartado === k} onClick={() => setApartado(k)}>{n}</button>)}
        </div>
        <Boton tipo="pri" Icono={Plus} onClick={() => { setApartado("tiendas"); setNueva(true); verSolo({}); }}>Nueva tienda</Boton>
      </header>

      {config && !config.licencias && <Aviso tono="mal">Falta poner en Railway la variable POS_CLAVE_PRIVADA (está en el archivo «PRIVADO-claves-punto-de-venta.txt»). Sin ella las tiendas no se pueden activar.</Aviso>}
      <Aviso tono={aviso.startsWith("✓") ? "bien" : "mal"}>{aviso.replace(/^✓ /, "")}</Aviso>

      {apartado === "tiendas" && codigo && (
        <CartaCodigo titulo={`${codigo.nuevo ? "Código nuevo" : "Código de activación"} de ${codigo.nombre}`} Icono={KeyRound} codigo={codigo.codigo} onCopiar={() => copiar(codigo.codigo, "Código")} onCerrar={() => setCodigo(null)}
          extra={whatsapp(codigo.telefono, "") ? <Boton tipo="wa" Icono={MessageCircle} href={whatsapp(codigo.telefono, mensajeCodigo(codigo))}>Enviar por WhatsApp con las instrucciones</Boton> : null}>
          En la tienda: abrir el programa → «Tengo un código» → escribirlo → «Activar». Puedes volver a verlo cuando quieras en la tienda.
          {codigo.nuevo && !codigo.alta ? " El código anterior ya no sirve; los ordenadores ya activados siguen funcionando." : ""}
          {!whatsapp(codigo.telefono, "") ? " Si le pones un teléfono, podrás mandárselo por WhatsApp." : ""}
        </CartaCodigo>
      )}
      {apartado === "tiendas" && rescate && (
        <CartaCodigo titulo={`Contraseña olvidada · ${rescate.tienda}`} Icono={LockKeyhole} codigo={rescate.codigo} onCopiar={() => copiar(rescate.codigo, "Código")} onCerrar={() => setRescate(null)}>
          Para el usuario «{rescate.usuario}» en «{rescate.equipo}». Díctaselo por teléfono: vale unos {rescate.minutos} minutos y una sola vez. En la tienda: pantalla de entrada → «¿Has olvidado la contraseña?». Funciona aunque no tenga internet.
          {rescate.aviso && <b className="fzs-t-mal"> {rescate.aviso}</b>}
        </CartaCodigo>
      )}
      {apartado === "tiendas" && licencia && (
        <Carta titulo={`Licencia sin internet de ${licencia.nombre}`} Icono={FileText} className="fzs-destaca" lado={<><Boton tipo="pri" Icono={Copy} onClick={() => copiar(licencia.texto, "Texto de la licencia")}>Copiar</Boton><Boton Icono={X} title="Cerrar" onClick={() => setLicencia(null)} /></>}>
          <div className="fzs-form"><label className="fzs-ancho">Pégala en su pantalla de activación → «Sin internet»<textarea readOnly rows={4} value={licencia.texto} onFocus={(e) => e.target.select()} /></label></div>
        </Carta>
      )}
      {nueva && <div className={apartado === "tiendas" ? undefined : "fzs-plegado"}><FormTienda onGuardar={crear} onCancelar={() => setNueva(false)} /></div>}

      {apartado === "actualizaciones" ? <Actualizaciones datos={versiones} tiendas={tiendas} apiPost={apiPost} apiPatch={apiPatch} apiDelete={apiDelete} pedir={pedir} onCambio={() => { cargarVersiones(); cargar(); }} /> : (
        <>
          <Cifras>
            <Cifra texto="Ventas de hoy" valor={euros(total(conHoy, "hoy"))} sub={`${conHoy.length} de ${vivas.length} conectadas hoy`} Icono={TrendingUp} />
            <Cifra texto="Tickets de hoy" valor={numero(total(conHoy, "tickets"))} Icono={ReceiptText} />
            <Cifra texto="Últimos 7 días" valor={euros(total(vivas, "semana"))} Icono={CalendarDays} />
            <Cifra texto="Tiendas activas" valor={reales.filter((x) => x.t.estado === "activa").length} sub={enPrueba ? `${enPrueba} en prueba` : ""} Icono={Store} />
            <Cifra texto="Cuotas al mes" valor={euros(conCuota.reduce((s, x) => s + Math.round((x.t.cuota || 0) * 100), 0))} sub={impagos ? `${impagos} sin pagar` : ""} Icono={Banknote} mal={impagos > 0} />
          </Cifras>
          <div className="fzs-dos fzs-pos">
            <Carta>
              <Barra>
                <Filtros etiqueta="Qué tiendas" valor={filtro} onElegir={setFiltro} opciones={[["", "Todas", lista.length], ["atencion", "Con avisos", atencion.length, "ojo"], ...[["activa", "Activas"], ["prueba", "En prueba"], ["suspendida", "Suspendidas"], ["baja", "De baja"]].map(([k, texto]) => [k, texto, lista.filter((x) => x.t.estado === k).length, k === "suspendida" ? "mal" : ""]).filter((o) => o[2] > 0 || o[0] === filtro)]} />
                <Derecha><Buscar valor={buscar} onCambio={setBuscar} texto="Buscar tienda" /></Derecha>
              </Barra>
              {!visibles.length ? <Vacio Icono={Store}>{lista.length ? "Ninguna tienda en este grupo." : "Todavía no hay tiendas. Pulsa «Nueva tienda» y al crearla te saldrá su código de activación."}</Vacio> : (
                <Filas columnas="minmax(170px,1.5fr) minmax(112px,.7fr) minmax(86px,.6fr) minmax(86px,.6fr) minmax(82px,.5fr) auto">
                  <Cabecera textos={["Tienda", "Conexión", ">Hoy", ">7 días", ">Cuota", ""]} />
                  {visibles.map(fila)}
                </Filas>
              )}
              <p className="fzs-nota">Cada tienda avisa a Central cada 10 minutos mientras tiene el programa abierto e internet: solo manda totales. Sin internet sigue vendiendo. Si no paga, pasado su margen (como pronto el día 11), deja de poder vender en su siguiente conexión.</p>
            </Carta>
            <div className="fzs-pagina">
              <Carta titulo="Necesitan atención" Icono={TriangleAlert} lado={atencion.length || ""}>
                {!atencion.length ? <Vacio Icono={CheckCircle2}>Todas tus tiendas van bien.</Vacio> : (
                  <div className="fzs-avisos">
                    {atencion.map(({ t, avisos }) => (
                      <button key={t.id} type="button" onClick={() => abrirTienda(t.id)}>
                        <i className={`fzs-punto fzs-p-${avisos[0][1]}`} /><span><b>{t.nombre}</b>{avisos.map(([texto]) => <small key={texto}>{texto}</small>)}</span>
                      </button>
                    ))}
                  </div>
                )}
              </Carta>
              <Carta titulo="Versión del programa" Icono={CloudDownload}>
                {!ultima ? <Vacio>{versiones?.fallo ? "No se pudo consultar." : versiones ? "Ninguna versión publicada." : "Cargando…"}</Vacio> : (
                  <div className="fzs-cuerpo">
                    <div className="fzs-linea"><span>Publicada</span><b>{ultima.version}</b></div>
                    <div className="fzs-linea"><span>Ordenadores al día</span><b>{ultima.equipos_al_dia} de {ultima.equipos_destino}</b></div>
                    <div className="fzs-medidor" style={{ margin: "8px 0 12px" }}><i style={{ width: `${ultima.equipos_destino ? (ultima.equipos_al_dia / ultima.equipos_destino) * 100 : 0}%` }} /></div>
                    <Boton onClick={() => setApartado("actualizaciones")}>Ver actualizaciones</Boton>
                  </div>
                )}
              </Carta>
            </div>
          </div>
        </>
      )}
    </Pagina>
  );
}

// -------------------- Actualizaciones a distancia --------------------
// Subes el .zip de compilar.ps1 con sus novedades; Central lo firma. Lo mandas a una tienda de prueba o a todas;
// cada ordenador lo descarga solo y la tienda ve el aviso con las novedades.
const ESTADO_VERSION = { borrador: ["Sin publicar", ""], publicada: ["Publicada", "bien"], retirada: ["Retirada", "mal"] };
const TONO_ORDENADOR = { al_dia: "bien", fallida: "mal", sin_noticias: "mal", manual: "ojo", aceptar: "ojo" };
const mb = (n) => (n >= 1073741824 ? `${(n / 1073741824).toLocaleString("es-ES", { maximumFractionDigits: 1 })} GB` : `${Math.round((n || 0) / 1048576)} MB`);

function Actualizaciones({ datos, tiendas, apiPost, apiPatch, apiDelete, pedir, onCambio }) {
  const [archivo, setArchivo] = useState(null);
  const [version, setVersion] = useState("");
  const [notas, setNotas] = useState("");
  const [subiendo, setSubiendo] = useState(false);
  const [aviso, setAviso] = useState("");
  function elegir(f) {
    setArchivo(f || null);
    const m = f && f.name.match(/(\d+\.\d+\.\d+)/);
    if (m) setVersion(m[1]);
  }
  async function subir(ev) {
    ev.preventDefault();
    if (!archivo) { setAviso("Elige el archivo .zip que hace compilar.ps1 (carpeta «salida»)."); return; }
    setSubiendo(true); setAviso("");
    try {
      const fd = new FormData();
      fd.append("paquete", archivo); fd.append("version", version.trim()); fd.append("notas", notas);
      const res = await pedir("/central/pos/versiones", { method: "POST", body: fd });
      const r = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(r.error || `Error ${res.status}`);
      setAviso(`✓ Versión ${r.version} subida y firmada. Elige a quién se la mandas y pulsa «Publicar».`);
      ev.target.reset?.(); setArchivo(null); setVersion(""); setNotas("");
      onCambio();
    } catch (e) { setAviso(e.message); } finally { setSubiendo(false); }
  }
  async function cambiar(v, cambios, texto) {
    if (texto && !window.confirm(texto)) return;
    try { await apiPatch(`/central/pos/versiones/${v.id}`, cambios); setAviso(""); onCambio(); } catch (e) { setAviso(e.message); }
  }
  async function liberar() {
    if (!window.confirm("¿Borrar los .zip de las versiones viejas que ya no se ofrecen a ninguna tienda? Se guardan siempre las 3 más nuevas y las que alguna tienda puede recibir todavía. Las fichas de las versiones se quedan como historial.")) return;
    try { const r = await apiPost("/central/pos/versiones/limpiar", {}); setAviso(`✓ Liberados ${mb(r.liberado)}.`); onCambio(); } catch (e) { setAviso(e.message); }
  }
  async function borrar(v) {
    if (!window.confirm(`¿Borrar la versión ${v.version}? Las tiendas que aún no la tengan dejarán de recibirla.`)) return;
    try { await apiDelete(`/central/pos/versiones/${v.id}`); onCambio(); } catch (e) { setAviso(e.message); }
  }
  const e = datos?.espacio;
  const uso = e?.total > 0 ? e.usado / e.total : 0;

  return (
    <div className="fzs-dos fzs-pos">
      <div className="fzs-pagina">
        {!datos && <div className="fzs-tx">Cargando…</div>}
        {datos?.fallo && <Aviso tono="mal">No se pudieron cargar las versiones. Pulsa recargar, arriba a la derecha.</Aviso>}
        {datos && !datos.fallo && !datos.versiones.length && <Carta><Vacio Icono={CloudDownload}>Todavía no has subido ninguna versión.</Vacio></Carta>}
        {(datos?.versiones || []).map((v) => {
          const [texto, tono] = ESTADO_VERSION[v.estado] || ESTADO_VERSION.borrador;
          return (
            <Carta key={v.id} titulo={`Versión ${v.version}`} Icono={CloudDownload} lado={<>{v.estado === "publicada" && <span>{v.equipos_al_dia} de {v.equipos_destino} al día{v.fallidas ? ` · ${v.fallidas} con fallo` : ""}</span>}<Etiqueta tono={tono}>{texto}</Etiqueta></>}>
              <div className="fzs-cuerpo">
                <div className="fzs-tx">{mb(v.tamano)} · subida {hace(v.subida)}{v.archivo_guardado === false ? " · archivo borrado para ahorrar espacio, queda como historial" : ""}</div>
                <div className="fzs-novedades">{v.notas || "Sin novedades escritas (la tienda verá «Mejoras de funcionamiento y seguridad»)."}</div>
              </div>
              {v.estado === "publicada" && (v.ordenadores || []).length > 0 && (
                <Filas columnas="minmax(150px,1fr) 80px minmax(200px,1.8fr) 110px">
                  {[...v.ordenadores].sort((a, b) => (a.estado === "al_dia") - (b.estado === "al_dia")).map((o) => (
                    <Fila key={o.id} className="fzs-corta"><div><b className="fzs-fuerte">{o.tienda}</b><small className="fzs-sub">{o.equipo}</small></div><span className="fzs-num">{o.version || "?"}</span>
                      <div className="fzs-tx"><i className={`fzs-punto fzs-p-${TONO_ORDENADOR[o.estado] || "azul"}`} /> {o.texto}</div><span className="fzs-tx fzs-der">{o.ultimo_parte ? hace(o.ultimo_parte) : "nunca"}</span></Fila>
                  ))}
                </Filas>
              )}
              <div className="fzs-pie">
                <Filtros etiqueta="A quién se ofrece" valor={v.destino} onElegir={(d) => d !== v.destino && cambiar(v, { destino: d })} opciones={[["prueba", "Solo las elegidas"], ["todas", "Todas las tiendas"]]} />
                <Derecha>
                  {v.estado !== "publicada" && v.archivo_guardado !== false && <Boton tipo="pri" onClick={() => cambiar(v, { estado: "publicada" }, `¿Publicar la versión ${v.version} para ${v.destino === "todas" ? "TODAS las tiendas" : "las tiendas elegidas"}? Los ordenadores la descargarán en su próxima conexión (máximo 10 minutos) y la tienda verá el aviso.`)}>Publicar</Boton>}
                  {v.estado === "publicada" && <Boton tipo="mal" onClick={() => cambiar(v, { estado: "retirada" }, `¿Retirar la versión ${v.version}? Los ordenadores que aún no la hayan instalado dejarán de verla (los que ya la tienen se quedan con ella).`)}>Retirar</Boton>}
                  <Boton tipo="mal" Icono={Trash2} title={`Borrar la versión ${v.version}`} onClick={() => borrar(v)} />
                </Derecha>
                {v.destino === "prueba" && <div className="fzs-elegidas">{tiendas.map((t) => <label key={t.id}><input type="checkbox" checked={v.tiendas.includes(t.id)} onChange={(x) => cambiar(v, { tiendas: x.target.checked ? [...v.tiendas, t.id] : v.tiendas.filter((y) => y !== t.id) })} />{t.nombre}</label>)}</div>}
              </div>
            </Carta>
          );
        })}
      </div>
      <div className="fzs-pagina">
        <Carta titulo="Subir una versión" Icono={Upload}>
          <form className="fzs-form" onSubmit={subir}>
            <label className="fzs-ancho">Paquete (.zip de la carpeta «salida»)<input type="file" accept=".zip" onChange={(x) => elegir(x.target.files?.[0])} /></label>
            <label className="fzs-ancho">Versión<input value={version} onChange={(x) => setVersion(x.target.value)} placeholder="2.1.0" /></label>
            <label className="fzs-ancho">Novedades que verá la tienda (una por línea)<textarea rows={4} value={notas} onChange={(x) => setNotas(x.target.value)} placeholder={"Tickets más rápidos al imprimir\nNuevo informe de ventas por mes"} /></label>
            {datos && !datos.fallo && !datos.firma_lista && <div className="fzs-ancho"><Aviso tono="mal">Falta la variable POS_CLAVE_PRIVADA en Railway: sin ella no se pueden firmar.</Aviso></div>}
            {aviso && <div className="fzs-ancho"><Aviso tono={aviso.startsWith("✓") ? "bien" : "mal"}>{aviso.replace(/^✓ /, "")}</Aviso></div>}
            <Boton tipo="pri" type="submit" className="fzs-ancho" disabled={subiendo}>{subiendo ? "Subiendo y firmando…" : "Subir y firmar"}</Boton>
          </form>
          <p className="fzs-nota">Central la firma, cada ordenador la descarga solo y comprueba la firma. Si algo falla al instalarla, vuelve a la versión anterior.</p>
        </Carta>
        {e?.total > 0 && (
          <Carta titulo="Disco de Central" Icono={HardDrive}>
            <div className="fzs-cuerpo">
              <div className="fzs-linea"><span>Libre</span><b className={uso > 0.9 ? "fzs-t-mal" : uso > 0.75 ? "fzs-t-ojo" : undefined}>{mb(e.libre)} de {mb(e.total)}</b></div>
              <div className="fzs-linea"><span>Actualizaciones</span><b>{mb(e.versiones)}</b></div>
              <div className="fzs-linea"><span>Copias de las tiendas</span><b>{mb(e.copias)}</b></div>
              <div className="fzs-medidor" style={{ margin: "8px 0 12px" }}><i style={{ width: `${Math.min(100, uso * 100)}%` }} /></div>
              {uso > 0.9 && <Aviso tono="mal">Casi lleno: si se llena, Central deja de guardar.</Aviso>}
              <Boton onClick={liberar}>Liberar espacio</Boton>
            </div>
          </Carta>
        )}
      </div>
    </div>
  );
}
