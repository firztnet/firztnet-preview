// Firztnet Central · Sistemas → «Mis sistemas» (enero de 2027): la mesa de sistemas.firztnet.es dentro de Central.
// Es la misma web y el mismo guardado (las tareas viven en este navegador); con «?central» la mesa esconde su propio menú.
// La vigilancia de verdad, el historial de caídas y las webs de clientes siguen en la otra pestaña («Vigilancia y caídas»).
import React, { useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import "./central-mesa.css";

const MESA_URL = import.meta.env.VITE_MESA_URL || "https://sistemas.firztnet.es/";
const ESPERA_MS = 12000;

export default function MesaSistemas() {
  const caja = useRef(null);
  const [alto, setAlto] = useState(640);
  const [estado, setEstado] = useState("cargando"); // cargando | lista | tarda

  // La mesa ocupa justo lo que queda de pantalla: así solo se mueve ella y no salen dos barras de desplazamiento
  useEffect(() => {
    const medir = () => {
      if (!caja.current) return;
      const arriba = caja.current.getBoundingClientRect().top + window.scrollY;
      const abajo = window.innerWidth <= 820 ? 78 : 20; // en el móvil, el menú de abajo de Central
      setAlto(Math.max(440, Math.round(window.innerHeight - arriba - abajo)));
    };
    medir();
    const ojo = new ResizeObserver(medir);
    ojo.observe(document.body);
    window.addEventListener("resize", medir);
    return () => { ojo.disconnect(); window.removeEventListener("resize", medir); };
  }, []);

  useEffect(() => {
    if (estado !== "cargando") return undefined;
    const t = setTimeout(() => setEstado("tarda"), ESPERA_MS);
    return () => clearTimeout(t);
  }, [estado]);

  return (
    <section className="fzm" ref={caja} style={{ height: alto }} aria-label="Mis sistemas">
      <iframe src={`${MESA_URL}?central`} title="Mis sistemas" allow="clipboard-write" onLoad={() => setEstado("lista")} />
      {estado !== "lista" && (
        <div className="fzm-espera" role="status">
          <span>{estado === "tarda" ? "Está tardando más de lo normal." : "Abriendo tus sistemas…"}</span>
          {estado === "tarda" && <a href={MESA_URL} target="_blank" rel="noopener noreferrer">Abrir en otra pestaña <ArrowUpRight size={15} /></a>}
        </div>
      )}
    </section>
  );
}

/** Enlace a la mesa en su propia dirección (sale junto a las pestañas). */
export function MesaAparte() {
  return <a className="fzm-aparte" href={MESA_URL} target="_blank" rel="noopener noreferrer">Abrir en otra pestaña <ArrowUpRight size={15} /></a>;
}
