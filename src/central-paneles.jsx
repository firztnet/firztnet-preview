// Firztnet Central · Paneles (19/12/2026): los paneles de superadministrador de tus sistemas, dentro de Central.
// Central pide a cada sistema un pase de un solo uso (con la clave de ese sistema) y lo abre aquí mismo:
// entras como superadministrador sin contraseña y sin salir de Central. Las direcciones de siempre siguen valiendo.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { RotateCw, ArrowUpRight, Maximize2, Minimize2, UserPlus, Pause, Banknote } from "lucide-react";
import "./central-paneles.css";

const PANELES = [
  { k: "peluquerias", n: "Peluquerías", sub: "Salones de belleza", l: "Pe", c1: "#D946EF", c2: "#86198F", directa: "https://peluquerias.firztnet.es/" },
  { k: "hosteleria", n: "Hostelería", sub: "Bares y restaurantes", l: "Ho", c1: "#F59E0B", c2: "#B45309", directa: "https://hosteleria.firztnet.es/" },
  { k: "talleres", n: "Talleres", sub: "Talleres mecánicos", l: "Ta", c1: "#2563EB", c2: "#1E3A8A", directa: "https://talleres.firztnet.es/" },
  { k: "parking", n: "Parking", sub: "Parkings y lavado", l: "Pk", c1: "#FACC15", c2: "#CA8A04", directa: "https://parking.firztnet.es/superadmin/" },
  { k: "viajes", n: "Viajes", sub: "Agencias de viajes", l: "V", c1: "#FF8063", c2: "#E2563B", directa: "https://viajes.firztnet.es/" },
  { k: "reformas", n: "Reformas", sub: "Obras y presupuestos", l: "Re", c1: "#14B8A6", c2: "#0F766E", directa: "https://reformas.firztnet.es/" },
  { k: "logistica", n: "Logística", sub: "Rutas y repartos", l: "Lo", c1: "#8B5CF6", c2: "#5B21B6", directa: "https://logistica.firztnet.es/" },
  { k: "reciclaje", n: "Reciclaje", sub: "Chatarrerías", l: "Rc", c1: "#84CC16", c2: "#4D7C0F", directa: "https://admin.reciclar.firztnet.es/plataforma/" },
  { k: "finanzas", n: "Finanzas", sub: "Cuentas e impuestos", l: "Fi", c1: "#10B981", c2: "#047857", directa: "https://finanzas.firztnet.es/admin/" },
  // El Campus no tiene servidor propio (web + Supabase): no puede dar un pase, así que se abre su panel aquí mismo y se entra con su contraseña
  { k: "campus", n: "Campus", sub: "Estudiantes y tu agenda", l: "Ca", c1: "#F43F5E", c2: "#9F1239", directa: "https://campus.firztnet.es/admin.html", propia: true },
];
const COLOR_ESTADO = { ok: "#10B981", lento: "#F59E0B", caido: "#EF4444" };
const anfitrion = (u) => { try { return new URL(u).hostname; } catch { return ""; } };
const RECORDAR = "fz-panel-abierto";

export default function PanelesView({ apiGet, apiPost, cargarSalud, onIrVista }) {
  const [conectados, setConectados] = useState({});      // sistema → true / false
  const [estados, setEstados] = useState({});            // hostname → ok | lento | caido
  const [abierto, setAbierto] = useState(() => { try { return localStorage.getItem(RECORDAR) || "peluquerias"; } catch { return "peluquerias"; } });
  const [marco, setMarco] = useState(null);               // { url, direccion }
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [grande, setGrande] = useState(false);
  const [eligeAlta, setEligeAlta] = useState(false);
  const pedido = useRef(0);

  useEffect(() => {
    apiGet("/central/paneles").then((l) => {
      const m = {};
      (l || []).forEach((x) => { m[x.sistema] = x.conectado; });
      setConectados(m);
    }).catch(() => {});
    cargarSalud?.().then((d) => {
      const m = {};
      ((d && d.sistemas) || []).filter((x) => x.activo).forEach((x) => { m[anfitrion(x.url)] = x.estado; });
      setEstados(m);
    }).catch(() => {});
  }, [apiGet, cargarSalud]);

  const abrir = useCallback(async (k) => {
    const n = ++pedido.current;
    setAbierto(k);
    try { localStorage.setItem(RECORDAR, k); } catch { /* sin memoria */ }
    setError("");
    setMarco(null);
    const p = PANELES.find((x) => x.k === k);
    if (p?.propia) {
      setCargando(false);
      setMarco({ url: `${p.directa}?central=${n}`, direccion: p.directa });
      return;
    }
    setCargando(true);
    try {
      const r = await apiPost(`/central/paneles/${k}/abrir`, {});
      if (n === pedido.current) setMarco(r);
    } catch (e) {
      if (n === pedido.current) setError(e.message || "No se pudo abrir el panel");
    } finally {
      if (n === pedido.current) setCargando(false);
    }
  }, [apiPost]);

  useEffect(() => { abrir(abierto); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!grande) return undefined;
    const fuera = (e) => { if (e.key === "Escape") setGrande(false); };
    window.addEventListener("keydown", fuera);
    return () => window.removeEventListener("keydown", fuera);
  }, [grande]);

  const s = PANELES.find((p) => p.k === abierto) || PANELES[0];
  const estilo = (p) => ({ "--c1": p.c1, "--c2": p.c2 });
  const estadoDe = (p) => estados[anfitrion(p.directa)];

  return (
    <div className={`fzp${grande ? " fzp-grande" : ""}`}>
      <aside className="fzp-lista fz-card">
        <h3>Tus paneles</h3>
        <p className="fzp-mu">Entras como superadministrador, sin contraseña y sin salir de Central. El Campus te pide la suya.</p>
        {PANELES.map((p) => {
          const est = estadoDe(p);
          return (
            <button key={p.k} type="button" style={estilo(p)} className={`fzp-sis${p.k === abierto ? " fzp-on" : ""}`} onClick={() => abrir(p.k)}>
              <span className="fzp-ico">{p.l}</span>
              <span className="fzp-txt"><b>{p.n}</b><small>{conectados[p.k] === false ? "Falta su clave en Central" : p.sub}</small></span>
              <i className="fzp-punto" style={{ background: est ? COLOR_ESTADO[est] : "transparent" }} title={est === "ok" ? "Funciona" : est === "lento" ? "Va lento" : est === "caido" ? "No responde" : ""} />
            </button>
          );
        })}
        <div className="fzp-atajos">
          <h3>Atajos</h3>
          <button type="button" onClick={() => setEligeAlta((v) => !v)}><UserPlus size={15} /> Dar de alta un cliente…</button>
          {eligeAlta && (
            <div className="fzp-elige">
              {PANELES.filter((p) => !p.propia).map((p) => (
                <button key={p.k} type="button" style={estilo(p)} onClick={() => { setEligeAlta(false); abrir(p.k); }}><span className="fzp-ico fzp-mini">{p.l}</span>{p.n}</button>
              ))}
            </div>
          )}
          <button type="button" onClick={() => onIrVista?.("suspensiones")}><Pause size={15} /> Suspender o reactivar…</button>
          <button type="button" onClick={() => onIrVista?.("cobros")}><Banknote size={15} /> Cuotas pendientes…</button>
        </div>
      </aside>

      <section className="fzp-marco fz-card" style={estilo(s)}>
        <header className="fzp-cab">
          <span className="fzp-ico">{s.l}</span>
          <div className="fzp-tit">
            <h2>{s.n} · superadministrador</h2>
            <span className={`fzp-sesion${marco ? "" : " fzp-sin"}`}><i />{marco ? (s.propia ? "Abierto aquí · entras con tu contraseña del Campus" : "Dentro como Firztnet · acceso desde Central") : cargando ? "Entrando…" : "Sin abrir"}</span>
          </div>
          <span className="fzp-url">{anfitrion(marco?.direccion || s.directa)}</span>
          <button type="button" className="fzp-bt" onClick={() => abrir(s.k)} title="Volver a cargar"><RotateCw size={16} /></button>
          <a className="fzp-bt fzp-ancho" href={s.directa} target="_blank" rel="noopener noreferrer" title="Abrir en una pestaña aparte"><ArrowUpRight size={16} /> Pestaña aparte</a>
          <button type="button" className="fzp-bt" onClick={() => setGrande((v) => !v)} title={grande ? "Salir de pantalla completa (Esc)" : "Pantalla completa"}>{grande ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</button>
        </header>
        <div className="fzp-cuerpo">
          {marco && <iframe key={marco.url} src={marco.url} title={`Panel de ${s.n}`} referrerPolicy="no-referrer" />}
          {cargando && <div className="fzp-aviso"><span className="fzp-gira" />Abriendo el panel de {s.n}…</div>}
          {error && !cargando && (
            <div className="fzp-aviso">
              <b>No se pudo abrir aquí el panel de {s.n}</b>
              <span>{error}</span>
              <div className="fzp-acc">
                <button type="button" onClick={() => abrir(s.k)}>Reintentar</button>
                <a href={s.directa} target="_blank" rel="noopener noreferrer">Abrirlo en otra pestaña</a>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
