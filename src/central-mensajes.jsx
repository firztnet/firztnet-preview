// Firztnet Central · Mensajes (20/12/2026). Todo lo que le dices a tus clientes, en un sitio:
//  · «WhatsApp»: eliges a quién (los que deben, los que acaban la prueba, un sistema…) y una plantilla que se rellena
//    sola con su nombre, su cuota y sus fechas. Se abren uno a uno (WhatsApp no deja enviar en masa gratis) y Central
//    apunta a quién se lo has mandado.
//  · «Aviso en su sistema»: escribes un aviso una vez y sale arriba en el panel de todos los clientes de los sistemas
//    que elijas, hasta la fecha que digas. Se puede retirar desde el historial.
import React, { useEffect, useMemo, useState } from "react";
import {
  MessageCircle, Megaphone, History, Send, Check, Search, Wrench, Sparkles, Bell, Undo2, Users, Clock, CircleAlert,
} from "lucide-react";
import { SISTEMAS as MARCAS } from "./central-iconos.jsx";

const SIS = {
  peluquerias: { n: "Peluquerías", c: "#db2777", ico: MARCAS.peluquerias.Icono },
  hosteleria: { n: "Hostelería", c: "#d97706", ico: MARCAS.hosteleria.Icono },
  talleres: { n: "Talleres", c: "#2563eb", ico: MARCAS.talleres.Icono },
  parking: { n: "Parking", c: "#ca8a04", ico: MARCAS.parking.Icono },
  viajes: { n: "Viajes", c: "#e2563b", ico: MARCAS.viajes.Icono },
  reformas: { n: "Reformas", c: "#0d9488", ico: MARCAS.reformas.Icono },
  logistica: { n: "Logística", c: "#7c3aed", ico: MARCAS.logistica.Icono },
  reciclaje: { n: "Reciclaje", c: "#65a30d", ico: MARCAS.reciclaje.Icono },
  finanzas: { n: "Finanzas", c: "#059669", ico: MARCAS.finanzas.Icono },
  pos: { n: "Punto de venta", c: "#0f766e", ico: MARCAS.pos.Icono },
};
const sis = (k) => SIS[k] || { n: k || "Otro", c: "#64748b", ico: Users };

const fecha = (iso) => { if (!iso) return ""; const d = new Date(String(iso).length <= 10 ? `${iso}T12:00:00` : iso); return isNaN(d) ? "" : d.toLocaleDateString("es-ES", { day: "numeric", month: "long" }); };
const fechaHora = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); };
const cuotaTxt = (c) => (c ? `${(c / 100).toLocaleString("es-ES", { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 })} €` : "");
const telWa = (t) => { const d = String(t || "").replace(/\D/g, ""); return d.length === 9 ? `34${d}` : d.length >= 10 ? d : ""; };
const primerNombre = (l) => String(l.contacto_nombre || "").trim().split(/\s+/)[0] || "";

// Variables que se cambian por los datos de cada cliente
const VARIABLES = [
  ["{nombre}", "Nombre del titular", (l) => primerNombre(l) || l.nombre],
  ["{negocio}", "Nombre del negocio", (l) => l.nombre],
  ["{sistema}", "Su sistema", (l) => sis(l.sistema).n],
  ["{cuota}", "Su cuota al mes", (l) => cuotaTxt(l.ingreso_mes_cents) || "la cuota"],
  ["{vence}", "Fecha de su cuota", (l) => fecha(l.renueva) || "estos días"],
  ["{fin_prueba}", "Fin de su prueba", (l) => fecha(l.prueba_hasta) || "estos días"],
  ["{direccion}", "Dirección de su sistema", (l) => l.direccion_web || ""],
];
const rellenar = (texto, l) => VARIABLES.reduce((t, [v, , f]) => t.split(v).join(f(l)), texto);

const PLANTILLAS = [
  { k: "pago", n: "Recordatorio de pago", ico: Bell, para: "atrasado",
    t: "Hola {nombre}, te escribo de Firztnet 👋\n\nLa cuota de {negocio} ({cuota}) venció el {vence}. Cuando puedas me dices y la dejamos al día.\n\n¡Gracias!" },
  { k: "prueba", n: "Fin de la prueba", ico: Clock, para: "prueba",
    t: "Hola {nombre}, ¿qué tal con Firztnet {sistema}?\n\nTu prueba termina el {fin_prueba}. Si quieres seguir, son {cuota} al mes y lo mantienes todo tal cual: tus datos, tu web y tu equipo.\n\n¿Te lo dejo activado?" },
  { k: "bienvenida", n: "Bienvenida", ico: Sparkles, para: "prueba",
    t: "Hola {nombre}, ¡bienvenido a Firztnet {sistema}! 🎉\n\nTu sistema ya está en {direccion}\n\nCualquier duda que tengas, me escribes por aquí y te ayudo." },
  { k: "novedad", n: "Novedad", ico: Megaphone, para: "todos",
    t: "Hola {nombre}, novedad en Firztnet {sistema} ✨\n\n" },
  { k: "mantenimiento", n: "Mantenimiento", ico: Wrench, para: "todos",
    t: "Hola {nombre}, un aviso de Firztnet:\n\nEl día … de … a … haremos una mejora en {sistema} y puede que no funcione unos minutos. Perdona las molestias." },
  { k: "libre", n: "Mensaje libre", ico: MessageCircle, para: "todos", t: "Hola {nombre}, " },
];

const FILTROS = [
  ["todos", "Todos"],
  ["atrasado", "Deben cuota"],
  ["prueba", "En prueba"],
  ["acaba", "Prueba acaba en 7 días"],
  ["suspendido", "Suspendidos"],
  ["corriente", "Al corriente"],
];
const encaja = (l, f) => {
  if (f === "todos") return true;
  if (f === "atrasado") return ["retraso", "vencido"].includes(l.tramo);
  if (f === "prueba") return l.estado === "prueba" || l.estado === "prueba_vencida";
  if (f === "acaba") return l.estado === "prueba_vencida" || (l.estado === "prueba" && l.dias != null && l.dias <= 7);
  if (f === "suspendido") return l.estado === "suspendido";
  if (f === "corriente") return l.estado === "activo" && !["retraso", "vencido"].includes(l.tramo);
  return true;
};

export default function MensajesCentral({ apiGet, apiPost }) {
  const [pestana, setPestana] = useState("whatsapp");
  const [clientes, setClientes] = useState(null);
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");

  const cargar = () => apiGet("/central/mensajes").then(setDatos).catch((e) => setError(e.message));
  useEffect(() => {
    apiGet("/central/clientes").then((l) => setClientes((l || []).filter((x) => x.estado !== "baja" && x.clase !== "prueba"))).catch((e) => setError(e.message));
    cargar();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const vigentes = (datos?.historial || []).filter((m) => m.vigente).length;
  return (
    <div className="fz-msj">
      <header className="fz-msj-cab">
        <div>
          <h2>Todo lo que les dices, en un sitio</h2>
          <p>Escríbeles por WhatsApp con plantillas que se rellenan solas, o deja un aviso dentro de su sistema.</p>
        </div>
        <nav className="fz-msj-tabs" role="tablist">
          <button role="tab" aria-selected={pestana === "whatsapp"} className={pestana === "whatsapp" ? "on" : ""} onClick={() => setPestana("whatsapp")}><MessageCircle size={16} />WhatsApp</button>
          <button role="tab" aria-selected={pestana === "aviso"} className={pestana === "aviso" ? "on" : ""} onClick={() => setPestana("aviso")}><Megaphone size={16} />Aviso<span className="largo"> en su sistema</span>{vigentes > 0 && <em>{vigentes}</em>}</button>
          <button role="tab" aria-selected={pestana === "historial"} className={pestana === "historial" ? "on" : ""} onClick={() => setPestana("historial")}><History size={16} />Historial</button>
        </nav>
      </header>
      {error && <div className="fz-msj-error"><CircleAlert size={16} />{error}</div>}
      {pestana === "whatsapp" && <PestanaWhatsApp clientes={clientes} apiPost={apiPost} onApuntado={cargar} />}
      {pestana === "aviso" && <PestanaAviso sistemas={datos?.sistemas} apiPost={apiPost} onPublicado={() => { cargar(); }} irHistorial={() => setPestana("historial")} />}
      {pestana === "historial" && <PestanaHistorial datos={datos} apiPost={apiPost} onCambio={cargar} />}
    </div>
  );
}

function PestanaWhatsApp({ clientes, apiPost, onApuntado }) {
  const [plantilla, setPlantilla] = useState(PLANTILLAS[0].k);
  const [texto, setTexto] = useState(PLANTILLAS[0].t);
  const [filtro, setFiltro] = useState(PLANTILLAS[0].para);
  const [sistema, setSistema] = useState("");
  const [buscar, setBuscar] = useState("");
  const [tanda, setTanda] = useState(null);
  const [enviados, setEnviados] = useState({});
  const [ver, setVer] = useState(null);
  const [aviso, setAviso] = useState("");

  const elegir = (p) => {
    setPlantilla(p.k); setTexto(p.t); setFiltro(p.para); setTanda(null); setEnviados({}); setAviso("");
  };
  const lista = useMemo(() => (clientes || [])
    .filter((l) => encaja(l, filtro) && (!sistema || l.sistema === sistema))
    .filter((l) => !buscar || `${l.nombre} ${l.contacto_nombre || ""} ${l.contacto_telefono || ""}`.toLowerCase().includes(buscar.toLowerCase()))
    .sort((a, b) => Number(!telWa(a.contacto_telefono)) - Number(!telWa(b.contacto_telefono)) || a.nombre.localeCompare(b.nombre)), [clientes, filtro, sistema, buscar]);
  const conMovil = lista.filter((l) => telWa(l.contacto_telefono));
  const hechos = conMovil.filter((l) => enviados[l.id]).length;
  const siguiente = conMovil.find((l) => !enviados[l.id]);
  const sistemasCon = useMemo(() => [...new Set((clientes || []).map((l) => l.sistema))].filter((k) => SIS[k]), [clientes]);
  const muestra = ver || lista[0];

  const insertar = (v) => {
    const el = document.getElementById("fz-msj-texto");
    if (!el) { setTexto((t) => t + v); return; }
    const a = el.selectionStart ?? texto.length, b = el.selectionEnd ?? texto.length;
    setTexto(texto.slice(0, a) + v + texto.slice(b));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + v.length, a + v.length); });
  };

  const enviar = async (l) => {
    const tel = telWa(l.contacto_telefono);
    if (!tel || !texto.trim()) return;
    window.open(`https://wa.me/${tel}?text=${encodeURIComponent(rellenar(texto, l))}`, "_blank", "noopener");
    setEnviados((e) => ({ ...e, [l.id]: true }));
    try {
      const p = PLANTILLAS.find((x) => x.k === plantilla);
      const r = await apiPost("/central/mensajes/whatsapp", { id: tanda, local_id: l.id, plantilla, titulo: p?.n, texto });
      setTanda(r.id);
      onApuntado?.();
    } catch (e) {
      setAviso(`Se abrió el WhatsApp, pero no se pudo apuntar en el historial: ${e.message}`);
    }
  };

  return (
    <div className="fz-msj-wa">
      <section className="fz-msj-col">
        <h3>1 · Plantilla</h3>
        <div className="fz-msj-plantillas">
          {PLANTILLAS.map((p) => { const I = p.ico; return (
            <button key={p.k} className={plantilla === p.k ? "on" : ""} onClick={() => elegir(p)}><I size={17} /><span>{p.n}</span></button>
          ); })}
        </div>
        <h3>2 · Tu mensaje</h3>
        <textarea id="fz-msj-texto" rows={8} value={texto} onChange={(e) => { setTexto(e.target.value); }} />
        <div className="fz-msj-vars">
          <small>Toca para añadir (se cambia por los datos de cada uno):</small>
          {VARIABLES.map(([v, n]) => <button key={v} type="button" title={n} onClick={() => insertar(v)}>{v}</button>)}
        </div>
        {muestra && (
          <div className="fz-msj-burbuja">
            <small>Así le llega a <b>{muestra.nombre}</b></small>
            <p>{rellenar(texto, muestra)}</p>
          </div>
        )}
      </section>

      <section className="fz-msj-col">
        <h3>3 · Para quién</h3>
        <div className="fz-msj-filtros">
          {FILTROS.map(([k, n]) => {
            const cuantos = (clientes || []).filter((l) => encaja(l, k) && (!sistema || l.sistema === sistema)).length;
            return <button key={k} className={filtro === k ? "on" : ""} onClick={() => setFiltro(k)}>{n}<em>{cuantos}</em></button>;
          })}
        </div>
        <div className="fz-msj-fila">
          <select value={sistema} onChange={(e) => setSistema(e.target.value)} aria-label="Sistema">
            <option value="">Todos los sistemas</option>
            {sistemasCon.map((k) => <option key={k} value={k}>{sis(k).n}</option>)}
          </select>
          <label className="fz-msj-buscar"><Search size={15} /><input placeholder="Buscar cliente" value={buscar} onChange={(e) => setBuscar(e.target.value)} /></label>
        </div>

        <div className="fz-msj-progreso">
          <div><b>{hechos}</b> de <b>{conMovil.length}</b> enviados{lista.length > conMovil.length && <span> · {lista.length - conMovil.length} sin móvil</span>}</div>
          <i style={{ "--p": conMovil.length ? `${(hechos / conMovil.length) * 100}%` : "0%" }} />
          <button className="fz-msj-siguiente" disabled={!siguiente || !texto.trim()} onClick={() => siguiente && enviar(siguiente)}>
            <Send size={16} />{siguiente ? `Enviar a ${siguiente.nombre}` : conMovil.length ? "¡Todos enviados!" : "Nadie con móvil aquí"}
          </button>
        </div>
        {aviso && <div className="fz-msj-error"><CircleAlert size={16} />{aviso}</div>}

        <ul className="fz-msj-lista">
          {clientes === null && <li className="vacio">Cargando clientes…</li>}
          {clientes && lista.length === 0 && <li className="vacio">No hay clientes en este grupo.</li>}
          {lista.map((l) => {
            const s = sis(l.sistema), I = s.ico, tel = telWa(l.contacto_telefono);
            return (
              <li key={l.id} className={enviados[l.id] ? "hecho" : ""} onMouseEnter={() => setVer(l)} onFocus={() => setVer(l)} style={{ "--sc": s.c }}>
                <span className="ico"><I size={16} /></span>
                <div>
                  <b>{l.nombre}</b>
                  <small>{s.n}{l.contacto_nombre ? ` · ${l.contacto_nombre}` : ""}{l.contacto_telefono ? ` · ${l.contacto_telefono}` : ""}</small>
                </div>
                {tel
                  ? <button onClick={() => enviar(l)} disabled={!texto.trim()} title="Abrir WhatsApp con su mensaje">{enviados[l.id] ? <><Check size={15} />Enviado</> : <><MessageCircle size={15} />Enviar</>}</button>
                  : <span className="sin">Sin móvil</span>}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

const dentroDe = (dias, hora = "23:59") => { const d = new Date(Date.now() + dias * 86400000); return `${d.toISOString().slice(0, 10)}T${hora}`; };
const TIPOS = [
  { k: "aviso", n: "Aviso", d: "Algo que deben saber", ico: Bell },
  { k: "novedad", n: "Novedad", d: "Una función nueva o una mejora", ico: Sparkles },
  { k: "mantenimiento", n: "Mantenimiento", d: "Un corte con día y hora", ico: Wrench },
];

function PestanaAviso({ sistemas, apiPost, onPublicado, irHistorial }) {
  const [tipo, setTipo] = useState("novedad");
  const [titulo, setTitulo] = useState("");
  const [texto, setTexto] = useState("");
  const [desde, setDesde] = useState(dentroDe(1, "02:00"));
  const [finMant, setFinMant] = useState(dentroDe(1, "04:00"));
  const [hasta, setHasta] = useState(dentroDe(7));
  const [elegidos, setElegidos] = useState({});
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [hecho, setHecho] = useState(null);

  const listos = (sistemas || []).filter((s) => s.listo);
  useEffect(() => { if (sistemas) setElegidos(Object.fromEntries(sistemas.filter((s) => s.listo).map((s) => [s.sistema, true]))); }, [sistemas]);
  const marcados = Object.keys(elegidos).filter((k) => elegidos[k]);
  const todos = listos.length > 0 && marcados.length === listos.length;

  const publicar = async (e) => {
    e.preventDefault();
    setError(""); setHecho(null);
    if (!titulo.trim()) { setError("Escribe el título del aviso"); return; }
    if (!marcados.length) { setError("Elige al menos un sistema"); return; }
    setEnviando(true);
    try {
      const r = await apiPost("/central/mensajes/aviso", {
        tipo, titulo, texto, sistemas: marcados,
        desde: tipo === "mantenimiento" ? new Date(desde).toISOString() : null,
        hasta: new Date(tipo === "mantenimiento" ? finMant : hasta).toISOString(),
      });
      setHecho(r);
      setTitulo(""); setTexto("");
      onPublicado?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  };

  const T = TIPOS.find((x) => x.k === tipo);
  const cuando = tipo === "mantenimiento" && desde && finMant ? `Desde el ${fechaHora(desde)} hasta el ${fechaHora(finMant)}.` : "";
  return (
    <form className="fz-msj-aviso" onSubmit={publicar}>
      <section className="fz-msj-col">
        <h3>1 · Qué es</h3>
        <div className="fz-msj-tipos">
          {TIPOS.map((t) => { const I = t.ico; return (
            <button type="button" key={t.k} className={`${t.k} ${tipo === t.k ? "on" : ""}`} onClick={() => setTipo(t.k)}><I size={18} /><b>{t.n}</b><small>{t.d}</small></button>
          ); })}
        </div>
        <h3>2 · El aviso</h3>
        <label>Título<input value={titulo} maxLength={120} onChange={(e) => setTitulo(e.target.value)} placeholder={tipo === "mantenimiento" ? "Ej.: Mejora del sistema esta noche" : "Ej.: Ya podéis enviar la tarjeta digital por WhatsApp"} /></label>
        <label>Mensaje <small>(opcional)</small><textarea rows={4} maxLength={1000} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Cuéntalo en dos o tres frases." /></label>
        {tipo === "mantenimiento" ? (
          <div className="fz-msj-fila">
            <label>Empieza<input type="datetime-local" value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
            <label>Termina<input type="datetime-local" value={finMant} onChange={(e) => setFinMant(e.target.value)} /></label>
          </div>
        ) : (
          <label>Se ve hasta<input type="datetime-local" value={hasta} onChange={(e) => setHasta(e.target.value)} /></label>
        )}
      </section>

      <section className="fz-msj-col">
        <h3>3 · En qué sistemas</h3>
        <div className="fz-msj-sistemas">
          <button type="button" className={`todos ${todos ? "on" : ""}`} disabled={!listos.length}
            onClick={() => setElegidos(todos ? {} : Object.fromEntries(listos.map((s) => [s.sistema, true])))}>
            <Users size={16} />Todos</button>
          {(sistemas || []).map((s) => { const m = sis(s.sistema), I = m.ico; return (
            <button type="button" key={s.sistema} disabled={!s.listo} title={s.listo ? "" : "Falta su clave en Central"} style={{ "--sc": m.c }}
              className={elegidos[s.sistema] ? "on" : ""} onClick={() => setElegidos((x) => ({ ...x, [s.sistema]: !x[s.sistema] }))}>
              <I size={16} />{m.n}{elegidos[s.sistema] && <Check size={14} className="ok" />}
            </button>
          ); })}
          {!sistemas && <small>Cargando…</small>}
        </div>

        <h3>Así lo verán en su panel</h3>
        <div className={`fz-msj-preview ${tipo}`}>
          <span className="ico">{tipo === "mantenimiento" ? "🛠️" : tipo === "novedad" ? "✨" : "📣"}</span>
          <div><b>{titulo || T.n}</b>{texto && <p>{texto}</p>}{cuando && <p className="cuando">{cuando}</p>}</div>
          <span className="x">×</span>
        </div>
        <small className="fz-msj-nota">Les sale arriba al entrar, hasta la fecha que pongas. Cada persona puede cerrarlo. En Reformas, Central lo quita al pasar la fecha.</small>

        {error && <div className="fz-msj-error"><CircleAlert size={16} />{error}</div>}
        {hecho && (
          <div className="fz-msj-hecho">
            <b><Check size={16} />Publicado</b>
            <ul>{hecho.sistemas.map((s) => <li key={s.sistema} className={s.ok ? "ok" : "mal"}>{s.nombre}: {s.ok ? "ya lo ven" : s.error}</li>)}</ul>
            <button type="button" onClick={irHistorial}>Ver en el historial</button>
          </div>
        )}
        <button className="fz-msj-publicar" disabled={enviando || !listos.length}>
          <Megaphone size={17} />{enviando ? "Publicando…" : `Publicar en ${marcados.length} sistema${marcados.length === 1 ? "" : "s"}`}
        </button>
      </section>
    </form>
  );
}

function PestanaHistorial({ datos, apiPost, onCambio }) {
  const [ocupado, setOcupado] = useState(0);
  const [error, setError] = useState("");
  const retirar = async (m) => {
    if (!window.confirm(`¿Retirar «${m.titulo}»? Dejará de salir en sus sistemas.`)) return;
    setOcupado(m.id); setError("");
    try { await apiPost(`/central/mensajes/${m.id}/retirar`, {}); onCambio?.(); } catch (e) { setError(e.message); } finally { setOcupado(0); }
  };
  if (!datos) return <div className="fz-msj-vacio">Cargando…</div>;
  if (!datos.historial.length) return <div className="fz-msj-vacio"><History size={28} /><b>Aún no has enviado nada</b><span>Lo que mandes por WhatsApp o publiques en sus sistemas aparecerá aquí.</span></div>;
  return (
    <div className="fz-msj-historial">
      {error && <div className="fz-msj-error"><CircleAlert size={16} />{error}</div>}
      {datos.historial.map((m) => {
        const wa = m.canal === "whatsapp";
        const estado = wa ? null : m.retirado ? ["Retirado", "gris"] : m.vigente ? ["Se está viendo", "verde"] : ["Terminado", "gris"];
        return (
          <article key={m.id} className={wa ? "wa" : `av ${m.tipo}`}>
            <span className="ico">{wa ? <MessageCircle size={18} /> : m.tipo === "mantenimiento" ? <Wrench size={18} /> : m.tipo === "novedad" ? <Sparkles size={18} /> : <Bell size={18} />}</span>
            <div className="cuerpo">
              <div className="linea1">
                <b>{m.titulo || (wa ? "WhatsApp" : "Aviso")}</b>
                {estado && <span className={`chip ${estado[1]}`}>{estado[0]}</span>}
                <time>{fechaHora(m.fecha)}</time>
              </div>
              {wa
                ? <small>WhatsApp a {m.enviados} cliente{m.enviados === 1 ? "" : "s"}: {m.clientes.slice(0, 6).join(", ")}{m.enviados > 6 ? "…" : ""}</small>
                : <small>
                    {m.sistemas.map((s) => <span key={s.sistema} className={s.ok ? "" : "mal"} title={s.error || ""}>{s.nombre}{s.ok ? "" : " ✕"}</span>)}
                    {m.hasta && <> · hasta el {fechaHora(m.hasta)}</>}
                  </small>}
              <p>{m.texto}</p>
            </div>
            {!wa && m.vigente && <button onClick={() => retirar(m)} disabled={ocupado === m.id}><Undo2 size={15} />{ocupado === m.id ? "Retirando…" : "Retirar"}</button>}
          </article>
        );
      })}
    </div>
  );
}
