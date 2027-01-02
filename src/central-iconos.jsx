// Firztnet Central · El icono y el color de cada sistema, los mismos en el inicio y en Paneles.
// Cada sistema tiene su color y no se repite: si cambia, se cambia aquí.
import React from "react";
import {
  ChartColumnIncreasing, Globe, GraduationCap, Hexagon, PaintRoller, Plane, Recycle, Scissors, ShoppingCart, Smartphone, SquareParking, Truck, UtensilsCrossed, Wrench,
} from "lucide-react";

export const SISTEMAS = {
  peluquerias: { Icono: Scissors, c1: "#D946EF", c2: "#86198F" },
  hosteleria: { Icono: UtensilsCrossed, c1: "#F59E0B", c2: "#B45309" },
  talleres: { Icono: Wrench, c1: "#2563EB", c2: "#1E3A8A" },
  parking: { Icono: SquareParking, c1: "#FACC15", c2: "#CA8A04" },
  viajes: { Icono: Plane, c1: "#FF8063", c2: "#E2563B" },
  reformas: { Icono: PaintRoller, c1: "#14B8A6", c2: "#0F766E" },
  logistica: { Icono: Truck, c1: "#8B5CF6", c2: "#5B21B6" },
  reciclaje: { Icono: Recycle, c1: "#84CC16", c2: "#4D7C0F" },
  finanzas: { Icono: ChartColumnIncreasing, c1: "#10B981", c2: "#047857" },
  campus: { Icono: GraduationCap, c1: "#F43F5E", c2: "#9F1239" },
  pos: { Icono: ShoppingCart, c1: "#64748B", c2: "#334155" },
  reparaciones: { Icono: Smartphone, c1: "#64748B", c2: "#334155" },
  central: { Icono: Hexagon, c1: "#475569", c2: "#0F172A" },
};
const OTRO = { Icono: Globe, c1: "#94A3B8", c2: "#64748B" };

/** El cuadradito de color con el icono del sistema. */
export function MarcaSistema({ sistema, lado = 22 }) {
  const { Icono, c2 } = SISTEMAS[sistema] || OTRO;
  return <span className="fzq-marca-sis" style={{ background: c2, width: lado, height: lado }} aria-hidden="true"><Icono size={Math.round(lado * 0.6)} strokeWidth={2} /></span>;
}
