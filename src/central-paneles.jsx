// Firztnet Central · Paneles: los paneles de superadministrador de tus sistemas, dentro de Central.
// Central pide a cada sistema un pase de un solo uso (con la clave de ese sistema) y lo abre aquí mismo:
// entras como superadministrador sin contraseña y sin salir de Central. Las direcciones de siempre siguen valiendo.
// Enero de 2027: el panel ocupa toda la pantalla, se ajusta a su ancho y, una vez abierto, se vuelve a él sin recargar.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight, Banknote, Check, ChevronDown, ChevronUp, Eye, EyeOff, Maximize2, Minimize2, Pause, RotateCw, SlidersHorizontal, UserPlus,
} from "lucide-react";
import { SISTEMAS } from "./central-iconos.jsx";
import "./central-paneles.css";

const PANELES = [
  { k: "peluquerias", n: "Peluquerías", sub: "Salones de belleza", directa: "https://peluquerias.firztnet.es/" },
  { k: "hosteleria", n: "Hostelería", sub: "Bares y restaurantes", directa: "https://hosteleria.firztnet.es/" },
  { k: "talleres", n: "Talleres", sub: "Talleres mecánicos", directa: "https://talleres.firztnet.es/" },
  { k: "parking", n: "Parking", sub: "Parkings y lavado", directa: "https://parking.firztnet.es/superadmin/" },
  { k: "viajes", n: "Viajes", sub: "Agencias de viajes", directa: "https://viajes.firztnet.es/" },
  { k: "reformas", n: "Reformas", sub: "Obras y presupuestos", directa: "https://reformas.firztnet.es/" },
  { k: "logistica", n: "Logística", sub: "Rutas y repartos", directa: "https://logistica.firztnet.es/" },
  { k: "reciclaje", n: "Reciclaje", sub: "Chatarrerías", directa: "https://admin.reciclar.firztnet.es/plataforma/" },
  { k: "finanzas", n: "Finanzas", sub: "Cuentas e impuestos", directa: "https://finanzas.firztnet.es/admin/" },
  // El punto de venta vive en el ordenador de cada tienda: no hay web que abrir, su panel lo dibuja Central
  { k: "pos", n: "Punto de venta", sub: "Tiendas con Firztnet POS", directa: "/?ver=punto-venta", dentro: true },
  // El Campus no tiene servidor propio (web + Supabase): no puede dar un pase, así que se abre su panel aquí mismo y se entra con su contraseña
  { k: "campus", n: "Campus", sub: "Estudiantes y tu agenda", directa: "https://campus.firztnet.es/admin.html", propia: true },
].map((p) => ({ ...SISTEMAS[p.k], ...p }));
const ESTADO = { lento: "va lento", caido: "no responde" };
const anfitrion = (u) => { try { return new URL(u).hostname; } catch { return ""; } };
const RECORDAR = "fz-panel-abierto";
const AJUSTES = "fz-paneles-ajustes";
const MAX_ABIERTOS = 4; // los últimos usados siguen cargados; el resto se cierra para no gastar memoria

// Ancho para el que se dibuja el panel: si en Central cabe menos, se reduce entero en vez de partirse
const TAMANOS = [["ajustado", "Ajustado", "Se ve entero, sin menús partidos", 1280], ["grande", "Letra grande", "Sin reducir nada", 0], ["compacto", "Ver más", "Más datos a la vez, letra pequeña", 1600]];
const FONDOS = [["sistema", "Color del sistema"], ["claro", "Claro"], ["noche", "Noche"]];
const TODOS = PANELES.map((p) => p.k);

function leerAjustes() {
  let a = {};
  try { a = JSON.parse(localStorage.getItem(AJUSTES)) || {}; } catch { /* sin memoria */ }
  const orden = Array.isArray(a.orden) ? a.orden.filter((k) => TODOS.includes(k)) : [];
  return {
    tam: TAMANOS.some(([k]) => k === a.tam) ? a.tam : "ajustado",
    fondo: FONDOS.some(([k]) => k === a.fondo) ? a.fondo : "sistema",
    orden: [...new Set([...orden, ...TODOS])], // un sistema nuevo sale al final aunque haya un orden guardado
    ocultos: Array.isArray(a.ocultos) ? a.ocultos.filter((k) => TODOS.includes(k)) : [],
  };
}

export default function PanelesView({ apiGet, apiPost, cargarSalud, onIrVista, inicial, puntoVenta }) {
  const [conectados, setConectados] = useState({});      // sistema → true / false
  const [estados, setEstados] = useState({});            // hostname → ok | lento | caido
  const [abierto, setAbierto] = useState(() => { if (inicial) return inicial; let k = null; try { k = localStorage.getItem(RECORDAR); } catch { /* sin memoria */ } return TODOS.includes(k) ? k : "peluquerias"; });
  const [marcos, setMarcos] = useState([]);              // [{ k, url, direccion }] en el orden en que se abrieron: no se mueven, porque moverlos los recarga
  const [cargados, setCargados] = useState({});          // url → ya se ve
  const [pidiendo, setPidiendo] = useState({});          // sistema → true mientras Central pide el pase
  const [errores, setErrores] = useState({});            // sistema → texto
  const [recargas, setRecargas] = useState({});          // paneles de dentro: veces que se ha pedido recargar
  const [grande, setGrande] = useState(false);
  const [menu, setMenu] = useState(false);
  const [aj, setAj] = useState(leerAjustes);
  const [caja, setCaja] = useState({ ancho: 1280, alto: 640 });
  const raiz = useRef(null);
  const hueco = useRef(null);
  const usados = useRef([]);
  const pedidos = useRef({});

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

  const cargar = useCallback(async (k) => {
    const n = (pedidos.current[k] || 0) + 1;
    pedidos.current[k] = n;
    const p = PANELES.find((x) => x.k === k);
    const poner = (m) => setMarcos((l) => {
      const resto = l.filter((x) => x.k !== k);
      const sobran = resto.length >= MAX_ABIERTOS ? [...resto].sort((a, b) => usados.current.indexOf(b.k) - usados.current.indexOf(a.k)).slice(0, resto.length - MAX_ABIERTOS + 1).map((x) => x.k) : [];
      return [...resto.filter((x) => !sobran.includes(x.k)), { k, ...m }];
    });
    if (p.dentro) { setRecargas((x) => ({ ...x, [k]: n })); return; }
    setErrores((e) => ({ ...e, [k]: "" }));
    setMarcos((l) => l.filter((x) => x.k !== k));
    if (p.propia) { poner({ url: `${p.directa}?central=${n}`, direccion: p.directa }); return; }
    setPidiendo((x) => ({ ...x, [k]: true }));
    try {
      const r = await apiPost(`/central/paneles/${k}/abrir`, {});
      if (n === pedidos.current[k]) poner(r);
    } catch (e) {
      if (n === pedidos.current[k]) setErrores((x) => ({ ...x, [k]: e.message || "No se pudo abrir el panel" }));
    } finally {
      if (n === pedidos.current[k]) setPidiendo((x) => ({ ...x, [k]: false }));
    }
  }, [apiPost]);

  function elegir(k) {
    setAbierto(k);
    setMenu(false);
    usados.current = [k, ...usados.current.filter((x) => x !== k)];
    try { localStorage.setItem(RECORDAR, k); } catch { /* sin memoria */ }
    if (!marcos.some((m) => m.k === k) && !pidiendo[k]) cargar(k);
  }
  useEffect(() => { usados.current = [abierto]; if (inicial) { try { localStorage.setItem(RECORDAR, inicial); } catch { /* sin memoria */ } } cargar(abierto); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // La sección ocupa justo lo que queda de pantalla: solo se mueve el panel y no salen dos barras de desplazamiento
  useEffect(() => {
    const medir = () => {
      if (!raiz.current || !hueco.current) return;
      const arriba = grande ? 0 : raiz.current.getBoundingClientRect().top + window.scrollY;
      const abajo = grande ? 0 : window.innerWidth <= 820 ? 78 : 14; // en el móvil, el menú de abajo de Central
      raiz.current.style.height = `${Math.max(400, Math.floor(window.innerHeight - arriba - abajo))}px`;
      const r = hueco.current.getBoundingClientRect();
      setCaja((c) => (c.ancho === r.width && c.alto === r.height ? c : { ancho: r.width, alto: r.height }));
    };
    medir();
    const ojo = new ResizeObserver(medir);
    ojo.observe(hueco.current);
    window.addEventListener("resize", medir);
    return () => { ojo.disconnect(); window.removeEventListener("resize", medir); };
  }, [grande]);

  // En pantallas estrechas la barra se desliza: el sistema abierto queda siempre a la vista
  useEffect(() => {
    const nav = raiz.current?.querySelector(".fzp-sistemas"); const b = nav?.querySelector("[aria-current]");
    if (b) nav.scrollLeft = b.offsetLeft - nav.offsetLeft - (nav.clientWidth - b.offsetWidth) / 2;
  }, [abierto, caja.ancho, aj.orden]);

  useEffect(() => {
    if (!grande && !menu) return undefined;
    const tecla = (e) => { if (e.key === "Escape") { if (menu) setMenu(false); else setGrande(false); } };
    const fuera = (e) => { if (menu && !e.target.closest?.(".fzp-menu, .fzp-abre")) setMenu(false); };
    const alPanel = () => setMenu(false); // al pulsar dentro del panel, la ventana de Central pierde el foco
    window.addEventListener("keydown", tecla);
    window.addEventListener("pointerdown", fuera);
    window.addEventListener("blur", alPanel);
    return () => { window.removeEventListener("keydown", tecla); window.removeEventListener("pointerdown", fuera); window.removeEventListener("blur", alPanel); };
  }, [grande, menu]);

  const cambiar = (x) => setAj((a) => {
    const n = { ...a, ...x };
    try { localStorage.setItem(AJUSTES, JSON.stringify(n)); } catch { /* sin memoria */ }
    return n;
  });
  const mover = (k, d) => {
    const o = [...aj.orden]; const i = o.indexOf(k);
    if (i + d < 0 || i + d >= o.length) return;
    [o[i], o[i + d]] = [o[i + d], o[i]];
    cambiar({ orden: o });
  };
  const ordenados = useMemo(() => aj.orden.map((k) => PANELES.find((p) => p.k === k)), [aj.orden]);
  const visibles = ordenados.filter((p) => p.k === abierto || !aj.ocultos.includes(p.k));

  const s = PANELES.find((p) => p.k === abierto);
  const marco = marcos.find((m) => m.k === abierto);
  const error = errores[abierto];
  const base = TAMANOS.find(([k]) => k === aj.tam)[3];
  const escala = caja.ancho < 820 || !base ? 1 : Math.min(1, caja.ancho / base);
  const medida = { width: caja.ancho / escala, height: caja.alto / escala, transform: escala === 1 ? undefined : `scale(${escala})` };
  const ir = (v) => { setMenu(false); onIrVista?.(v); };
  const pasar = (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const l = [...e.currentTarget.querySelectorAll("button")];
    l[(l.indexOf(document.activeElement) + d + l.length) % l.length]?.focus();
  };

  return (
    <div ref={raiz} className={`fzp${grande ? " fzp-grande" : ""}${s.dentro ? " fzp-propio" : ""}`} data-fondo={aj.fondo} style={{ "--c1": s.c1, "--c2": s.c2 }}>
      <header className="fzp-barra">
        <nav className="fzp-sistemas" aria-label="Tus sistemas" onKeyDown={pasar}>
          {visibles.map((p) => {
            const mal = conectados[p.k] === false ? "falta su clave en Central" : ESTADO[estados[anfitrion(p.directa)]];
            return (
              <button key={p.k} type="button" aria-current={p.k === abierto ? "page" : undefined} style={{ "--c1": p.c1, "--c2": p.c2 }} onClick={() => elegir(p.k)}
                title={`${p.sub}${mal ? ` · ${mal}` : ""}${p.propia ? " · entras con tu contraseña" : ""}`}>
                <span className="fzp-ico"><p.Icono size={15} strokeWidth={2.2} /></span>
                <b>{p.n}</b>
                {mal && <i className={estados[anfitrion(p.directa)] === "caido" ? "fzp-rojo" : ""} role="img" aria-label={mal} />}
              </button>
            );
          })}
        </nav>
        <div className="fzp-acciones">
          <button type="button" className="fzp-abre" aria-expanded={menu} aria-label="Personalizar y atajos" title="Personalizar y atajos" onClick={() => setMenu((v) => !v)}><SlidersHorizontal size={17} /></button>
          <button type="button" aria-label={`Recargar ${s.n}`} title={`Recargar ${s.n}`} onClick={() => cargar(s.k)}><RotateCw size={17} /></button>
          <a href={s.directa} target="_blank" rel="noopener noreferrer" aria-label={`Abrir ${s.n} en otra pestaña`} title={`Abrir en otra pestaña${s.dentro ? "" : ` · ${anfitrion(s.directa)}`}`}><ArrowUpRight size={18} /></a>
          <button type="button" aria-pressed={grande} aria-label="Pantalla completa" title={grande ? "Salir de pantalla completa" : "Pantalla completa"} onClick={() => setGrande((v) => !v)}>{grande ? <Minimize2 size={17} /> : <Maximize2 size={17} />}</button>
        </div>
      </header>

      {menu && (
        <div className="fzp-menu" role="dialog" aria-label="Personalizar Paneles">
          <div>
            <h3>Tamaño del panel</h3>
            {TAMANOS.map(([k, n, x]) => <button key={k} type="button" className="fila" aria-pressed={aj.tam === k} onClick={() => cambiar({ tam: k })}><span><b>{n}</b><small>{x}</small></span>{aj.tam === k && <Check size={16} />}</button>)}
            <h3>Fondo</h3>
            <div className="fondos">
              {FONDOS.map(([k, n]) => <button key={k} type="button" aria-pressed={aj.fondo === k} onClick={() => cambiar({ fondo: k })}><i data-f={k} />{n}</button>)}
            </div>
            <h3>Ir a</h3>
            <button type="button" className="fila" onClick={() => ir("clientes-sistemas")}><UserPlus size={16} /><span>Clientes y nuevo cliente</span></button>
            <button type="button" className="fila" onClick={() => ir("cobros")}><Banknote size={16} /><span>Cuotas pendientes</span></button>
            <button type="button" className="fila" onClick={() => ir("suspensiones")}><Pause size={16} /><span>Suspender o reactivar</span></button>
          </div>
          <div>
            <h3>Qué sistemas ves y en qué orden</h3>
            <ul>
              {ordenados.map((p, i) => {
                const oculto = aj.ocultos.includes(p.k);
                return (
                  <li key={p.k} className={oculto ? "oculto" : ""} style={{ "--c1": p.c1, "--c2": p.c2 }}>
                    <span className="fzp-ico"><p.Icono size={13} strokeWidth={2.2} /></span><span>{p.n}</span>
                    <button type="button" aria-label={`Subir ${p.n}`} disabled={i === 0} onClick={() => mover(p.k, -1)}><ChevronUp size={16} /></button>
                    <button type="button" aria-label={`Bajar ${p.n}`} disabled={i === ordenados.length - 1} onClick={() => mover(p.k, 1)}><ChevronDown size={16} /></button>
                    <button type="button" aria-label={`${oculto ? "Mostrar" : "Ocultar"} ${p.n}`} aria-pressed={!oculto} onClick={() => cambiar({ ocultos: oculto ? aj.ocultos.filter((x) => x !== p.k) : [...aj.ocultos, p.k] })}>{oculto ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}

      <section className="fzp-marco" aria-label={`Panel de ${s.n}`}>
        <div className="fzp-cuerpo" ref={hueco}>
          {marcos.map((m) => (
            <iframe key={m.url} src={m.url} title={`Panel de ${PANELES.find((p) => p.k === m.k).n}`} referrerPolicy="no-referrer" style={medida}
              className={m.k === abierto ? "" : "fzp-detras"} onLoad={() => setCargados((c) => ({ ...c, [m.url]: true }))} />
          ))}
          {recargas.pos && <div className={`fzp-dentro${abierto === "pos" ? "" : " fzp-detras"}`}>{puntoVenta({ visible: abierto === "pos", recarga: recargas.pos })}</div>}
          {!error && !s.dentro && !(marco && cargados[marco.url]) && <div className="fzp-aviso" role="status"><span className="fzp-ico fzp-late"><s.Icono size={26} /></span>Abriendo {s.n}…</div>}
          {error && (
            <div className="fzp-aviso" role="alert">
              <span className="fzp-ico"><s.Icono size={26} /></span>
              <b>No se pudo abrir aquí el panel de {s.n}</b>
              <span>{error}</span>
              <div className="fzp-acc">
                <button type="button" onClick={() => cargar(s.k)}>Reintentar</button>
                <a href={s.directa} target="_blank" rel="noopener noreferrer">Abrirlo en otra pestaña</a>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
