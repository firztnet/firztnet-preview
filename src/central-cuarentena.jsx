// Firztnet Central · Listas en cuarentena (enero de 2027). Sale en el inicio solo cuando hay alguna.
// Si un sistema manda una lista vacía, con muchas bajas de golpe o con fichas sin nombre, Central no cambia nada
// hasta que tú decides. Si después llega una lista buena, el aviso se quita solo.
import React, { useCallback, useEffect, useState } from "react";

const hora = (iso) => new Date(iso).toLocaleString("es-ES", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

export default function ListasEnCuarentena({ apiGet, apiPost }) {
  const [listas, setListas] = useState([]);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  const cargar = useCallback(() => apiGet("/central/cuarentena").then(setListas).catch(() => {}), [apiGet]);
  useEffect(() => { cargar(); const t = setInterval(cargar, 120000); return () => clearInterval(t); }, [cargar]);

  async function decidir(c, decision) {
    if (decision === "aceptar") {
      const bajas = c.se_van.length ? `Pasarán a «baja» ${c.se_van.length} cliente(s):\n${c.se_van.map((x) => x.nombre).join(", ")}` : "No se da de baja a nadie.";
      if (!window.confirm(`¿Aceptar la lista de ${c.nombre}?\n\n${bajas}\n\nAcéptala solo si sabes que es así.`)) return;
    }
    setEnviando(true);
    try { setListas(await apiPost(`/central/cuarentena/${c.id}`, { decision, huella: c.huella })); setError(""); } catch (e) { setError(e.message); cargar(); }
    setEnviando(false);
  }

  if (!listas.length) return null;
  return (
    <section className="fz-c-pieza fz-c-vidrio fz-cua" aria-label="Listas en cuarentena">
      <h3>🛑 Lista en cuarentena</h3>
      {error && <div className="fz-imp-error">{error}</div>}
      {listas.map((c) => (
        <div key={c.id} className="fz-cua-caso">
          <div className="fz-cua-tx">
            <b>{c.nombre}</b> · {c.resumen}.
            {c.se_van.length > 0 && <div>Se irían: {c.se_van.map((x) => x.nombre).join(", ")}</div>}
            {c.sin_nombre.length > 0 && <div>Sin nombre: {c.sin_nombre.join(", ")}</div>}
            <small>
              {c.estado === "rechazada" ? "Rechazada: sigue sin aplicarse. " : "No se ha cambiado nada. "}
              Desde {hora(c.creada)} ha llegado {c.veces} {c.veces === 1 ? "vez" : "veces"}. Se quita sola cuando llegue una lista buena.
            </small>
          </div>
          <div className="fz-cua-bot">
            {c.estado !== "rechazada" && <button type="button" className="fz-c-btn pri" disabled={enviando} onClick={() => decidir(c, "rechazar")}>Rechazar</button>}
            <button type="button" className="fz-c-btn" disabled={enviando} onClick={() => decidir(c, "aceptar")}>Aceptar los cambios</button>
          </div>
        </div>
      ))}
    </section>
  );
}
