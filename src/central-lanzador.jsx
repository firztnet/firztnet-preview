// Firztnet Central · Lanzador de sistemas (10/12/2026): botón ⊞ en la barra de arriba que despliega
// tus sistemas en mosaico. Un clic abre el sistema en otra pestaña. El punto de color es su estado
// según el vigilante de Central (verde funciona, ámbar lento, rojo caído).
import React, { useEffect, useRef, useState } from "react";
import { LayoutGrid, Coffee, Scissors, Home, Truck, Recycle, GraduationCap, ArrowUpRight } from "lucide-react";

export const SISTEMAS_LANZADOR = [
  { nombre: "Hostelería", sub: "Bares y restaurantes", url: "https://hosteleria.firztnet.es/", c1: "#E0A04A", c2: "#A24F22", Icono: Coffee },
  { nombre: "Peluquerías", sub: "Salones de belleza", url: "https://peluquerias.firztnet.es/", c1: "#D06A9A", c2: "#7A3F93", Icono: Scissors },
  { nombre: "Reformas", sub: "Obras y presupuestos", url: "https://reformas.firztnet.es/", c1: "#3D6FA3", c2: "#0E1B33", Icono: Home },
  { nombre: "Logística", sub: "Rutas y repartos", url: "https://logistica.firztnet.es/", c1: "#4F8EF7", c2: "#1E40AF", Icono: Truck },
  { nombre: "Reciclaje", sub: "Chatarrerías", url: "https://admin.reciclar.firztnet.es/plataforma/", c1: "#E98A46", c2: "#3A3F44", Icono: Recycle },
  { nombre: "Campus", sub: "Mi agenda", url: "https://campus.firztnet.es/admin", c1: "#30A395", c2: "#0D4A5A", Icono: GraduationCap },
];

const COLOR_ESTADO = { ok: "#10B981", lento: "#F59E0B", caido: "#EF4444" };
const anfitrion = (u) => { try { return new URL(u).hostname; } catch { return ""; } };

export default function LanzadorSistemas({ cargarSalud }) {
  const [abierto, setAbierto] = useState(false);
  const [estados, setEstados] = useState({}); // hostname → ok | lento | caido
  const ref = useRef(null);

  useEffect(() => {
    if (!abierto) return undefined;
    const fuera = (e) => { if (ref.current && !ref.current.contains(e.target)) setAbierto(false); };
    const tecla = (e) => { if (e.key === "Escape") setAbierto(false); };
    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", tecla);
    // Al abrirlo, mira el estado de cada sistema (si falla, simplemente no se pinta el punto)
    if (cargarSalud) {
      cargarSalud().then((d) => {
        const m = {};
        ((d && d.sistemas) || []).filter((x) => x.activo).forEach((x) => { m[anfitrion(x.url)] = x.estado; });
        setEstados(m);
      }).catch(() => {});
    }
    return () => { document.removeEventListener("mousedown", fuera); document.removeEventListener("keydown", tecla); };
  }, [abierto, cargarSalud]);

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button type="button" className={`fz-lupa fz-lanzador${abierto ? " fz-on" : ""}`} onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto} aria-haspopup="true" aria-label="Abrir uno de tus sistemas" title="Tus sistemas">
        <LayoutGrid size={18} />
      </button>
      {abierto && (
        <div className="fz-desp fz-desp-lanzador" role="menu">
          <div className="fz-desp-cab"><b>Tus sistemas</b><span>se abren en otra pestaña</span></div>
          <div className="fz-lz-rejilla">
            {SISTEMAS_LANZADOR.map(({ nombre, sub, url, c1, c2, Icono }) => {
              const estado = estados[anfitrion(url)];
              return (
                <a key={url} className="fz-lz-sis" href={url} target="_blank" rel="noopener noreferrer" role="menuitem"
                  style={{ "--c1": c1, "--c2": c2 }} onClick={() => setAbierto(false)} title={`Abrir ${nombre}`}>
                  <span className="fz-lz-ico">
                    <Icono size={22} strokeWidth={1.9} />
                    {estado && <i style={{ background: COLOR_ESTADO[estado] || "#94A3B8" }} title={estado === "ok" ? "Funciona" : estado === "lento" ? "Lento" : "Caído"} />}
                  </span>
                  <b>{nombre}</b>
                  <small>{sub}</small>
                </a>
              );
            })}
          </div>
          <a className="fz-lz-todos" href="https://sistemas.firztnet.es/" target="_blank" rel="noopener noreferrer" onClick={() => setAbierto(false)}>
            Ver todos y tus webs en sistemas.firztnet.es <ArrowUpRight size={14} />
          </a>
        </div>
      )}
    </div>
  );
}
