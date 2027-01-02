// Firztnet Central · Lanzador de sistemas: botón ⊞ en la barra de arriba. Desde el 12/12/2026 abre una pantalla
// completa con tus sistemas en tarjetas grandes (opción C). Un clic abre el sistema en otra pestaña (el Punto de venta, aquí mismo). El punto de color es su estado
// según el vigilante de Central (verde funciona, ámbar lento, rojo caído).
import React, { useEffect, useState } from "react";
import { LayoutGrid, ArrowUpRight, ShoppingBasket, ChevronRight } from "lucide-react";
import { SISTEMAS as MARCAS } from "./central-iconos.jsx";

export const SISTEMAS_LANZADOR = [
  { ...MARCAS.hosteleria, nombre: "Hostelería", sub: "Bares y restaurantes", url: "https://hosteleria.firztnet.es/" },
  { ...MARCAS.peluquerias, nombre: "Peluquerías", sub: "Salones de belleza", url: "https://peluquerias.firztnet.es/" },
  { ...MARCAS.talleres, nombre: "Talleres", sub: "Talleres mecánicos · altas de clientes", url: "https://talleres.firztnet.es/" },
  { ...MARCAS.parking, nombre: "Parking", sub: "Parkings y lavado de coches · altas de clientes", url: "https://parking.firztnet.es/superadmin/" },
  { ...MARCAS.viajes, nombre: "Viajes", sub: "Agencias de viajes · altas de clientes", url: "https://viajes.firztnet.es/" },
  { ...MARCAS.reformas, nombre: "Reformas", sub: "Obras y presupuestos", url: "https://reformas.firztnet.es/" },
  { ...MARCAS.logistica, nombre: "Logística", sub: "Rutas y repartos", url: "https://logistica.firztnet.es/" },
  { ...MARCAS.reciclaje, nombre: "Reciclaje", sub: "Chatarrerías", url: "https://admin.reciclar.firztnet.es/plataforma/" },
  { ...MARCAS.campus, nombre: "Campus", sub: "Mi agenda", url: "https://campus.firztnet.es/admin" },
];

// Finanzas: libro de cuentas para autónomos, empresas y particulares. Se abre su panel de altas (superadministrador)
export const FINANZAS_LANZADOR = { ...MARCAS.finanzas, nombre: "Finanzas", sub: "Cuentas, facturas e impuestos · altas de clientes", url: "https://finanzas.firztnet.es/admin/" };

const COLOR_ESTADO = { ok: "#10B981", lento: "#F59E0B", caido: "#EF4444" };
const anfitrion = (u) => { try { return new URL(u).hostname; } catch { return ""; } };

export default function LanzadorSistemas({ cargarSalud, onIrVista, onAbrir, activo, pagina }) {
  const [estados, setEstados] = useState({}); // hostname → ok | lento | caido

  useEffect(() => {
    if (!pagina || !cargarSalud) return;
    // Mira el estado de cada sistema (si falla, simplemente no se pinta el punto)
    cargarSalud().then((d) => {
      const m = {};
      ((d && d.sistemas) || []).filter((x) => x.activo).forEach((x) => { m[anfitrion(x.url)] = x.estado; });
      setEstados(m);
    }).catch(() => {});
  }, [pagina, cargarSalud]);

  if (!pagina) {
    return (
      <button type="button" className={`fz-lupa fz-lanzador${activo ? " fz-on" : ""}`} onClick={onAbrir}
        aria-pressed={!!activo} aria-label="Abrir uno de tus sistemas" title="Tus sistemas">
        <LayoutGrid size={18} />
      </button>
    );
  }

  const punto = (url) => {
    const e = estados[anfitrion(url)];
    return e ? <i style={{ background: COLOR_ESTADO[e] || "#94A3B8" }} title={e === "ok" ? "Funciona" : e === "lento" ? "Lento" : "Caído"} /> : null;
  };
  return (
    <>
      <div className="fz-pg-grupo">Tus sistemas · se abren en otra pestaña</div>
      <div className="fz-pg-sistemas">
        {[...SISTEMAS_LANZADOR, FINANZAS_LANZADOR].map(({ nombre, sub, url, c1, c2, Icono }) => (
          <a key={url} className="fz-pg-sis" href={url} target="_blank" rel="noopener noreferrer" style={{ "--c1": c1, "--c2": c2 }} title={`Abrir ${nombre}`}>
            <span className="fz-pg-sis-ico"><Icono size={26} strokeWidth={1.9} />{punto(url)}</span>
            <span className="fz-pg-sis-tx"><b>{nombre}</b><small>{sub}</small></span>
            <ArrowUpRight size={17} className="fz-pg-sis-fl" />
          </a>
        ))}
        {onIrVista && (
          // El Punto de venta se instala en cada tienda: sus tiendas se gestionan aquí mismo, en Central
          <button type="button" className="fz-pg-sis" style={{ "--c1": "#14B8A6", "--c2": "#0F766E" }} onClick={() => onIrVista("punto-venta")}>
            <span className="fz-pg-sis-ico"><ShoppingBasket size={26} strokeWidth={1.9} /></span>
            <span className="fz-pg-sis-tx"><b>Punto de venta</b><small>Tus tiendas con Firztnet POS · se abre aquí</small></span>
            <ChevronRight size={17} className="fz-pg-sis-fl" />
          </button>
        )}
      </div>
      <a className="fz-pg-enlace" href="https://sistemas.firztnet.es/" target="_blank" rel="noopener noreferrer">
        Ver todos y tus webs en sistemas.firztnet.es <ArrowUpRight size={14} />
      </a>
    </>
  );
}
