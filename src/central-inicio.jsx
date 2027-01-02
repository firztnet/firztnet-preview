// Pantalla de inicio de Firztnet Central (diseño «premium», enero de 2027; compactada el 2/01/2027).
// Pensada para decidir de un vistazo: una línea de cifras, qué hacer ahora (solo lo que pide algo, lo urgente
// primero), lo que viene y los ingresos; debajo, sistemas, clientes y taller. Ninguna cifra sale dos veces.
// Solo lee datos que ya existen en Central (menos el aviso de listas en cuarentena). Estilos en central-premium.css; colores y reglas, en central-diseno.css.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Activity, Banknote, CalendarClock, ChevronRight, DatabaseBackup, FileText, HandCoins, LifeBuoy, ListChecks, Pause, PhoneCall, ServerOff, TrendingUp, Users, Wrench } from "lucide-react";
import ListasEnCuarentena from "./central-cuarentena.jsx";
import { ClientesSinClasificar } from "./central-clases.jsx";
import { MarcaSistema } from "./central-iconos.jsx";

const NOMBRE_SISTEMA = {
  hosteleria: "Hostelería", peluquerias: "Peluquerías", talleres: "Talleres", parking: "Parking", viajes: "Viajes", pos: "Punto de venta", reparaciones: "Reparaciones", central: "Central",
  reformas: "Reformas", logistica: "Logística", campus: "Campus", reciclaje: "Reciclaje", finanzas: "Finanzas", webs: "Webs",
};
const ETAPAS = [
  ["recibido", "Recibido", ["recibido", "contratado"]],
  ["diagnostico", "Diagnóstico", ["diagnostico"]],
  ["reparacion", "En reparación", ["reparacion", "en_proceso"]],
  ["listo", "Listo", ["listo"]],
];

const euros = (cents) => `${Math.round((cents || 0) / 100).toLocaleString("es-ES", { useGrouping: "always" })} €`;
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
          <defs><linearGradient id="fzqArea" x1="0" y1="0" x2="0" y2="1"><stop stopColor="var(--q-azul)" stopOpacity=".12" /><stop offset="1" stopColor="var(--q-azul)" stopOpacity="0" /></linearGradient></defs>
          {marcas.map((m) => (
            <g key={m}><line x1={izq} x2={w} y1={y(m)} y2={y(m)} stroke={m ? "var(--q-raya2)" : "var(--q-raya3)"} /><text x="0" y={y(m) + 4}>{euroEje(m)}</text></g>
          ))}
          <path d={`${linea}L${x(ultimo)} ${abajo}L${izq} ${abajo}Z`} fill="url(#fzqArea)" />
          <path d={linea} fill="none" stroke="var(--q-azul)" strokeWidth="2" strokeLinejoin="round" />
          <text x={izq} y={h - 4}>{fechaCorta(historia[0].fecha)}</text>
          <text x={w} y={h - 4} textAnchor="end">{fechaCorta(historia[ultimo].fecha)}</text>
          {punto !== null && <line x1={x(i)} x2={x(i)} y1={arriba} y2={abajo} stroke="#98a1b3" strokeDasharray="3 3" />}
          <circle cx={x(i)} cy={y(valores[i])} r="4.5" fill="var(--q-azul)" stroke="#fff" strokeWidth="2" />
        </svg>
      )}
      {punto !== null && (
        <div className="fzq-globo" style={{ left: Math.max(70, Math.min(w - 70, x(i))), top: Math.max(34, y(valores[i]) - 12) }}>{fechaCorta(historia[i].fecha)} <b>{euros(historia[i].ingresos_mes_cents)} al mes</b></div>
      )}
    </div>
  );
}

// Una cifra de la línea de arriba: se lee de un vistazo y, al pulsarla, abre su sección
function Cifra({ titulo, Icono, valor, unidad, children, onClick }) {
  return (
    <button type="button" className="fzq-dato" onClick={onClick}>
      <span className="fzq-dato-t">{titulo}<i className="fzd-ico"><Icono size={16} strokeWidth={1.75} /></i></span>
      <span className="fzq-dato-v">{valor}{unidad && <small>{unidad}</small>}</span>
      <span className="fzq-dato-p">{children}</span>
    </button>
  );
}

// El enlace de cada tarjeta a su sección; la flecha avanza un poco al pasar
const Ir = ({ onClick, children }) => <button type="button" className="fzq-ir" onClick={onClick}>{children}<ChevronRight size={14} strokeWidth={2} aria-hidden="true" /></button>;

function Tarjeta({ titulo, Icono, enlace, onEnlace, className = "", children }) {
  return (
    <section className={`fzq-carta ${className}`}>
      <div className="fzq-cab"><h2><Icono size={16} strokeWidth={1.75} aria-hidden="true" />{titulo}</h2>{enlace && <Ir onClick={onEnlace}>{enlace}</Ir>}</div>
      {children}
    </section>
  );
}

// Algo que hacer: su icono en tono «mal» (rojo, urgente) u «ojo» (ámbar), por qué, cuánto dinero hay en juego y adónde te lleva
function Tarea({ tono, Icono, titulo, detalle, dato, accion, onClick }) {
  return (
    <button type="button" className="fzq-tarea" onClick={onClick}>
      <i className={`fzd-ico fzd-${tono}`}><Icono size={16} strokeWidth={1.75} /></i>
      <span className="fzq-tarea-tx"><b>{titulo}</b><small>{detalle}</small></span>
      {dato && <span className="fzq-tarea-dato">{dato}</span>}
      <span className="fzq-tarea-ir">{accion}</span>
    </button>
  );
}

const A_LA_VISTA = 6; // tareas que se ven sin pulsar «Ver más»

export default function CentralInicio({ apiGet, apiPost, nombre, reparaciones = [], onIrVista }) {
  const [cuadro, setCuadro] = useState(null);
  const [cobros, setCobros] = useState(null);
  const [salud, setSalud] = useState(null);
  const [ayuda, setAyuda] = useState(null);
  const [clientes, setClientes] = useState(null);
  const [riesgo, setRiesgo] = useState(null);
  const [todas, setTodas] = useState(false);
  const [error, setError] = useState(false);

  const cargar = useCallback(() => {
    apiGet("/central/cuadro").then((d) => { setCuadro(d); setError(false); }).catch(() => setError(true));
    apiGet("/central/cobros").then(setCobros).catch(() => setCobros(false)); // false: no se pudo mirar, que no es lo mismo que «no hay»
    apiGet("/central/salud").then(setSalud).catch(() => setSalud(false));
    apiGet("/central/ayuda").then(setAyuda).catch(() => setAyuda(false));
    apiGet("/central/clientes").then(setClientes).catch(() => setClientes(false));
    apiGet("/central/riesgo").then(setRiesgo).catch(() => setRiesgo(false));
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

  const suspendidos = (clientes || []).filter((c) => c.estado === "suspendido" && c.clase !== "prueba");
  const conDeuda = suspendidos.filter((c) => c.cuotas_debidas > 0); // los demás solo cuentan en «Clientes»

  // Clientes reales: al día / por renovar / pagando estos días / vencidos / suspendidos / en su mes de prueba
  const alDia = Math.max(0, (cuadro?.pagando || 0) - vencidos.length - retrasados.length - enPlazo.length - proximos.length);
  const tramos = [
    { nombre: "Al día", valor: alDia, color: "var(--q-azul)" },
    { nombre: "Renuevan en 14 días", valor: proximos.length, color: "var(--q-azul3)" },
    { nombre: "En plazo o con retraso", valor: enPlazo.length + retrasados.length, color: "var(--q-ojo)" },
    { nombre: "Vencidos", valor: vencidos.length, color: "var(--q-mal)" },
    { nombre: "Suspendidos", valor: suspendidos.length, color: "#5b6780" },
    { nombre: "Mes de prueba", valor: cuadro?.en_prueba || 0, color: "#b9c4d4" },
  ].filter((x) => x.valor > 0);
  const totalBarra = Math.max(cuadro?.clientes || 0, tramos.reduce((s, x) => s + x.valor, 0)) || 1;

  const sistemas = ((salud && salud.sistemas) || []).filter((s) => s.activo);
  const caidos = sistemas.filter((s) => s.estado === "caido");
  const lentos = sistemas.filter((s) => s.estado === "lento");
  const enMarcha = sistemas.filter((s) => s.estado === "ok" || s.estado === "lento").length;
  const visibles = [...caidos, ...lentos, ...sistemas.filter((s) => s.estado !== "caido" && s.estado !== "lento")]; // los que fallan, delante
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

  // Qué hacer ahora: lo que no funciona, lo que se debe (de más a menos urgente), quien se puede ir y quien espera respuesta
  const deSistema = (c) => NOMBRE_SISTEMA[c.sistema] || c.sistema;
  const tareas = [
    ...caidos.map((s) => ({ clave: `k${s.id || s.nombre}`, tono: "mal", Icono: ServerOff, titulo: `${s.nombre} no responde`, detalle: "Sus clientes no pueden usarlo", accion: "Revisar", vista: "estado-sistemas" })),
    ...vencidos.map((c) => ({ clave: `v${c.id}`, tono: "mal", Icono: Banknote, titulo: c.nombre, dato: c.importe_cents ? euros(debido(c)) : "", accion: "Cobrar", vista: "cobros",
      detalle: `${c.cuotas_debidas > 1 ? `Debe ${c.cuotas_debidas} cuotas` : c.dias < 0 ? `Venció hace ${-c.dias} ${enDias(-c.dias)}` : "Cuota vencida"} · ${deSistema(c)}` })),
    ...conDeuda.map((c) => ({ clave: `s${c.id}`, tono: "mal", Icono: Pause, titulo: c.nombre, dato: conDeuda.length === 1 && cuadro?.suspendido_cents ? euros(cuadro.suspendido_cents) : "", accion: "Decidir", vista: "cobros",
      detalle: `Suspendido, debe ${c.cuotas_debidas} ${c.cuotas_debidas === 1 ? "cuota" : "cuotas"} · ${deSistema(c)}` })),
    ...retrasados.map((c) => ({ clave: `r${c.id}`, tono: "ojo", Icono: Banknote, titulo: c.nombre, dato: c.importe_cents ? euros(debido(c)) : "", accion: "Cobrar", vista: "cobros",
      detalle: `${c.dias < 0 ? `${-c.dias} ${enDias(-c.dias)} de retraso` : "Con retraso"}, dentro del margen · ${deSistema(c)}` })),
    ...lentos.map((s) => ({ clave: `l${s.id || s.nombre}`, tono: "ojo", Icono: Activity, titulo: `${s.nombre} va lento`, detalle: "Tarda más de lo normal", accion: "Revisar", vista: "estado-sistemas" })),
    ...(riesgo || []).map((c) => ({ clave: `g${c.id}`, tono: "ojo", Icono: PhoneCall, titulo: c.nombre, detalle: `Puede irse: ${(c.motivos || [])[0] || "por revisar"}`, accion: "Llamar", vista: "riesgo" })),
    ...(cuadro?.copias_mal ? [{ clave: "copias", tono: "ojo", Icono: DatabaseBackup, titulo: cuadro.copias_mal === 1 ? "Una copia de seguridad por revisar" : `${cuadro.copias_mal} copias de seguridad por revisar`, detalle: "No se ha hecho o es antigua", accion: "Revisar", vista: "estado-sistemas" }] : []),
    ...abiertas.map((p) => ({ clave: `a${p.id}`, tono: "ojo", Icono: LifeBuoy, titulo: p.negocio || p.nombre_negocio || p.cliente || "Petición de ayuda", detalle: `Pide ayuda: ${String(p.mensaje || p.texto || p.asunto || "").slice(0, 90)}`, accion: "Responder", vista: "ayuda" })),
  ];
  const sinMirar = [cobros === false && "los cobros", salud === false && "los sistemas", riesgo === false && "los clientes en riesgo", clientes === false && "los suspendidos", ayuda === false && "la ayuda"].filter(Boolean);
  const mirando = !cuadro || [cobros, salud, riesgo, clientes, ayuda].includes(null);
  const enOrden = [cobros && !vencidos.length && "sin cobros vencidos", cuadro && !cuadro.copias_mal && "copias al día", ayuda && !abiertas.length && "nadie espera respuesta"].filter(Boolean).join(", ");
  const porCobrar = cuadro && [[cuadro.vencido_cents, "vencidos", "mal"], [cuadro.suspendido_cents, "de suspendidos", "mal"], [cuadro.retraso_cents, "con retraso", "ojo"], [cuadro.plazo_cents, "en plazo", ""]].filter(([n]) => n);

  const masAgenda = Math.max(0, agenda.length - A_LA_VISTA);

  if (error && !cuadro) return <div className="fzq-carta" style={{ padding: 30 }}>No se pudo cargar Central. Vuelve a intentarlo en un momento.</div>;

  return (
    <div className="fzq-inicio">
      <div className="fzq-titulo">
        <h1>Resumen</h1>
        <p>{saludo}{nombreBonito ? `, ${nombreBonito}` : ""}. {hoy.charAt(0).toUpperCase() + hoy.slice(1)}</p>
        <div className="fzq-pestanas" role="tablist" aria-label="Inicio">
          <button type="button" role="tab" aria-selected="true">Resumen</button>
          <button type="button" role="tab" aria-selected="false" onClick={() => onIrVista("cuadro")}>Cuadro de mando</button>
        </div>
      </div>

      <ListasEnCuarentena apiGet={apiGet} apiPost={apiPost} />
      <ClientesSinClasificar apiGet={apiGet} apiPost={apiPost} onCambio={cargar} />

      <section className="fzq-tira" aria-label="Cifras principales">
        <Cifra titulo="Contratado al mes" Icono={FileText} valor={cuadro ? euros(cuadro.ingresos_mes_cents) : "…"} onClick={() => onIrVista("cuadro")}>
          {cuadro && `${euros(cuadro.ingresos_anual_cents)} al año`}
        </Cifra>
        <Cifra titulo="Cobrado este mes" Icono={HandCoins} valor={cuadro ? euros(cuadro.cobrado_mes_cents) : "…"} onClick={() => onIrVista("cobros")}>
          {cuadro && (cuadro.pendiente_cents ? "Aún queda por cobrar" : "Todo cobrado")}
        </Cifra>
        <Cifra titulo="Por cobrar" Icono={Banknote} valor={cuadro ? euros(cuadro.pendiente_cents) : "…"} onClick={() => onIrVista("cobros")}>
          {porCobrar && (porCobrar.length ? porCobrar.slice(0, 2).map(([n, que, tono]) => <span key={que}><i className="fzq-punto" style={{ background: tono ? `var(--q-${tono})` : "var(--q-azul)" }} />{euros(n)} {que}</span>) : "Nada pendiente")}
        </Cifra>
        <Cifra titulo="Clientes" Icono={Users} valor={cuadro ? cuadro.clientes : "…"} onClick={() => onIrVista("clientes-sistemas")}>
          {cuadro && [`${cuadro.pagando} pagando`, suspendidos.length && `${suspendidos.length} ${suspendidos.length === 1 ? "suspendido" : "suspendidos"}`, cuadro.en_prueba && `${cuadro.en_prueba} en prueba`].filter(Boolean).join(", ")}
        </Cifra>
        <Cifra titulo="Sistemas" Icono={Activity} valor={salud ? enMarcha : "…"} unidad={salud ? `de ${sistemas.length}` : ""} onClick={() => onIrVista("estado-sistemas")}>
          {salud === null ? "Comprobando…" : salud === false ? "No se pudo consultar"
            : caidos.length ? <b className="fzq-tx-mal">{caidos.length === 1 ? `${caidos[0].nombre} no responde` : `${caidos.length} no responden`}</b>
              : lentos.length ? <b className="fzq-tx-ojo">{lentos.length === 1 ? `${lentos[0].nombre} va lento` : `${lentos.length} van lentos`}</b>
                : enMarcha < sistemas.length ? `${sistemas.length - enMarcha} sin comprobar`
                  : sistemas.length ? <span><i className="fzq-punto fzq-p-ok" />Todos en marcha</span> : "Ninguno vigilado"}
        </Cifra>
      </section>

      <div className="fzq-rejilla">
        <section className="fzq-carta fzq-hacer">
          <div className="fzq-cab">
            <h2><ListChecks size={16} strokeWidth={1.75} aria-hidden="true" />Qué hacer ahora{tareas.length > 0 && <span className="fzq-num">{tareas.length}</span>}</h2>
            <button type="button" className="fzq-principal" onClick={() => onIrVista("cobros")}>Registrar un pago</button>
          </div>
          <div className="fzq-lista">
            {(todas ? tareas : tareas.slice(0, A_LA_VISTA)).map(({ clave, vista, ...x }) => <Tarea key={clave} {...x} onClick={() => onIrVista(vista)} />)}
            {tareas.length > A_LA_VISTA && <button type="button" className="fzq-ir fzq-vermas" aria-expanded={todas} onClick={() => setTodas(!todas)}>{todas ? "Ver menos" : `Ver ${tareas.length - A_LA_VISTA} más`}</button>}
            {!tareas.length && !sinMirar.length && <p className="fzq-vacio">{mirando ? "Comprobando…" : "Nada pendiente. Todo está en orden."}</p>}
            {sinMirar.length > 0 && <p className="fzq-vacio fzq-tx-mal">No se pudo consultar: {sinMirar.join(", ")}.</p>}
            {tareas.length > 0 && enOrden && <p className="fzq-orden">Lo demás, bien: {enOrden}.</p>}
          </div>
        </section>

        <Tarjeta titulo="Próximos 14 días" Icono={CalendarClock} enlace="Cobros" onEnlace={() => onIrVista("cobros")}>
          <div className="fzq-lista">
            {(cobros === null || !cuadro) && <p className="fzq-vacio">Cargando…</p>}
            {cobros === false && <p className="fzq-vacio fzq-tx-mal">No se pudieron consultar los cobros.</p>}
            {cobros && cuadro && !agenda.length && <p className="fzq-vacio">Ninguna renovación ni prueba que termine.</p>}
            {agenda.slice(0, A_LA_VISTA).map((a) => (
              <button type="button" key={a.clave} className="fzq-tarea" onClick={() => onIrVista(a.vista)}>
                <span className="fzq-dia">{a.dias <= 0 ? <b>Hoy</b> : <><b>{a.dias}</b> {enDias(a.dias)}</>}</span>
                <span className="fzq-tarea-tx"><b>{a.nombre}</b><small>{a.que} · {NOMBRE_SISTEMA[a.sistema] || a.sistema}</small></span>
                {a.importe > 0 && <span className="fzq-tarea-dato">{euros(a.importe)}</span>}
              </button>
            ))}
            {masAgenda > 0 && <p className="fzq-orden">y {masAgenda} más</p>}
          </div>
        </Tarjeta>

        <Tarjeta titulo="Ingresos al mes" Icono={TrendingUp} enlace="Cuadro de mando" onEnlace={() => onIrVista("cuadro")}>
          <div className="fzq-ingresos">
            <p className="fzq-nota">{!cuadro ? "Cargando…" : cambio === null ? "La comparación saldrá cuando haya 30 días de datos" : cambio === 0 ? "Igual que hace 30 días" : <><b className={tonoCambio}>{textoCambio}</b> frente a hace 30 días</>}</p>
            {cuadro && <GraficaIngresos historia={cuadro.historia || []} />}
          </div>
        </Tarjeta>

        <Tarjeta titulo="Estado de los sistemas" Icono={Activity} enlace="Ver estado" onEnlace={() => onIrVista("estado-sistemas")} className="fzq-dos-huecos">
          {salud === null && <p className="fzq-vacio fzq-margen">Comprobando…</p>}
          {salud === false && <p className="fzq-vacio fzq-margen">No se pudo consultar el estado.</p>}
          {salud && !sistemas.length && <p className="fzq-vacio fzq-margen">Todavía no hay sistemas vigilados.</p>}
          <div className="fzq-sistemas">
            {visibles.map((s) => {
              const estado = s.estado === "caido" ? "Caído" : s.estado === "lento" ? "Lento" : s.ms ? `${s.ms} ms` : s.estado === "ok" ? "En marcha" : "Sin comprobar";
              return (
                <button type="button" key={s.id || s.nombre} onClick={() => onIrVista("estado-sistemas")} title={s.nombre}>
                  <MarcaSistema sistema={sistemaDeVigilado(s.nombre)} />
                  <span className="fzq-sis-n">{s.nombre}</span>
                  <span className={`fzq-sis-ms${s.estado === "caido" ? " fzq-tx-mal" : s.estado === "lento" ? " fzq-tx-ojo" : ""}`}>{estado}</span>
                  <i className={`fzq-punto fzq-p-${s.estado || "desconocido"}`} />
                </button>
              );
            })}
          </div>
        </Tarjeta>

        <section className="fzq-carta">
          <div className="fzq-cab"><h2><Users size={16} strokeWidth={1.75} aria-hidden="true" />Clientes</h2><Ir onClick={() => onIrVista("clientes-sistemas")}>Ver todos</Ir></div>
          <div className="fzq-clientes">
            <div className="fzq-barra" aria-hidden="true">{tramos.map((x) => <i key={x.nombre} style={{ width: `${(100 * x.valor) / totalBarra}%`, background: x.color }} />)}</div>
            {tramos.map((x) => <div key={x.nombre} className="fzq-leyenda"><i style={{ background: x.color }} />{x.nombre}<b>{x.valor}</b></div>)}
            {cuadro?.de_prueba > 0 && <p className="fzq-nota">Aparte, {cuadro.de_prueba} de prueba que no {cuadro.de_prueba === 1 ? "cuenta" : "cuentan"}.</p>}
          </div>
          <div className="fzq-cab fzq-cab2"><h2><Wrench size={16} strokeWidth={1.75} aria-hidden="true" />El taller</h2><Ir onClick={() => onIrVista("reparaciones")}>Abrir</Ir></div>
          <div className="fzq-taller">
            {taller.map((e) => <button type="button" key={e.k} className={e.n ? (e.k === "listo" ? "fzq-listo" : "fzq-con") : ""} onClick={() => onIrVista("reparaciones")}><b>{e.n}</b>{e.l}</button>)}
          </div>
          <div className="fzq-menudas">
            <button type="button" onClick={() => onIrVista("visitas-web")}>Visitas a webs este mes <b>{cuadro ? cuadro.visitas_webs_mes.toLocaleString("es-ES", { useGrouping: "always" }) : "…"}</b></button>
            <button type="button" onClick={() => onIrVista("cuadro")}>Altas este mes <b>{cuadro?.altas_mes ?? "…"}</b></button>
          </div>
        </section>
      </div>
    </div>
  );
}
