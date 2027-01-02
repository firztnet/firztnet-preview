// Comprobación de que no falta nada importante antes de publicar el panel.
// El 13/11/2026 se subió la sección Flota hecha sobre una copia antigua y borró la pantalla
// principal, los temas y Firztnet Central. Vercel la ejecuta antes de compilar (npm run build):
// si falta algo, NO publica y sigue funcionando la versión anterior. GitHub la ejecuta también
// en cada subida y, si falla, te llega un correo.
// Si algún día quitas algo a propósito, quítalo también de esta lista.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');

const OBLIGATORIO = {
  'src/firztnet-panel.jsx': [
    ['function BotonesResenaTarjeta(', 'Reparaciones: pedir reseña y enviar mi tarjeta por WhatsApp'],
    ['function PreciosModulos(', 'Central: precios generales de los módulos extra'],
    ['<PrecioModulo f={f} m={m}', 'Central: precio de cada módulo en la ficha del cliente'],
    ['function ModulosExtra', 'Central: módulos extra (reseñas) en la ficha del cliente'],
    ['inicio-taller', 'Pantalla principal nueva'],
    ['<LanzadorSistemas', 'Central: botón ⊞ para abrir tus sistemas'],
    ['PALETAS', 'Los cuatro temas del panel'],
    ['function AyudaClientesView', 'Central: ayuda a clientes'],
    ['/central/salud', 'Central: estado de los sistemas'],
    ['/central/clientes', 'Central: clientes de tus sistemas'],
    ['function CuadroMandoView', 'Central: cuadro de mando'],
    ['<VentanaCobro', 'Central: ventana para apuntar cobros'],
    ['<PagosEnRevision', 'Central: pagos en revisión'],
    ['<RevisionDocumentos', 'Ajustes: facturas por revisar'],
    ['<AccesoYSeguridad', 'Ajustes: código, sesiones y registro de operaciones'],
    ['<VentanaCodigo', 'El código otra vez en las acciones peligrosas'],
    ['<ClaveWifi', 'Contraseña WiFi a la vista solo al pulsar'],
    ['/central/cobros', 'Central: cobros'],
    ['/central/copias', 'Central: copias de seguridad'],
    ['/central/riesgo', 'Central: clientes en riesgo'],
    ['function FlotaView', 'Flota'],
    ['<PuntoVentaPanel', 'Central: punto de venta (tiendas)'],
    ['const MENU_GRUPOS', 'Menú por apartados'],
    ['["reparaciones", ', 'Menú: pestaña «reparaciones»'],
    ['["solicitudes", ', 'Menú: pestaña «solicitudes»'],
    ['["garantias", ', 'Menú: pestaña «garantias»'],
    ['["clientes", ', 'Menú: pestaña «clientes»'],
    ['["mantenimientos", ', 'Menú: pestaña «mantenimientos»'],
    ['["recordatorios", ', 'Menú: pestaña «recordatorios»'],
    ['["inventario", ', 'Menú: pestaña «inventario»'],
    ['["rma", ', 'Menú: pestaña «rma»'],
    ['["reportes", ', 'Menú: pestaña «reportes»'],
    ['["rendimiento", ', 'Menú: pestaña «rendimiento»'],
    ['["rentabilidad", ', 'Menú: pestaña «rentabilidad»'],
    ['["plantillas", ', 'Menú: pestaña «plantillas»'],
    ['["conocimiento", ', 'Menú: pestaña «conocimiento»'],
    ['["caja", ', 'Menú: pestaña «caja»'],
    ['["flota", ', 'Menú: pestaña «flota»'],
    ['["ajustes", ', 'Menú: pestaña «ajustes»'],
    ['["cuadro", ', 'Menú: pestaña «cuadro»'],
    ['["cobros", ', 'Menú: pestaña «cobros»'],
    ['["ventas", ', 'Menú: pestaña «ventas»'],
    ['["clientes-sistemas", ', 'Menú: pestaña «clientes-sistemas»'],
    ['["riesgo", ', 'Menú: pestaña «riesgo»'],
    ['["punto-venta", ', 'Menú: pestaña «punto-venta»'],
    ['["ayuda", ', 'Menú: pestaña «ayuda»'],
    ['["estado-sistemas", ', 'Menú: pestaña «estado-sistemas»'],
    ['["mesa", ', 'Menú: pestaña «mesa» (Mis sistemas)'],
    ['["visitas-web", ', 'Menú: pestaña «visitas-web»'],
    ['["informes-mensuales", ', 'Menú: pestaña «informes-mensuales»'],
    ['["central", ', 'Menú: inicio de Central'],
    ['import CentralInicio', 'Central: pantalla de inicio'],
    ['const MENU_CENTRAL', 'Central: opciones del menú'],
    ['<MenuCentral', 'Central: menú lateral'],
    ['fzq-cabeza', 'Central: cabecera'],
    ['["suspensiones", ', 'Menú: suspensiones'],
    ['import SuspensionesView', 'Central: suspensiones'],
    ['/central/cobros/todos', 'Central: Cobros con todos los clientes y su ficha'],
    ['/central/ingresos', 'Central: Ingresos por sección y por cliente'],
    ['function SemaforoPagina', 'Central: pantalla completa del semáforo de sistemas'],
    ['PAGINAS_BARRA', 'Central: pantallas completas de los botones de la barra'],
    ['fz-desp-cuenta', 'Central: menú de tu cuenta (mosaico)'],
  ],
  'src/inicio-taller.jsx': [['export', 'Pantalla principal nueva']],
  'src/central-inicio.jsx': [['export default function CentralInicio', 'Central: pantalla de inicio'], ['/central/cobros', 'Central: inicio con los cobros']],
  'src/central-cuarentena.jsx': [['/central/cuarentena', 'Central: listas en cuarentena']],
  'src/central-impagos.jsx': [['Parar todas las suspensiones', 'Central: parar las suspensiones'], ['max_dia', 'Central: máximo de suspensiones al día']],
  'src/central-suspensiones.jsx': [['/central/suspensiones', 'Central: suspensiones']],
  'src/central-mesa.jsx': [['https://sistemas.firztnet.es/', 'Central: la mesa de sistemas dentro de Central']],
  'src/mudanza.jsx': [['CENTRAL_URL', 'Direcciones antiguas: pantalla «Nos hemos mudado»']],
  'src/central-punto-venta.jsx': [['Crear tienda y ver su código', 'Punto de venta: dar de alta tiendas'], ['/pago`', 'Punto de venta: apuntar pagos'], ['Subir y firmar', 'Punto de venta: actualizaciones']],
  'src/central-clientes.jsx': [['fz-cl-extra', 'Clientes: etiqueta de módulos extra (reseñas)'], ['title="Tiene activada la tarjeta digital">Tarjeta', 'Clientes: etiqueta de la tarjeta digital'], ['fz-cl-panel', 'Central: pantalla de clientes'], ['clientes-taller', 'Central: clientes del taller en el tablero']],
  'src/central-lanzador.jsx': [['SISTEMAS_LANZADOR', 'Central: lanzador de sistemas'], ['FINANZAS_LANZADOR', 'Central: Finanzas en el lanzador de sistemas'], ['https://talleres.firztnet.es/', 'Central: Talleres en el lanzador de sistemas'], ['https://viajes.firztnet.es/', 'Central: Viajes en el lanzador de sistemas']],
  'src/main.jsx': [['esDireccionAntigua', 'Direcciones antiguas: desvío a Central']],
  'src/central-menu.jsx': [['export default function MenuCentral', 'Central: menú lateral']],
  'src/central-premium.css': [['.fzq-nav', 'Central: estilo del menú lateral'], ['.fzq-cabeza', 'Central: estilo de la cabecera'], ['.fzq-inicio', 'Central: estilo de la pantalla de inicio']],
  'src/central.css': [['fz-c-vidrio', 'Central: estilo de las pantallas']],
};

const faltas = [];
for (const [archivo, trozos] of Object.entries(OBLIGATORIO)) {
  const ruta = join(raiz, archivo);
  if (!existsSync(ruta)) { faltas.push(`Falta el archivo ${archivo}`); continue; }
  const texto = readFileSync(ruta, 'utf8');
  for (const [trozo, queEs] of trozos) if (!texto.includes(trozo)) faltas.push(`${archivo}: falta «${trozo}» (${queEs})`);
}

if (faltas.length) {
  console.error('NO SE PUBLICA: a esta versión del panel le faltan partes importantes.');
  console.error('¿Se ha subido una copia antigua? Descarga la última versión de GitHub y vuelve a hacer el cambio.\n');
  for (const f of faltas) console.error(' - ' + f);
  process.exit(1);
}
console.log('Comprobación correcta: pantalla principal, temas, Central y Flota están en su sitio.');
