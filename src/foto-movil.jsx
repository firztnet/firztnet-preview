// Hacer con el móvil la foto de un producto: el punto de venta enseña un QR que abre /foto/<llave>.
// La llave solo vale para la foto de ese producto y caduca a los 15 minutos.
import React, { useEffect, useState } from "react";
import "./pedir.css";

const API_BASE = import.meta.env.VITE_API_BASE || "https://firztnet-backend-production.up.railway.app/api";
const llave = () => window.location.pathname.split("/")[2] || "";
const ruta = () => `${API_BASE}/central/pos/entrada/pedidos/foto-movil/${encodeURIComponent(llave())}`;

// Las fotos del móvil pesan varios megas: se reducen aquí mismo antes de enviarlas
async function reducir(archivo) {
  const url = URL.createObjectURL(archivo);
  try {
    const img = await new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => mal(new Error("No se puede leer esa foto. Prueba a hacerla otra vez.")); i.src = url; });
    const k = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const x = c.getContext("2d");
    x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((ok, mal) => c.toBlob((b) => (b ? ok(b) : mal(new Error("No se pudo preparar la foto"))), "image/jpeg", 0.88));
  } finally { URL.revokeObjectURL(url); }
}

export default function FotoMovil() {
  const [producto, setProducto] = useState(null);
  const [error, setError] = useState("");
  const [foto, setFoto] = useState(null);
  const [estado, setEstado] = useState("");   // "" | enviando | hecho
  useEffect(() => {
    document.title = "Foto del producto";
    fetch(ruta()).then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error); setProducto(j.producto); })
      .catch((e) => setError(e.message || "No hay conexión"));
  }, []);
  const elegir = async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    setError("");
    try { const b = await reducir(f); if (foto) URL.revokeObjectURL(foto.url); setFoto({ b, url: URL.createObjectURL(b) }); } catch (x) { setError(x.message); }
  };
  const enviar = async () => {
    setEstado("enviando"); setError("");
    try {
      const r = await fetch(ruta(), { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: foto.b });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "No se pudo enviar");
      setEstado("hecho");
    } catch (x) { setError(x.message || "No hay conexión"); setEstado(""); }
  };
  if (!producto) return <div className="pd"><div className="pd-foto">{error ? <><div style={{ fontSize: 54 }}>⌛</div><h2>No se puede abrir</h2><p>{error}</p></> : <p>Abriendo…</p>}</div></div>;
  if (estado === "hecho") return <div className="pd"><div className="pd-foto"><div className="marco"><img src={foto.url} alt="" /></div><h2>✅ Foto enviada</h2><p>Ya aparece en el ordenador de la tienda. Puedes cerrar esta página.</p></div></div>;
  return (
    <div className="pd"><div className="pd-foto">
      <p style={{ margin: 0 }}>Foto para la web de</p>
      <h2>{producto}</h2>
      <div className="marco">{foto ? <img src={foto.url} alt="Vista previa" /> : "📷"}</div>
      {!foto && <p>Ponlo sobre algo claro, con luz, y que se vea entero de frente.</p>}
      {error && <div className="pd-err">{error}</div>}
      {foto && <button className="pd-boton" onClick={enviar} disabled={estado === "enviando"}>{estado === "enviando" ? "Enviando…" : "Usar esta foto"}</button>}
      <label className={`pd-boton${foto ? " sec" : ""}`}>{foto ? "Repetirla" : "Hacer la foto"}<input type="file" accept="image/*" capture="environment" onChange={elegir} hidden /></label>
    </div></div>
  );
}
