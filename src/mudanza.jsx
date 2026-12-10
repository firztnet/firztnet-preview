// Direcciones antiguas del panel (11/12/2026): reparaciones.firztnet.es y firztnet-preview.vercel.app.
// · Portada → pantalla «Nos hemos mudado» con el QR y el botón para ir a Central.
// · Cualquier otro enlace (seguimiento, presupuesto, etiquetas QR…) → directo a la misma página en Central.
import React from "react";
import "./mudanza.css";

export const CENTRAL_URL = "https://central.firztnet.es";
const DIRECCIONES_ANTIGUAS = ["reparaciones.firztnet.es", "firztnet-preview.vercel.app"];

export const esDireccionAntigua = (host = window.location.hostname) => DIRECCIONES_ANTIGUAS.includes(host);
export const esPortada = (path = window.location.pathname) => path === "/" || path === "" || path === "/index.html";
export const destinoEnCentral = (loc = window.location) => `${CENTRAL_URL}${loc.pathname}${loc.search}${loc.hash}`;

export default function Mudanza() {
  const antigua = window.location.hostname;
  return (
    <div className="fz-mud">
      <div className="fz-mud-luces" aria-hidden="true"><span /><span /><span /></div>
      <main className="fz-mud-caja">
        <div className="fz-mud-marca"><span>F</span>Firztnet <b>Central</b></div>
        <h1>Nos hemos mudado</h1>
        <p className="fz-mud-texto">
          <s>{antigua}</s> ahora es <b>central.firztnet.es</b>. Es el mismo panel, con tu usuario y tus datos de siempre.
        </p>
        <div className="fz-mud-cuerpo">
          <figure className="fz-mud-qr">
            <img src="/qr-central.svg" alt="Código QR para abrir central.firztnet.es" width="220" height="220" />
            <figcaption>Escanéalo con el móvil</figcaption>
          </figure>
          <div className="fz-mud-pasos">
            <a className="fz-mud-boton" href={`${CENTRAL_URL}/`}>Ir a Firztnet Central →</a>
            <ol>
              <li>Entra con tu usuario y contraseña de siempre.</li>
              <li>Guarda <b>central.firztnet.es</b> en tus marcadores (y borra el antiguo).</li>
              <li>Las etiquetas y los enlaces que ya diste a tus clientes siguen funcionando.</li>
            </ol>
          </div>
        </div>
      </main>
    </div>
  );
}
