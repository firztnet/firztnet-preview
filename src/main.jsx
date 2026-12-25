import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { esMiTienda } from './mi-tienda.jsx'
import Mudanza, { destinoEnCentral, esDireccionAntigua, esPortada } from './mudanza.jsx'

// Cada página se descarga por separado: el vecino que abre la web de pedidos no se baja el panel entero.
const App = lazy(() => import('./App.jsx'))
const MiTienda = lazy(() => import('./mi-tienda.jsx'))
const Pedir = lazy(() => import('./pedir.jsx'))
const FotoMovil = lazy(() => import('./foto-movil.jsx'))
const Reparto = lazy(() => import('./reparto.jsx'))
const esPedir = (path = window.location.pathname) => /^\/pedir\/[a-z0-9-]+\/?$/i.test(path)
const esReparto = (path = window.location.pathname) => path.replace(/\/+$/, '') === '/reparto'
// Páginas públicas sin login: «Ventas en el móvil» del titular, la web de pedidos de cada tienda y la app de reparto.
const esFoto = (path = window.location.pathname) => path.startsWith('/foto/')

const publica = esMiTienda() ? <MiTienda /> : esFoto() ? <FotoMovil /> : esPedir() ? <Pedir /> : esReparto() ? <Reparto /> : null

// Direcciones antiguas del panel: la portada enseña «Nos hemos mudado» con el QR; cualquier otro
// enlace (seguimiento, presupuesto, etiquetas QR ya impresas…) va directo a la misma página en Central.
const antigua = esDireccionAntigua()
if (antigua && !esPortada() && !publica) window.location.replace(destinoEnCentral())

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Suspense fallback={null}>
      {publica || (antigua ? (esPortada() ? <Mudanza /> : null) : <App />)}
    </Suspense>
  </StrictMode>,
)
