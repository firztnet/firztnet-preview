// Pantalla de inicio de Firztnet Central (diseño «Aurora», elegido el 10/12/2026):
// piezas de cristal sobre luces de colores con lo que te dejan tus sistemas al mes, lo que hay
// por cobrar, el estado de los sistemas, el taller (Reparaciones), la ayuda y lo que viene.
// Solo lee datos que ya existen en Central (menos el aviso de listas en cuarentena, donde decides tú).
import React, { useCallback, useEffect, useMemo, useState } from "react";
import "./central.css";
import ListasEnCuarentena from "./central-cuarentena.jsx";

const NOMBRE_SISTEMA = {
  hosteleria: "Hostelería", peluquerias: "Peluquerías", talleres: "Talleres", parking: "Parking", viajes: "Viajes", pos: "Punto de venta", reparaciones: "Reparaciones", central: "Central",
  reformas: "Reformas", logistica: "Logística", campus: "Campus", reciclaje: "Reciclaje", finanzas: "Finanzas", webs: "Webs",
};
const COLOR_SISTEMA = {
  hosteleria: ["#f97316", "#ea580c"], peluquerias: ["#ec4899", "#db2777"], talleres: ["#2563eb", "#f97316"], parking: ["#facc15", "#ca8a04"], viajes: ["#ff8063", "#e2563b"], pos: ["#3b82f6", "#2563eb"], reparaciones: ["#f59e0b", "#d97706"], central: ["#6366f1", "#7c3aed"],
  reformas: ["#8b5cf6", "#7c3aed"], logistica: ["#14b8a6", "#0d9488"], campus: ["#64748b", "#475569"], reciclaje: ["#22c55e", "#16a34a"], finanzas: ["#34d399", "#0e7490"],
};
const LETRA_SISTEMA = { hosteleria: "H", peluquerias: "P", talleres: "T", parking: "Pk", viajes: "V", pos: "PV", reparaciones: "R", central: "F", reformas: "Rf", logistica: "L", campus: "C", reciclaje: "Rc", finanzas: "Fi" };
const ETAPAS = [
  ["recibido", "Recibido", "#8b5cf6", ["recibido", "contratado"]],
  ["diagnostico", "Diagnóstico", "#f59e0b", ["diagnostico"]],
  ["reparacion", "En reparación", "#3b82f6", ["reparacion", "en_proceso"]],
  ["listo", "Listo", "#10b981", ["listo"]],
];

const euros = (cents) => `${Math.round((cents || 0) / 100).toLocaleString("es-ES")} €`;
const colorDe = (s) => COLOR_SISTEMA[s] || ["#6366f1", "#4f46e5"];
const letraDe = (s, nombre) => LETRA_SISTEMA[s] || (nombre || "?").slice(0, 1).toUpperCase();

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

function Marca({ sistema, nombre }) {
  const [a] = colorDe(sistema);
  return <span className="fz-c-marca" style={{ background: a }}>{letraDe(sistema, nombre)}</span>;
}

function Curva({ valores, color = "#f0abfc", alto = 70 }) {
  if (!valores || valores.length < 2) return <div style={{ height: alto }} />;
  const w = 500, h = alto, pad = 6;
  const max = Math.max(...valores) * 1.06 || 1, min = Math.min(...valores) * 0.9;
  const pts = valores.map((v, i) => [(i * w) / (valores.length - 1), pad + (h - pad * 2) * (1 - (v - min) / (max - min || 1))]);
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]},${p2[1]}`;
  }
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ width: "100%", height: alto, overflow: "visible", display: "block" }} aria-hidden="true">
      <defs><linearGradient id="fzCurva" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".38" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      <path d={`${d} L${w},${h} L0,${h}Z`} fill="url(#fzCurva)" />
      <path d={d} fill="none" stroke={color} strokeWidth="2.2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Anillo({ tramos, centro, lado = 164, grosor = 15 }) {
  const r = (lado - grosor) / 2, C = 2 * Math.PI * r;
  const total = tramos.reduce((s, t) => s + t.valor, 0) || 1;
  const visibles = tramos.filter((t) => t.valor > 0);
  const largos = visibles.map((t) => (C * t.valor) / total);
  const inicios = largos.map((_, i) => largos.slice(0, i).reduce((a, b) => a + b, 0));
  return (
    <div className="fz-c-anillo" style={{ width: lado, height: lado }}>
      <svg width={lado} height={lado} aria-hidden="true">
        <circle cx={lado / 2} cy={lado / 2} r={r} fill="none" stroke="rgba(15,23,42,.07)" strokeWidth={grosor} />
        {visibles.map((t, i) => (
          <circle key={t.nombre} cx={lado / 2} cy={lado / 2} r={r} fill="none" stroke={t.color} strokeWidth={grosor} strokeLinecap="round"
            strokeDasharray={`${Math.max(largos[i] - 4, 0.01)} ${C}`} strokeDashoffset={-inicios[i]} transform={`rotate(-90 ${lado / 2} ${lado / 2})`} />
        ))}
      </svg>
      <div className="fz-c-anillo-centro">{centro}</div>
    </div>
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

  const hora = new Date().getHours();
  const saludo = hora < 14 ? "Buenos días" : hora < 21 ? "Buenas tardes" : "Buenas noches";
  const nombreBonito = (nombre || "").charAt(0).toUpperCase() + (nombre || "").slice(1);

  // Cobros: vencidos y los que renuevan en 14 días
  const porCobrar = useMemo(() => (cobros || []).filter((c) => c.vencida || c.dias <= 14), [cobros]);
  const vencidos = (cobros || []).filter((c) => c.vencida);
  const proximos = (cobros || []).filter((c) => !c.vencida && c.dias <= 14);
  const sumaVencida = vencidos.reduce((s, c) => s + (c.importe_cents || 0), 0);
  const sumaProxima = proximos.reduce((s, c) => s + (c.importe_cents || 0), 0);

  // Clientes: al día / por renovar / vencidos / en prueba
  const alDia = Math.max(0, (cuadro?.pagando || 0) - vencidos.length - proximos.length);
  const tramos = [
    { nombre: "Al día", valor: alDia, color: "#10b981" },
    { nombre: "Renuevan en 14 días", valor: proximos.length, color: "#f59e0b" },
    { nombre: "Vencidos", valor: vencidos.length, color: "#ef4444" },
    { nombre: "En prueba", valor: cuadro?.en_prueba || 0, color: "#6366f1" },
  ];

  const sistemas = ((salud && salud.sistemas) || []).filter((s) => s.activo);
  const taller = ETAPAS.map(([k, l, c, estados]) => ({ k, l, c, n: reparaciones.filter((r) => estados.includes(r.estado_actual)).length }));
  const abiertas = (ayuda || []).filter((p) => p.estado !== "resuelta");
  const historia = (cuadro?.historia || []).map((h) => h.ingresos_mes_cents);
  const cambio = cuadro && cuadro.ingresos_hace_30_cents !== null && cuadro.ingresos_hace_30_cents !== undefined ? cuadro.ingresos_mes_cents - cuadro.ingresos_hace_30_cents : null;
  const pruebas = (cuadro?.proximos || []).filter((p) => p.tipo === "prueba");

  if (error && !cuadro) return <div className="fz-c-vidrio fz-c-pieza" style={{ padding: 30 }}>No se pudo cargar Central. Vuelve a intentarlo en un momento.</div>;

  return (
    <div className="fz-c-bento">
      <ListasEnCuarentena apiGet={apiGet} apiPost={apiPost} />
      {/* Bienvenida: lo que te dejan tus sistemas cada mes */}
      <section className="fz-c-pieza fz-c-hola fz-c-a5 fz-c-h2">
        <h1>{saludo}, {nombreBonito} ✨</h1>
        <p>Tus sistemas te dejan cada mes</p>
        <div className="fz-c-grande">{cuadro ? Math.round(cuadro.ingresos_mes_cents / 100).toLocaleString("es-ES") : "…"}<small> €/mes</small></div>
        <div className="fz-c-cambio">
          {cambio === null ? "Se compara con el mes pasado cuando haya 30 días de datos"
            : cambio === 0 ? "Igual que hace 30 días" : `${cambio > 0 ? "▲ +" : "▼ "}${euros(Math.abs(cambio))} frente a hace 30 días`}
          {cuadro ? ` · ${euros(cuadro.ingresos_anual_cents)} al año` : ""}
        </div>
        <div className="fz-c-curva"><Curva valores={historia} /></div>
        <div className="fz-c-fila">
          <div>Pagando<b>{cuadro?.pagando ?? "…"}</b></div>
          <div>En prueba<b>{cuadro?.en_prueba ?? "…"}</b></div>
          <div>Atrasado<b className={sumaVencida ? "fz-c-rojo" : ""}>{euros(sumaVencida)}</b></div>
        </div>
      </section>

      {/* Por cobrar */}
      <section className="fz-c-pieza fz-c-vidrio fz-c-a4 fz-c-h2">
        <h3>Por cobrar <span className="fz-c-sub">{euros(sumaVencida + sumaProxima)}</span><button type="button" onClick={() => onIrVista("cobros")}>Cobros</button></h3>
        {cobros === null && <div className="fz-c-vacio">Cargando…</div>}
        {cobros && !porCobrar.length && <div className="fz-c-vacio">Nada pendiente en los próximos 14 días. 🎉</div>}
        <div className="fz-c-lista">
          {porCobrar.slice(0, 5).map((c) => (
            <button type="button" key={c.id} className="fz-c-item" onClick={() => onIrVista("cobros")}>
              <Marca sistema={c.sistema} nombre={c.nombre} />
              <span className="fz-c-item-tx"><b>{c.nombre}</b><small className={c.vencida ? "fz-c-rojo" : ""}>
                {c.vencida ? `Vencido${c.dias < 0 ? ` hace ${-c.dias} ${c.dias === -1 ? "día" : "días"}` : ""}` : c.dias === 0 ? "Renueva hoy" : `Renueva en ${c.dias} ${c.dias === 1 ? "día" : "días"}`} · {NOMBRE_SISTEMA[c.sistema] || c.sistema}
              </small></span>
              <span className="fz-c-item-imp">{c.importe_cents ? euros(c.importe_cents) : "—"}</span>
            </button>
          ))}
        </div>
        {porCobrar.length > 5 && <div className="fz-c-mas">y {porCobrar.length - 5} más</div>}
        <div className="fz-c-botones"><button type="button" className="fz-c-btn pri" onClick={() => onIrVista("cobros")}>Registrar un pago</button></div>
      </section>

      {/* Clientes de tus sistemas */}
      <section className="fz-c-pieza fz-c-vidrio fz-c-a3 fz-c-h2">
        <h3>Tus clientes<button type="button" onClick={() => onIrVista("clientes-sistemas")}>Ver</button></h3>
        <div className="fz-c-centro">
          <Anillo tramos={tramos} centro={<div><div className="fz-c-anillo-num">{cuadro ? cuadro.clientes : "…"}</div><div className="fz-c-anillo-tx">clientes</div></div>} />
        </div>
        {tramos.map((t) => (
          <div key={t.nombre} className="fz-c-leyenda"><i style={{ background: t.color }} />{t.nombre}<b>{t.valor}</b></div>
        ))}
      </section>

      {/* Tus sistemas */}
      <section className="fz-c-pieza fz-c-vidrio fz-c-a6">
        <h3>Tus sistemas<button type="button" onClick={() => onIrVista("estado-sistemas")}>Estado</button></h3>
        {salud === null && <div className="fz-c-vacio">Comprobando…</div>}
        {salud === false && <div className="fz-c-vacio">No se pudo consultar el estado.</div>}
        <div className="fz-c-apps">
          {sistemas.slice(0, 12).map((s) => {
            const sis = sistemaDeVigilado(s.nombre);
            const [a, b] = colorDe(sis);
            const estado = s.estado === "caido" ? "caído" : s.estado === "lento" ? "lento" : s.ms ? `${s.ms} ms` : "en marcha";
            return (
              <button type="button" key={s.id || s.nombre} className="fz-c-app" onClick={() => onIrVista("estado-sistemas")} title={s.nombre}>
                <span className={`fz-c-app-ic fz-c-${s.estado || "ok"}`} style={{ background: `linear-gradient(150deg, ${a}, ${b})`, "--s": a }}>{letraDe(sis, s.nombre)}</span>
                <span className="fz-c-app-n">{s.nombre}</span>
                <small>{estado}</small>
              </button>
            );
          })}
        </div>
      </section>

      {/* El taller */}
      <section className="fz-c-pieza fz-c-vidrio fz-c-a3">
        <h3>El taller<button type="button" onClick={() => onIrVista("reparaciones")}>Abrir</button></h3>
        <div className="fz-c-tubo">
          {taller.map((e) => (
            <button type="button" key={e.k} style={{ "--n": Math.max(e.n, 1), "--c": e.c }} onClick={() => onIrVista("reparaciones")} title={e.l}>
              <b>{e.n}</b>{e.l.split(" ")[0]}
            </button>
          ))}
        </div>
      </section>

      {/* Ayuda */}
      <section className="fz-c-pieza fz-c-vidrio fz-c-a3">
        <h3>Ayuda {abiertas.length > 0 && <span className="fz-c-punto">{abiertas.length}</span>}<button type="button" onClick={() => onIrVista("ayuda")}>Abrir</button></h3>
        {ayuda === null ? <div className="fz-c-vacio">Cargando…</div>
          : abiertas.length ? (
            <button type="button" className="fz-c-msg" onClick={() => onIrVista("ayuda")}>
              «{String(abiertas[0].mensaje || abiertas[0].texto || abiertas[0].asunto || "Petición de ayuda").slice(0, 90)}»
              <small>{abiertas[0].negocio || abiertas[0].nombre_negocio || abiertas[0].cliente || ""}</small>
            </button>
          ) : <div className="fz-c-vacio">Nadie te ha pedido ayuda. 👌</div>}
      </section>

      {/* Lo que viene */}
      <section className="fz-c-pieza fz-c-vidrio fz-c-a6">
        <h3>Lo que viene<button type="button" onClick={() => onIrVista("cuadro")}>Cuadro de mando</button></h3>
        {cuadro && !pruebas.length && !vencidos.length && <div className="fz-c-vacio">Ninguna prueba termina en los próximos 14 días.</div>}
        <div className="fz-c-lista">
          {pruebas.slice(0, 3).map((p) => (
            <button type="button" key={`p${p.id}`} className="fz-c-item" onClick={() => onIrVista("clientes-sistemas")}>
              <Marca sistema={p.sistema} nombre={p.nombre} />
              <span className="fz-c-item-tx"><b>{p.nombre}</b><small>Termina la prueba {p.dias === 0 ? "hoy" : `en ${p.dias} ${p.dias === 1 ? "día" : "días"}`} · {NOMBRE_SISTEMA[p.sistema] || p.sistema}</small></span>
              <span className="fz-c-chip" style={{ "--c": "#6366f1" }}>En prueba</span>
            </button>
          ))}
          {vencidos.slice(0, 2).map((c) => (
            <button type="button" key={`v${c.id}`} className="fz-c-item" onClick={() => onIrVista("cobros")}>
              <Marca sistema={c.sistema} nombre={c.nombre} />
              <span className="fz-c-item-tx"><b>{c.nombre}</b><small>Cuota vencida · {NOMBRE_SISTEMA[c.sistema] || c.sistema}</small></span>
              <span className="fz-c-chip" style={{ "--c": "#ef4444" }}>Atrasado</span>
            </button>
          ))}
        </div>
      </section>

      {/* Webs y riesgo */}
      <section className="fz-c-pieza fz-c-vidrio fz-c-a6">
        <h3>De un vistazo</h3>
        <div className="fz-c-cifras">
          <button type="button" onClick={() => onIrVista("visitas-web")}><small>Visitas a las webs de tus clientes este mes</small><b>{cuadro ? cuadro.visitas_webs_mes.toLocaleString("es-ES") : "…"}</b></button>
          <button type="button" onClick={() => onIrVista("riesgo")}><small>Clientes en riesgo</small><b className={cuadro?.en_riesgo ? "fz-c-rojo" : ""}>{cuadro?.en_riesgo ?? "…"}</b></button>
          <button type="button" onClick={() => onIrVista("estado-sistemas")}><small>Copias de seguridad por revisar</small><b className={cuadro?.copias_mal ? "fz-c-ambar" : ""}>{cuadro?.copias_mal ?? "…"}</b></button>
          <button type="button" onClick={() => onIrVista("cuadro")}><small>Altas este mes</small><b>{cuadro?.altas_mes ?? "…"}</b></button>
        </div>
      </section>
    </div>
  );
}
