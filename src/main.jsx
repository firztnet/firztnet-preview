import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import MiTienda, { esMiTienda } from './mi-tienda.jsx'
import Mudanza, { destinoEnCentral, esDireccionAntigua, esPortada } from './mudanza.jsx'

// Direcciones antiguas del panel: la portada enseña «Nos hemos mudado» con el QR; cualquier otro
// enlace (seguimiento, presupuesto, etiquetas QR ya impresas…) va directo a la misma página en Central.
const antigua = esDireccionAntigua()
if (antigua && !esPortada() && !esMiTienda()) window.location.replace(destinoEnCentral())

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {esMiTienda() ? <MiTienda /> : antigua ? (esPortada() ? <Mudanza /> : null) : <App />}
  </StrictMode>,
)
