// Contas da cooperativa: quanto pesa cada objeto e quanto a cooperativa recebe por quilo.
import { Item, Lixeira } from "./dados";

// ⚠️ VALORES DE EXEMPLO ⚠️
// Troque pelos preços reais que a Ecolimpo recebe por quilo (em reais).
export const PRECO_POR_KG: Record<Exclude<Lixeira, "comum">, number> = {
  papel: 0.6,
  plastico: 1.8,
  metal: 4.0,
  vidro: 0.15,
};

// Peso aproximado de cada objeto (em quilos)
const PESO_KG: Record<string, number> = {
  "Garrafa PET": 0.05,
  "Sacola plástica": 0.01,
  "Copo plástico limpo": 0.005,
  "Caixa de papelão": 0.3,
  Jornal: 0.2,
  "Caderno usado": 0.25,
  "Lata de refrigerante": 0.015,
  "Lata de extrato de tomate": 0.05,
  "Panela velha de alumínio": 0.5,
  "Pote de vidro": 0.25,
  "Garrafa de vidro": 0.5,
};

// Para a conta do "imagine se...": quantas famílias e quantas semanas no mês
export const FAMILIAS = 1000;
export const SEMANAS_NO_MES = 4;

export const MATERIAIS: { tipo: Exclude<Lixeira, "comum">; nome: string; cor: string; emoji: string }[] = [
  { tipo: "papel", nome: "Papel", cor: "#1e6fd9", emoji: "📦" },
  { tipo: "plastico", nome: "Plástico", cor: "#d92b2b", emoji: "🧴" },
  { tipo: "metal", nome: "Metal", cor: "#e6b800", emoji: "🥫" },
  { tipo: "vidro", nome: "Vidro", cor: "#1f9d55", emoji: "🫙" },
];

export function pesoDe(item: Item) {
  return PESO_KG[item.nome] ?? 0.1;
}

// Soma o peso e o valor de cada material que a criança separou certo
export function calcularGanho(separados: Item[]) {
  const porMaterial = MATERIAIS.map((m) => {
    const itens = separados.filter((i) => i.lixeira === m.tipo);
    const kg = itens.reduce((soma, i) => soma + pesoDe(i), 0);
    return { ...m, quantidade: itens.length, kg, valor: kg * PRECO_POR_KG[m.tipo] };
  });
  const kg = porMaterial.reduce((s, m) => s + m.kg, 0);
  const valor = porMaterial.reduce((s, m) => s + m.valor, 0);
  return { porMaterial, kg, valor, valorNoMes: valor * FAMILIAS * SEMANAS_NO_MES };
}

// 1234.5 -> "R$ 1.234,50"
export function reais(v: number) {
  const [inteiro, centavos] = v.toFixed(2).split(".");
  return "R$ " + inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "," + centavos;
}

// 1.25 -> "1,25 kg" | 0.08 -> "80 g"
export function peso(kg: number) {
  if (kg < 1) return Math.round(kg * 1000) + " g";
  return kg.toFixed(2).replace(".", ",") + " kg";
}
