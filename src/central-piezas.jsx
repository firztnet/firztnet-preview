// Firztnet Central · Las piezas con las que se montan todas las secciones (enero de 2027).
// Cada sección sigue el mismo orden: título y pestañas → cifras → una tarjeta con su barra (filtros, buscar, botón) y sus filas.
// Solo pintan: no piden datos ni guardan nada. Colores y medidas, en central-diseno.css (clases «fzs-»).
import React from "react";
import { ChevronDown, Search } from "lucide-react";
import { MarcaSistema } from "./central-iconos.jsx";

const unir = (...c) => c.filter(Boolean).join(" ");

export const Pagina = ({ children }) => <div className="fzs-pagina">{children}</div>;
export const Cifras = ({ children }) => <div className="fzs-cifras">{children}</div>;

/** Tarjeta blanca. Con «titulo» lleva su cabecera; «lado» va a la derecha del título. */
export function Carta({ titulo, Icono, lado, className, children, ...resto }) {
  return (
    <section className={unir("fzs-carta", className)} {...resto}>
      {titulo && <div className="fzs-cab"><h2>{Icono && <Icono size={16} strokeWidth={1.75} aria-hidden="true" />}{titulo}</h2>{lado && <div className="fzs-lado">{lado}</div>}</div>}
      {children}
    </section>
  );
}

/** Barra de arriba de una tarjeta: filtros a la izquierda; buscar y botones a la derecha. */
export const Barra = ({ children }) => <div className="fzs-barra">{children}</div>;
export const Derecha = ({ children }) => <div className="fzs-derecha">{children}</div>;

/** Filtros: [clave, texto, cuántos, tono]. El tono (mal, ojo) solo colorea el número cuando no es cero. */
export function Filtros({ opciones, valor, onElegir, etiqueta }) {
  return (
    <div className="fzs-filtros" role="group" aria-label={etiqueta}>
      {opciones.map(([k, texto, n, tono]) => (
        <button key={k || "todo"} type="button" aria-pressed={valor === k} onClick={() => onElegir(k)}>
          {texto}{n !== undefined && <em className={n && tono ? `fzs-${tono}` : undefined}>{n}</em>}
        </button>
      ))}
    </div>
  );
}

export function Buscar({ valor, onCambio, texto = "Buscar cliente" }) {
  return (
    <label className="fzs-buscar">
      <Search size={15} strokeWidth={1.75} aria-hidden="true" />
      <input type="search" value={valor} onChange={(e) => onCambio(e.target.value)} placeholder={texto} aria-label={texto} />
    </label>
  );
}

/** Cabecera de un grupo de filas; con «onAlternar» se pliega. */
export function Grupo({ titulo, tono, n, dato, ayuda, cerrado, onAlternar }) {
  const dentro = <>{onAlternar && <ChevronDown size={15} strokeWidth={2} aria-hidden="true" />}{tono !== undefined && <i className={`fzs-punto fzs-p-${tono || "nada"}`} />}<b>{titulo}</b>{n !== undefined && <em>{n}</em>}{dato && <span className="fzs-dato">{dato}</span>}{ayuda && <small>{ayuda}</small>}</>;
  return onAlternar ? <button type="button" className="fzs-grupo" aria-expanded={!cerrado} onClick={onAlternar}>{dentro}</button> : <div className="fzs-grupo">{dentro}</div>;
}

/** Lista de filas alineadas. «columnas» es el grid-template-columns; en el móvil se apilan solas. */
export const Filas = ({ columnas, children }) => <div className="fzs-filas" style={{ "--fzs-col": columnas }}>{children}</div>;
export const Cabecera = ({ textos }) => <div className="fzs-fila fzs-titulos" aria-hidden="true">{textos.map((t, i) => <span key={i} className={t.startsWith(">") ? "fzs-der" : undefined}>{t.replace(/^>/, "")}</span>)}</div>;
export const Fila = ({ className, children, ...resto }) => <div className={unir("fzs-fila", className)} {...resto}>{children}</div>;

/** Quién es: icono del sistema, nombre (que puede abrir su ficha) y una línea de apoyo. */
export function Quien({ sistema, Icono, nombre, sub, extra, onAbrir, titulo }) {
  return (
    <div className="fzs-quien">
      {sistema ? <MarcaSistema sistema={sistema} lado={28} /> : Icono ? <i className="fzd-ico"><Icono size={15} strokeWidth={1.75} /></i> : null}
      <div>
        <div className="fzs-nombre">{onAbrir ? <button type="button" onClick={onAbrir} title={titulo}>{nombre}</button> : <b>{nombre}</b>}{extra}</div>
        {sub && <small>{sub}</small>}
      </div>
    </div>
  );
}

/** Cómo va algo: punto y texto. Tonos: bien, ojo, mal, azul o nada. */
export const Etiqueta = ({ tono, children, title }) => <span className={`fzs-eti fzs-e-${tono || "nada"}`} title={title}>{children}</span>;
export const Aviso = ({ tono = "bien", children }) => (children ? <div className={`fzs-aviso fzs-a-${tono}`} role={tono === "mal" ? "alert" : "status"}>{children}</div> : null);
export const Vacio = ({ Icono, children }) => <div className="fzs-vacio">{Icono && <i className="fzd-ico"><Icono size={16} strokeWidth={1.75} /></i>}<span>{children}</span></div>;

/** Botón o enlace. «tipo»: pri (azul), suave (borde), bien, mal, ico (solo icono: lleva «title»). */
export function Boton({ tipo = "suave", Icono, children, href, className, ...resto }) {
  const c = unir("fzs-b", `fzs-b-${tipo}`, !children && "fzs-b-ico", className);
  const dentro = <>{Icono && <Icono size={15} strokeWidth={1.75} aria-hidden="true" />}{children}</>;
  if (href) return <a className={c} href={href} aria-label={children ? undefined : resto.title} {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})} {...resto}>{dentro}</a>;
  return <button type="button" className={c} aria-label={children ? undefined : resto.title} {...resto}>{dentro}</button>;
}
