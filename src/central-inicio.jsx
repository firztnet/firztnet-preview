// Pantalla de inicio de Firztnet Central (diseño «premium», enero de 2027; antes «Aurora», del 10/12/2026).
// Resumen ejecutivo: indicadores, evolución de ingresos, lo que requiere atención, próximos 14 días, clientes,
// sistemas, taller y ayuda. Solo lee datos que ya existen en Central (menos el aviso de listas en cuarentena,
// donde decides tú). Estilos en central-premium.css.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Activity, Banknote, CalendarClock, CircleAlert, DatabaseBackup, Layers, UserRoundX } from "lucide-react";
import ListasEnCuarentena from "./central-cuarentena.jsx";
import { ClientesSinClasificar } from "./central-clases.jsx";

const NOMBRE_SISTEMA = {
  hosteleria: "Hostelería", peluquerias: "Peluquerías", talleres: "Talleres", parking: "Parking", viajes: "Viajes", pos: "Punto de venta", reparaciones: "Reparaciones", central: "Central",
  reformas: "Reformas", logistica: "Logística", campus: "Campus", reciclaje: "Reciclaje", finanzas: "Finanzas", webs: "Webs",
};
// El color de cada sistema es el de siempre, en su tono oscuro para que la letra blanca se lea bien
const COLOR_SISTEMA = {
  hosteleria: "#ea580c", peluquerias: "#db2777", talleres: "#2563eb", parking: "#a16207", viajes: "#c9492a", pos: "#2563eb", reparaciones: "#b45309", central: "#6366f1",
  reformas: "#7c3aed", logistica: "#0d9488", campus: "#475569", reciclaje: "#15803d", finanzas: "#0e7490",
};
const LETRA_SISTEMA = { hosteleria: "H", peluquerias: "P", talleres: "T", parking: "Pk", viajes: "V", pos: "PV", reparaciones: "R", central: "F", reformas: "Rf", logistica: "L", campus: "C", reciclaje: "Rc", finanzas: "Fi" };
const ETAPAS = [
  ["recibido", "Recibido", ["recibido", "contratado"]],
  ["diagnostico", "Diagnóstico", ["diagnostico"]],
  ["reparacion", "En reparación", ["reparacion", "en_proceso"]],
  ["listo", "Listo", ["listo"]],
];

const euros = (cents) => `${Math.round((cents || 0) / 100).toLocaleString("es-ES", { useGrouping: "always" })} €`;
const colorDe = (s) => COLOR_SISTEMA[s] || "#4f46e5";
const letraDe = (s, nombre) => LETRA_SISTEMA[s] || (nombre || "?").slice(0, 1).toUpperCase();
const enDias = (n) => (n === 1 ? "día" : "días");

// Adivina de qué sistema es cada vigilado por su nombre (la vigilancia guarda nombres libres)
function sistemaDeVigilado(nombre) {
  const n = (nombre || "").toLowerCase();
  if (n.includes("hostel")) return "hosteleria";
  if (n.includes("pelu")) return "peluquerias";
  if (n.includes("central")) return "central";
  if (n.includes("repar")) return "reparaciones";
  if (n.includes("taller")) return "talleres";
  if (n.includes("parking") || n.includes("lavado")) return "parking";
  if (n.includes("viaje")) return "viajes";
  if (n.includes("reform")) return "reformas";
  if (n.includes("log")) return "logistica";
  if (n.includes("campus") || n.includes("derecho")) return "campus";
  if (n.includes("recic")) return "reciclaje";
  if (n.includes("finanz")) return "finanzas";
  if (n.includes("venta") || n.includes("pos")) return "pos";
  return "";
}

// Marcas redondas del eje: 0, 100, 200…
function escala(max) {
  const bruto = Math.max(max, 1) / 3;
  const base = 10 ** Math.floor(Math.log10(bruto));
  const paso = [1, 2, 2.5, 5, 10].map((m) => m * base).find((p) => p >= bruto);
  const tope = Math.ceil(Math.max(max, 1) / paso);
  return Array.from({ length: tope + 1 }, (_, i) => i * paso);
}
const fechaCorta = (f) => new Date(`${f}T12:00:00`).toLocaleDateString("es-ES", { day: "numeric", month: "short" }).replace(".", "");
const euroEje = (n) => `${n.toLocaleString("es-ES", { maximumFractionDigits: 1, useGrouping: "always" })} €`;

// Gráfica de ingresos al mes, día a día, con la fecha y la cifra al pasar el ratón o el dedo
function GraficaIngresos({ historia }) {
  const caja = useRef(null);
  const [{ w, h }, setMedida] = useState({ w: 0, h: 0 });
  const [punto, setPunto] = useState(null);
  const hay = historia.length > 1;
  useEffect(() => {
    if (!caja.current) return undefined;
    const ob = new ResizeObserver(([e]) => setMedida({ w: e.contentRect.width, h: e.contentRect.height }));
    ob.observe(caja.current);
    return () => ob.disconnect();
  }, [hay]);
  if (!hay) return <p className="fzq-vacio fzq-lienzo-vacio">La gráfica aparecerá cuando haya dos días de datos.</p>;

  const valores = historia.map((d) => d.ingresos_mes_cents / 100);
  const marcas = escala(Math.max(...valores));
  const techo = marcas[marcas.length - 1];
  const tiempos = historia.map((d) => new Date(`${d.fecha}T12:00:00`).getTime());
  const izq = Math.max(...marcas.map((m) => euroEje(m).length)) * 7 + 10, abajo = h - 24, arriba = 10;
  const x = (i) => izq + ((w - izq - 6) * (tiempos[i] - tiempos[0])) / (tiempos[tiempos.length - 1] - tiempos[0] || 1);
  const y = (v) => abajo - (v / techo) * (abajo - arriba);
  const linea = valores.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("");
  const ultimo = valores.length - 1;
  const i = punto ?? ultimo;
  const mover = (e) => {
    const px = e.clientX - caja.current.getBoundingClientRect().left;
    let cerca = 0;
    tiempos.forEach((_, k) => { if (Math.abs(x(k) - px) < Math.abs(x(cerca) - px)) cerca = k; });
    setPunto(cerca);
  };
  return (
    <div className="fzq-lienzo" ref={caja} onPointerMove={mover} onPointerDown={mover} onPointerLeave={() => setPunto(null)}>
      {w > 0 && (
        <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Ingresos al mes, del ${fechaCorta(historia[0].fecha)} al ${fechaCorta(historia[ultimo].fecha)}: de ${euros(historia[0].ingresos_mes_cents)} a ${euros(historia[ultimo].ingresos_mes_cents)}`}>
          <defs><linearGradient id="fzqArea" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#1f5eff" stopOpacity=".13" /><stop offset="1" stopColor="#1f5eff" stopOpacity="0" /></linearGradient></defs>
          {marcas.map((m) => (
            <g key={m}><line x1={izq} x2={w} y1={y(m)} y2={y(m)} stroke={m ? "#eff1f5" : "#d8dce5"} /><text x="0" y={y(m) + 4}>{euroEje(m)}</text></g>
          ))}
          <path d={`${linea}L${x(ultimo)} ${abajo}L${izq} ${abajo}Z`} fill="url(#fzqArea)" />
          <path d={linea} fill="none" stroke="#1f5eff" strokeWidth="2" strokeLinejoin="round" />
          <text x={izq} y={h - 4}>{fechaCorta(historia[0].fecha)}</text>
          <text x={w} y={h - 4} textAnchor="end">{fechaCorta(historia[ultimo].fecha)}</text>
          {punto !== null && <line x1={x(i)} x2={x(i)} y1={arriba} y2={abajo} stroke="#98a1b3" strokeDasharray="3 3" />}
          <circle cx={x(i)} cy={y(valores[i])} r="4.5" fill="#1f5eff" stroke="#fff" strokeWidth="2" />
        </svg>
      )}
      {punto !== null && (
        <div className="fzq-globo" style={{ left: Math.max(70, Math.min(w - 70, x(i))), top: Math.max(34, y(valores[i]) - 12) }}>{fechaCorta(historia[i].fecha)} <b>{euros(historia[i].ingresos_mes_cents)} al mes</b></div>
      )}
    </div>
  );
}

function Indicador({ titulo, Icono, valor, unidad, children, onClick }) {
  return (
    <button type="button" className="fzq-carta fzq-kpi" onClick={onClick}>
      <span className="fzq-kpi-t">{titulo}<Icono size={18} strokeWidth={1.75} /></span>
      <span className="fzq-kpi-v">{valor}{unidad && <small>{unidad}</small>}</span>
      <span className="fzq-kpi-p">{children}</span>
    </button>
  );
}

function Tarjeta({ titulo, enlace, onEnlace, className = "", children }) {
  return (
    <section className={`fzq-carta ${className}`}>
      <div className="fzq-cab"><h2>{titulo}</h2>{enlace && <button type="button" className="fzq-ir" onClick={onEnlace}>{enlace}</button>}</div>
      {children}
    </section>
  );
}

// Una fila de «Requiere atención»: tono «mal» (rojo), «ojo» (ámbar) o «nada» (gris, cuando no hay nada que mirar)
function Aviso({ tono, Icono, titulo, detalle, dato, onClick }) {
  return (
    <button type="button" className="fzq-fila" onClick={onClick}>
      <span className={`fzq-sello fzq-${tono}`}><Icono size={17} strokeWidth={1.75} /></span>
      <span className="fzq-fila-tx"><b>{titulo}</b><small>{detalle}</small></span>
      <span className="fzq-fila-dato">{dato}</span>
    </button>
  );
}

export default function CentralInicio({ apiGet, apiPost, nombre, reparaciones = [], onIrVista }) {
  const [cuadro, setCuadro] = useState(null);
  const [cobros, setCobros] = useState(null);
  const [salud, setSalud] = useState(null);
  const [ayuda, setAyuda] = useState(null);
  const [error, setError] = useState(false);

  const cargar = useCallback(() => {
    apiGet("/central/cuadro").then((d) => { setCuadro(d); setError(false); }).catch(() => setError(true));
    apiGet("/central/cobros").then(setCobros).catch(() => setCobros([]));
    apiGet("/central/salud").then(setSalud).catch(() => setSalud(false));
    apiGet("/central/ayuda").then(setAyuda).catch(() => setAyuda([]));
  }, [apiGet]);
  useEffect(() => { cargar(); const t = setInterval(cargar, 120000); return () => clearInterval(t); }, [cargar]);

  const ahora = new Date();
  const hora = ahora.getHours();
  const saludo = hora < 14 ? "Buenos días" : hora < 21 ? "Buenas tardes" : "Buenas noches";
  const nombreBonito = (nombre || "").charAt(0).toUpperCase() + (nombre || "").slice(1);
  const hoy = ahora.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  // Cobros: vencidos (desde el día 11), con retraso (6 al 10), en plazo (1 al 5) y los que renuevan en 14 días
  const { vencidos, retrasados, enPlazo, proximos } = useMemo(() => ({
    vencidos: (cobros || []).filter((c) => c.tramo === "vencido"),
    retrasados: (cobros || []).filter((c) => c.tramo === "retraso"),
    enPlazo: (cobros || []).filter((c) => c.tramo === "plazo"),
    proximos: (cobros || []).filter((c) => c.tramo === "proximo" && c.dias <= 14),
  }), [cobros]);
  const debido = (c) => (c.importe_cents || 0) * Math.max(1, c.cuotas_debidas || 1);

  // Clientes reales: al día / por renovar / pagando estos días / vencidos / en su mes de prueba
  const alDia = Math.max(0, (cuadro?.pagando || 0) - vencidos.length - retrasados.length - enPlazo.length - proximos.length);
  const tramos = [
    { nombre: "Al día", valor: alDia, color: "var(--q-bien)" },
    { nombre: "Renuevan en 14 días", valor: proximos.length, color: "var(--q-ojo)" },
    { nombre: "En plazo o con retraso", valor: enPlazo.length + retrasados.length, color: "#ea7317" },
    { nombre: "Vencidos", valor: vencidos.length, color: "var(--q-mal)" },
    { nombre: "Mes de prueba", valor: cuadro?.en_prueba || 0, color: "var(--q-azul)" },
  ];
  const totalBarra = Math.max(cuadro?.clientes || 0, tramos.reduce((s, t) => s + t.valor, 0)) || 1;

  const sistemas = ((salud && salud.sistemas) || []).filter((s) => s.activo);
  const caidos = sistemas.filter((s) => s.estado === "caido");
  const lentos = sistemas.filter((s) => s.estado === "lento");
  const enMarcha = sistemas.filter((s) => s.estado === "ok" || s.estado === "lento").length;
  // Hasta 12 a la vista; si hay más, los caídos y los lentos van siempre delante
  const visibles = sistemas.length > 12 ? [...caidos, ...lentos, ...sistemas.filter((s) => s.estado !== "caido" && s.estado !== "lento")].slice(0, 12) : sistemas;
  const taller = ETAPAS.map(([k, l, estados]) => ({ k, l, n: reparaciones.filter((r) => estados.includes(r.estado_actual)).length }));
  const abiertas = (ayuda || []).filter((p) => p.estado !== "resuelta");
  const cambio = cuadro && cuadro.ingresos_hace_30_cents !== null && cuadro.ingresos_hace_30_cents !== undefined ? cuadro.ingresos_mes_cents - cuadro.ingresos_hace_30_cents : null;
  const textoCambio = cambio > 0 ? `+${euros(cambio)}` : cambio < 0 ? `−${euros(-cambio)}` : "";
  const tonoCambio = cambio > 0 ? "fzq-tx-bien" : cambio < 0 ? "fzq-tx-mal" : "";

  // Lo que viene, por fecha: renovaciones y pruebas que terminan
  const agenda = [
    ...enPlazo.map((c) => ({ clave: `e${c.id}`, dias: 0, nombre: c.nombre, que: "En plazo para pagar", sistema: c.sistema, importe: debido(c), vista: "cobros" })),
    ...proximos.map((c) => ({ clave: `c${c.id}`, dias: c.dias, nombre: c.nombre, que: "Renueva", sistema: c.sistema, importe: c.importe_cents, vista: "cobros" })),
    ...(cuadro?.proximos || []).filter((p) => p.tipo === "prueba").map((p) => ({ clave: `p${p.id}`, dias: p.dias, nombre: p.nombre, que: "Termina la prueba", sistema: p.sistema, vista: "clientes-sistemas" })),
  ].sort((a, b) => a.dias - b.dias);
  const masAviso = vencidos.length > 4 ? vencidos.length - 4 : 0;
  const masAgenda = agenda.length > 5 ? agenda.length - 5 : 0;

  if (error && !cuadro) return <div className="fzq-carta" style={{ padding: 30 }}>No se pudo cargar Central. Vuelve a intentarlo en un momento.</div>;

  return (
    <div className="fzq-inicio">
      <div className="fzq-titulo">
        <div>
          <h1>Resumen ejecutivo</h1>
          <p>{saludo}{nombreBonito ? `, ${nombreBonito}` : ""}. {hoy.charAt(0).toUpperCase() + hoy.slice(1)}</p>
        </div>
        <div className="fzq-pestanas" role="tablist" aria-label="Inicio">
          <button type="button" role="tab" aria-selected="true">Resumen</button>
          <button type="button" role="tab" aria-selected="false" onClick={() => onIrVista("cuadro")}>Cuadro de mando</button>
        </div>
      </div>

      <ListasEnCuarentena apiGet={apiGet} apiPost={apiPost} />
      <ClientesSinClasificar apiGet={apiGet} apiPost={apiPost} onCambio={cargar} />

      <section className="fzq-kpis" aria-label="Indicadores principales">
        <Indicador titulo="Contratado al mes" Icono={Banknote} valor={cuadro ? Math.round(cuadro.ingresos_mes_cents / 100).toLocaleString("es-ES", { useGrouping: "always" }) : "…"} unidad="€/mes" onClick={() => onIrVista("cuadro")}>
          {cambio === null ? "Se compara cuando haya 30 días de datos" : cambio === 0 ? "Igual que hace 30 días" : <><b className={tonoCambio}>{textoCambio}</b> frente a hace 30 días</>}
        </Indicador>
        <Indicador titulo="Cobros pendientes" Icono={CalendarClock} valor={cuadro ? Math.round(cuadro.pendiente_cents / 100).toLocaleString("es-ES", { useGrouping: "always" }) : "…"} unidad="€" onClick={() => onIrVista("cobros")}>
          {!cuadro ? "Cargando…" : cuadro.vencido_cents + cuadro.suspendido_cents ? <b className="fzq-tx-mal">{euros(cuadro.vencido_cents + cuadro.suspendido_cents)} vencidos</b>
            : cuadro.retraso_cents ? <b className="fzq-tx-ojo">{euros(cuadro.retraso_cents)} con retraso</b> : cuadro.plazo_cents ? "Todo en plazo" : "Nada pendiente"}
        </Indicador>
        <Indicador titulo="Clientes" Icono={Layers} valor={cuadro ? cuadro.clientes : "…"} onClick={() => onIrVista("clientes-sistemas")}>
          {cuadro ? `${cuadro.pagando} pagando, ${cuadro.en_prueba} en mes de prueba` : "Cargando…"}
        </Indicador>
        <Indicador titulo="Sistemas conectados" Icono={Activity} valor={salud ? enMarcha : "…"} unidad={salud ? `de ${sistemas.length}` : ""} onClick={() => onIrVista("estado-sistemas")}>
          {salud === null ? "Comprobando…" : salud === false ? "No se pudo consultar el estado"
            : caidos.length ? <b className="fzq-tx-mal">{caidos.length === 1 ? `${caidos[0].nombre} no responde` : `${caidos.length} no responden`}</b>
              : lentos.length ? <b className="fzq-tx-ojo">{lentos.length === 1 ? `${lentos[0].nombre} va lento` : `${lentos.length} van lentos`}</b>
                : enMarcha < sistemas.length ? `${sistemas.length - enMarcha} sin comprobar`
                  : sistemas.length ? <b className="fzq-tx-bien">Todos en marcha</b> : "Ninguno vigilado todavía"}
        </Indicador>
      </section>

      <div className="fzq-dos">
        <div className="fzq-col">
          <Tarjeta titulo="Evolución de ingresos" enlace="Cuadro de mando" onEnlace={() => onIrVista("cuadro")}>
            <div className="fzq-ingresos">
              <div className="fzq-resumen">
                <span>Contratado al mes<b>{cuadro ? euros(cuadro.ingresos_mes_cents) : "…"}</b></span>
                <span>Al año<b>{cuadro ? euros(cuadro.ingresos_anual_cents) : "…"}</b></span>
                <span>Cobrado este mes<b>{cuadro ? euros(cuadro.cobrado_mes_cents) : "…"}</b></span>
                {cambio !== null && <span>Últimos 30 días<b className={tonoCambio}>{textoCambio || "Sin cambios"}</b></span>}
              </div>
              {cuadro ? <GraficaIngresos historia={cuadro.historia || []} /> : <p className="fzq-vacio fzq-lienzo-vacio">Cargando…</p>}
            </div>
          </Tarjeta>

          <Tarjeta titulo="Sistemas conectados" enlace="Ver estado" onEnlace={() => onIrVista("estado-sistemas")} className="fzq-crece">
            {salud === null && <p className="fzq-vacio">Comprobando…</p>}
            {salud === false && <p className="fzq-vacio">No se pudo consultar el estado.</p>}
            {salud && !sistemas.length && <p className="fzq-vacio">Todavía no hay sistemas vigilados.</p>}
            <div className="fzq-sistemas">
              {visibles.map((s) => {
                const sis = sistemaDeVigilado(s.nombre);
                const estado = s.estado === "caido" ? "Caído" : s.estado === "lento" ? "Lento" : s.ms ? `${s.ms} ms` : s.estado === "ok" ? "En marcha" : "Sin comprobar";
                return (
                  <button type="button" key={s.id || s.nombre} onClick={() => onIrVista("estado-sistemas")} title={s.nombre}>
                    <span className="fzq-marca-sis" style={{ background: colorDe(sis) }}>{letraDe(sis, s.nombre)}</span>
                    <span className="fzq-sis-n">{s.nombre}</span>
                    <span className={`fzq-sis-ms${s.estado === "caido" ? " fzq-tx-mal" : s.estado === "lento" ? " fzq-tx-ojo" : ""}`}>{estado}</span>
                    <i className={`fzq-punto fzq-p-${s.estado || "desconocido"}`} />
                  </button>
                );
              })}
            </div>
            {sistemas.length > 12 && <p className="fzq-mas fzq-mas-sis">y {sistemas.length - 12} más</p>}
          </Tarjeta>
        </div>

        <div className="fzq-col">
          <Tarjeta titulo="Requiere atención" className="fzq-atencion">
            <div className="fzq-lista">
              {caidos.map((s) => <Aviso key={s.id || s.nombre} tono="mal" Icono={CircleAlert} titulo={`${s.nombre} no responde`} detalle="Incidencia en un sistema" dato="Caído" onClick={() => onIrVista("estado-sistemas")} />)}
              {lentos.map((s) => <Aviso key={s.id || s.nombre} tono="ojo" Icono={CircleAlert} titulo={`${s.nombre} va lento`} detalle="Tarda más de lo normal" dato="Lento" onClick={() => onIrVista("estado-sistemas")} />)}
              {vencidos.slice(0, 4).map((c) => (
                <Aviso key={`v${c.id}`} tono="mal" Icono={Banknote} titulo={c.nombre} dato={c.importe_cents ? euros(debido(c)) : "—"} onClick={() => onIrVista("cobros")}
                  detalle={`${c.cuotas_debidas > 1 ? `Debe ${c.cuotas_debidas} cuotas` : c.dias < 0 ? `Venció hace ${-c.dias} ${enDias(-c.dias)}` : "Cuota vencida"} · ${NOMBRE_SISTEMA[c.sistema] || c.sistema}`} />
              ))}
              {masAviso > 0 && <p className="fzq-mas">y {masAviso} {masAviso === 1 ? "cobro vencido" : "cobros vencidos"} más</p>}
              {cobros && !vencidos.length && <Aviso tono="nada" Icono={Banknote} titulo="Cobros vencidos" detalle="Ninguno" dato="0" onClick={() => onIrVista("cobros")} />}
              {retrasados.length > 0 && <Aviso tono="ojo" Icono={Banknote} titulo="Cuotas con retraso" detalle="En su margen de 5 días más" dato={retrasados.length} onClick={() => onIrVista("cobros")} />}
              <Aviso tono={cuadro?.en_riesgo ? "ojo" : "nada"} Icono={UserRoundX} titulo="Clientes en riesgo" detalle={cuadro?.en_riesgo ? "Podrías perderlos" : "Ninguno por ahora"} dato={cuadro?.en_riesgo ?? "…"} onClick={() => onIrVista("riesgo")} />
              <Aviso tono={cuadro?.copias_mal ? "ojo" : "nada"} Icono={DatabaseBackup} titulo="Copias de seguridad" detalle={cuadro?.copias_mal ? "Por revisar" : "Ninguna por revisar"} dato={cuadro?.copias_mal ?? "…"} onClick={() => onIrVista("estado-sistemas")} />
            </div>
            <div className="fzq-accion"><button type="button" className="fzq-principal" onClick={() => onIrVista("cobros")}>Registrar un pago</button></div>
          </Tarjeta>

          <Tarjeta titulo="Próximos 14 días" enlace="Cobros" onEnlace={() => onIrVista("cobros")}>
            <div className="fzq-lista">
              {(cobros === null || !cuadro) && <p className="fzq-vacio">Cargando…</p>}
              {cobros && cuadro && !agenda.length && <p className="fzq-vacio">Ninguna renovación ni prueba que termine.</p>}
              {agenda.slice(0, 5).map((a) => (
                <button type="button" key={a.clave} className="fzq-fila" onClick={() => onIrVista(a.vista)}>
                  <span className="fzq-dia">{a.dias <= 0 ? <b className="fzq-hoy">Hoy</b> : <><b>{a.dias}</b><small>{enDias(a.dias)}</small></>}</span>
                  <span className="fzq-fila-tx"><b>{a.nombre}</b><small>{a.que} · {NOMBRE_SISTEMA[a.sistema] || a.sistema}</small></span>
                  {a.importe > 0 && <span className="fzq-fila-dato">{euros(a.importe)}</span>}
                </button>
              ))}
              {masAgenda > 0 && <p className="fzq-mas">y {masAgenda} más</p>}
            </div>
          </Tarjeta>

          <Tarjeta titulo="Clientes" enlace="Ver todos" onEnlace={() => onIrVista("clientes-sistemas")} className="fzq-crece">
            <div className="fzq-clientes">
              <div className="fzq-barra" aria-hidden="true">{tramos.filter((t) => t.valor > 0).map((t) => <i key={t.nombre} style={{ width: `${(100 * t.valor) / totalBarra}%`, background: t.color }} />)}</div>
              {tramos.map((t) => <div key={t.nombre} className="fzq-leyenda"><i style={{ background: t.color }} />{t.nombre}<b>{t.valor}</b></div>)}
              {cuadro?.de_prueba > 0 && <p className="fzq-nota">Aparte, {cuadro.de_prueba} de prueba que no {cuadro.de_prueba === 1 ? "cuenta" : "cuentan"}.</p>}
            </div>
          </Tarjeta>
        </div>
      </div>

      <section className="fzq-carta fzq-pie">
        <div>
          <div className="fzq-cab"><h2>El taller</h2><button type="button" className="fzq-ir" onClick={() => onIrVista("reparaciones")}>Abrir</button></div>
          <div className="fzq-taller">
            {taller.map((e) => <button type="button" key={e.k} className={e.n ? (e.k === "listo" ? "fzq-listo" : "fzq-con") : ""} onClick={() => onIrVista("reparaciones")}><b>{e.n}</b>{e.l}</button>)}
          </div>
        </div>
        <button type="button" className="fzq-cifra" onClick={() => onIrVista("visitas-web")}>Visitas a webs este mes<b>{cuadro ? cuadro.visitas_webs_mes.toLocaleString("es-ES", { useGrouping: "always" }) : "…"}</b></button>
        <button type="button" className="fzq-cifra" onClick={() => onIrVista("cuadro")}>Altas este mes<b>{cuadro?.altas_mes ?? "…"}</b></button>
        <div>
          <div className="fzq-cab"><h2>Ayuda{abiertas.length > 0 && <span className="fzq-num">{abiertas.length}</span>}</h2><button type="button" className="fzq-ir" onClick={() => onIrVista("ayuda")}>Abrir</button></div>
          {ayuda === null ? <p className="fzq-nota">Cargando…</p>
            : abiertas.length ? (
              <button type="button" className="fzq-mensaje" onClick={() => onIrVista("ayuda")}>
                «{String(abiertas[0].mensaje || abiertas[0].texto || abiertas[0].asunto || "Petición de ayuda").slice(0, 90)}»
                <small>{abiertas[0].negocio || abiertas[0].nombre_negocio || abiertas[0].cliente || ""}</small>
              </button>
            ) : <p className="fzq-nota">Nadie te ha pedido ayuda.</p>}
        </div>
      </section>
    </div>
  );
}
