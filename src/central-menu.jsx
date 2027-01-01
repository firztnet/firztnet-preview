// Firztnet Central · Menú lateral del diseño premium (enero de 2027).
// Solo presentación: las opciones salen de MENU_CENTRAL y MENU_GRUPOS, y navegar es el mismo setVista de siempre.
// En el ordenador es fijo y se pliega a iconos; en el móvil se abre como cajón desde el botón ☰ de la cabecera.
import React, { useEffect, useState } from "react";
import { ChevronDown, LayoutGrid, PanelLeft, PanelLeftClose, Wrench, X } from "lucide-react";

// En un portátil (menos de 1640 px) empieza plegado para no quitar sitio a las pantallas; si tú lo abres o lo pliegas, se recuerda en este equipo.
// Por debajo de 1180 px va siempre en iconos.
const anchura = () => (window.innerWidth <= 1180 ? "estrecha" : window.innerWidth < 1640 ? "portatil" : "ancha");
const CLAVE = "fzq-menu-plegado";
const preferencia = () => { try { return { 1: true, 0: false }[localStorage.getItem(CLAVE)] ?? null; } catch { return null; } };

export default function MenuCentral({ central, grupos, grupoActivo, cajon, onCerrarCajon, onIr }) {
  const enTaller = grupoActivo?.seccion === "Reparaciones";
  const [tallerAbierto, setTallerAbierto] = useState(enTaller);
  const [ancho, setAncho] = useState(anchura);
  const [elegido, setElegido] = useState(preferencia); // null = aún no has elegido
  const estrecha = ancho === "estrecha";
  const plegado = elegido ?? ancho === "portatil";
  const plegar = (v) => { setElegido(v); try { localStorage.setItem(CLAVE, v ? "1" : "0"); } catch { /* sin almacenamiento */ } };

  useEffect(() => { if (enTaller) setTallerAbierto(true); }, [enTaller]);
  useEffect(() => {
    const cambio = () => setAncho(anchura());
    window.addEventListener("resize", cambio);
    return () => window.removeEventListener("resize", cambio);
  }, []);
  useEffect(() => {
    if (!cajon) return undefined;
    const tecla = (e) => { if (e.key === "Escape") onCerrarCajon(); };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [cajon, onCerrarCajon]);

  const iconos = !cajon && (plegado || estrecha);
  const ir = (vista) => { onIr(vista); onCerrarCajon(); };
  const primera = (key) => grupos.find((g) => g.key === key).pestanas[0][0];
  const opcion = (key, texto, Icono) => (
    <button key={key} type="button" className="fzq-op" aria-current={grupoActivo?.key === key ? "page" : undefined} title={iconos ? texto : undefined} aria-label={texto} onClick={() => ir(primera(key))}>
      <Icono size={18} strokeWidth={1.75} /><span>{texto}</span>
    </button>
  );
  // «Reparaciones» abre el taller, como hacía en la barra de arriba; si ya está abierto, solo pliega o despliega su lista
  const pulsarTaller = () => {
    if (cajon) { setTallerAbierto((v) => !v); return; }
    if (iconos || !enTaller) { setTallerAbierto(true); onIr("reparaciones"); return; }
    setTallerAbierto((v) => !v);
  };

  return (
    <>
      {cajon && <div className="fzq-velo" onClick={onCerrarCajon} />}
      <aside className={`fzq-nav${iconos ? " fzq-iconos" : ""}${cajon ? " fzq-cajon" : ""}`}>
        <button type="button" className="fzq-marca" onClick={() => { ir("central"); window.scrollTo({ top: 0, behavior: "smooth" }); }} title="Ir al inicio de Central" aria-label="Firztnet Central: ir al inicio">
          <img src="/logo-firztnet.svg" alt="" width={32} height={32} />
          <span><b>Firztnet</b><small>Central</small></span>
        </button>
        <nav aria-label="Secciones de Central">
          {opcion("central", "Inicio", LayoutGrid)}
          {central.map(([key, texto, Icono]) => opcion(key, texto, Icono))}
          <div className="fzq-sep" />
          <button type="button" className="fzq-op" aria-expanded={iconos ? undefined : tallerAbierto} aria-current={enTaller && iconos ? "page" : undefined} title={iconos ? "Reparaciones" : undefined} aria-label="Reparaciones" onClick={pulsarTaller}>
            <Wrench size={18} strokeWidth={1.75} /><span>Reparaciones</span><ChevronDown size={15} className="fzq-flecha" />
          </button>
          {tallerAbierto && !iconos && (
            <div className="fzq-sub">
              {grupos.filter((g) => g.seccion === "Reparaciones" && !g.oculto).map((g) => (
                <button key={g.key} type="button" className="fzq-op" aria-current={grupoActivo?.key === g.key ? "page" : undefined} onClick={() => ir(g.pestanas[0][0])}><span>{g.label}</span></button>
              ))}
            </div>
          )}
        </nav>
        <div className="fzq-abajo">
          {cajon ? (
            <button type="button" className="fzq-op" onClick={onCerrarCajon}><X size={18} strokeWidth={1.75} /><span>Cerrar menú</span></button>
          ) : !estrecha && (
            <button type="button" className="fzq-op" onClick={() => plegar(!plegado)} title={plegado ? "Desplegar el menú" : undefined} aria-label={plegado ? "Desplegar el menú" : "Plegar el menú"}>
              {plegado ? <PanelLeft size={18} strokeWidth={1.75} /> : <PanelLeftClose size={18} strokeWidth={1.75} />}<span>Plegar menú</span>
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
