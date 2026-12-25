// Buscador de la web de pedidos. Todo ocurre en el móvil del vecino (nada viaja a ningún sitio): por eso responde al instante.
// Perdona tildes, faltas («serbesa», «sumo»), palabras pegadas («cocacola»), el orden y el nombre que se le da en cada país
// («papas», «jugo», «frejol»). A igual parecido, sale antes lo que más se vende: los productos ya vienen en ese orden.

export const plano = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

// Cómo suena: b/v, z/c/s, ll/y, g/j, qu/k y la h muda se escriben igual
const suena = (w) => w.replace(/h(?!$)/g, (m, i) => (w[i - 1] === "c" || w[i - 1] === "s" ? "h" : "")).replace(/ch|sh/g, "x").replace(/v/g, "b").replace(/z/g, "s").replace(/c(?=[ei])/g, "s")
  .replace(/qu(?=[ei])/g, "k").replace(/[cq]/g, "k").replace(/ll/g, "y").replace(/g(?=[ei])/g, "j").replace(/w/g, "u").replace(/([^r])\1+/g, "$1");
const raiz = (w) => (w.length > 4 && w.endsWith("es") ? w.slice(0, -2) : w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w);

// Cada grupo es lo mismo dicho de otra manera
const IGUALES = [
  ["patata", "papa"], ["zumo", "jugo", "nectar"], ["refresco", "gaseosa", "soda"], ["cerveza", "birra", "chela"],
  ["alubia", "frijol", "frejol", "judia", "caraota", "habichuela", "poroto"], ["champu", "shampoo", "champoo"], ["platano", "banana", "guineo"],
  ["aguacate", "palta"], ["maiz", "choclo", "elote", "mazorca"], ["lejia", "cloro"], ["mantequilla", "manteca", "margarina"], ["whisky", "whiskey", "guiski"],
  ["tomate", "jitomate"], ["melocoton", "durazno"], ["cacahuete", "mani", "cacahuate"], ["pimiento", "aji", "chile"], ["bollo", "bolleria"],
  ["compresa", "toalla"], ["yuca", "mandioca"], ["bacon", "beicon", "panceta", "tocineta"],
  ["salchicha", "frankfurt", "perrito"], ["detergente", "jabon"], ["chuche", "golosina", "caramelo", "gominola"], ["palomita", "canguil", "crispeta", "popcorn"],
  ["guisante", "arveja"], ["remolacha", "betarraga"], ["fregasuelo", "limpiasuelo"],
].map((g) => g.map((w) => suena(raiz(plano(w)))));
// Lo que se pide por su nombre general y en la tienda está por la marca. Solo en ese sentido: quien busca «Coronita» no quiere ver Mahou
const MARCAS = Object.fromEntries(Object.entries({
  cerveza: "mahou coronita corona heineken estrella cruzcampo aguila budweiser polar presidente amstel ambar", refresco: "coca cocacola fanta pepsi sprite 7up aquarius nestea kas schweppes",
  galleta: "oreo principe chiquilin tostarica digestive", pañal: "dodot huggies", compresa: "evax ausonia", detergente: "ariel skip dixan colon", yogur: "danone activia yoplait",
  patata: "lays ruffles pringles", energetica: "monster redbull burn eneryeti", whisky: "ballantines jb dyc chivas dewars", ron: "bacardi brugal barcelo negrita cacique",
  ginebra: "beefeater larios seagrams", vodka: "absolut smirnoff eristoff", agua: "bezoya lanjaron solan cabreiroa evian", papel: "scottex", bollo: "donut donettes bollycao", chicle: "orbit trident",
}).map(([k, v]) => [suena(raiz(plano(k))), v.split(" ").map((w) => suena(raiz(w)))]));
const VACIAS = new Set(["de", "del", "la", "el", "los", "las", "con", "y", "a", "al", "en", "un", "una", "para", "por"]);

export function prepararBuscador(productos) {
  return productos.map((prod, i) => {
    const n = plano(prod.n), palabras = n.split(" ").filter(Boolean);
    return { prod, i, palabras, sonido: palabras.map((w) => suena(raiz(w))), junto: suena(n.replace(/ /g, "")), cat: plano(prod.c).split(" ").filter((w) => w && !VACIAS.has(w)).map((w) => suena(raiz(w))) };
  });
}

// Letras de diferencia (cambiar, quitar, poner o cruzar una), sin pasar de «tope»
function distancia(a, b, tope) {
  if (Math.abs(a.length - b.length) > tope) return tope + 1;
  let antes2 = [], antes = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const fila = [i]; let min = i;
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(antes[j] + 1, fila[j - 1] + 1, antes[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, antes2[j - 2] + 1);
      fila[j] = v; if (v < min) min = v;
    }
    if (min > tope) return tope + 1;
    antes2 = antes; antes = fila;
  }
  return antes[b.length];
}

function puntosPalabra(x, p) {
  let mejor = 0;
  for (let k = 0; k < x.palabras.length; k++) {
    const w = x.palabras[k], s = x.sonido[k], primera = k === 0 ? 8 : 0;
    let v = 0;
    if (w === p.w) v = 100; else if (s === p.s) v = 94;
    else if (w.startsWith(p.w)) v = 82; else if (p.s.length > 1 && p.s.length >= p.w.length - 2 && s.startsWith(p.s)) v = 74;
    else if (p.w.length > 2 && w.includes(p.w)) v = 40;
    if (v && v + primera > mejor) mejor = v + primera;
  }
  if (mejor < 60 && p.s.length > 3 && x.junto.includes(p.s)) mejor = x.junto.startsWith(p.s) ? 88 : 60;
  const igual = p.iguales.length && (x.sonido.some((s) => p.iguales.includes(s)) || x.cat.some((c) => p.iguales.includes(c)));
  if (mejor < 50 && igual) mejor = 51;
  if (mejor < 50 && p.s.length > 2 && x.cat.some((c) => c === p.s || c.startsWith(p.s))) mejor = 50;
  // Lo más vendido va delante aunque el nombre no lo diga: quien busca «cerveza» suele querer la Mahou de siempre
  if (x.prod.t && mejor >= 50) mejor += mejor === 51 ? 65 : 50;
  return mejor;
}

function puntosParecido(x, p) {
  const tope = p.s.length > 7 ? 2 : p.s.length > 3 ? 1 : 0;
  if (!tope) return 0;
  let mejor = 0;
  for (const s of x.sonido) {
    if (s.length < 3) continue;
    let d = distancia(p.s, s, tope);
    if (d > tope && s.length > p.s.length) d = distancia(p.s, s.slice(0, p.s.length), tope);     // aún está escribiendo
    if (d <= tope) mejor = Math.max(mejor, 36 - d * 8);
  }
  if (!mejor && p.s.length > 5 && distancia(p.s, x.junto, tope) <= tope) mejor = 30;
  return mejor;
}

function otros(s) {
  const grupo = new Set([s, ...IGUALES.filter((g) => g.includes(s)).flat()]);
  for (const g of [...grupo]) (MARCAS[g] || []).forEach((m) => grupo.add(m));
  grupo.delete(s);
  return [...grupo];
}

/** { lista, parecidos }: parecidos = no había nada exacto y se enseña lo más próximo. */
export function buscarProductos(indice, texto) {
  let palabras = plano(texto).split(" ").filter(Boolean);
  if (palabras.length > 1) { const utiles = palabras.filter((w) => !VACIAS.has(w)); if (utiles.length) palabras = utiles; }
  if (!palabras.length) return { lista: [], parecidos: false };
  const ps = palabras.map((w) => { const s = suena(raiz(w)); return { w, s, iguales: otros(s) }; });
  const mirar = (puntuar, todas) => {
    const salen = [];
    for (const x of indice) {
      let total = 0, van = 0;
      for (const p of ps) { const v = puntuar(x, p); if (v) { total += v; van += 1; } else if (todas) { total = 0; break; } }
      if (total) salen.push({ x, van, v: total / ps.length - Math.min(x.i, 3000) / 100 });
    }
    return salen;
  };
  const ordenar = (l) => l.sort((a, b) => b.van - a.van || b.v - a.v).map((r) => r.x.prod);
  const buenos = mirar(puntosPalabra, true);
  if (buenos.some((r) => r.v > 20)) return { lista: ordenar(buenos), parecidos: false };
  const conFalta = (x, p) => puntosPalabra(x, p) || puntosParecido(x, p);
  const casi = mirar(conFalta, true);
  if (casi.length) return { lista: ordenar(casi), parecidos: true };
  return { lista: ps.length > 1 ? ordenar(mirar(conFalta, false)).slice(0, 40) : [], parecidos: true };
}
