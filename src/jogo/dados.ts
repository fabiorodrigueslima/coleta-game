// Dados compartilhados do Coleta Game (objetos, lixeiras, mensagens e cores)
import { ImageSourcePropType } from "react-native";

// As lixeiras do jogo
export type Lixeira = "papel" | "plastico" | "metal" | "vidro" | "comum";

// Cada objeto do jogo
export type Item = {
  nome: string;
  emoji: string;
  imagem: ImageSourcePropType; // desenho do objeto
  lixeira: Lixeira; // a lixeira certa
  explicacao: string; // mensagem que aparece depois
};

export const ITENS: Item[] = [
  // Plástico
  { nome: "Garrafa PET", emoji: "🧴", imagem: require("../../assets/images/jogo/garrafa_pet.png"), lixeira: "plastico", explicacao: "Garrafa PET é plástico. Vai na lixeira vermelha." },
  { nome: "Sacola plástica", emoji: "🛍️", imagem: require("../../assets/images/jogo/sacola.png"), lixeira: "plastico", explicacao: "Sacola plástica vai na lixeira vermelha." },
  { nome: "Copo plástico limpo", emoji: "🥤", imagem: require("../../assets/images/jogo/copo_plastico.png"), lixeira: "plastico", explicacao: "Copo plástico limpo é reciclável. Lixeira vermelha." },
  // Papel
  { nome: "Caixa de papelão", emoji: "📦", imagem: require("../../assets/images/jogo/caixa_papelao.png"), lixeira: "papel", explicacao: "Papelão limpo e seco é papel. Vai na lixeira azul." },
  { nome: "Jornal", emoji: "📰", imagem: require("../../assets/images/jogo/jornal.png"), lixeira: "papel", explicacao: "Jornal é papel. Vai na lixeira azul." },
  { nome: "Caderno usado", emoji: "📓", imagem: require("../../assets/images/jogo/caderno.png"), lixeira: "papel", explicacao: "Caderno usado é papel. Vai na lixeira azul." },
  // Metal
  { nome: "Lata de refrigerante", emoji: "🥤", imagem: require("../../assets/images/jogo/lata_refrigerante.png"), lixeira: "metal", explicacao: "Lata de refrigerante é de alumínio, que é metal. Vai na lixeira amarela." },
  { nome: "Lata de extrato de tomate", emoji: "🥫", imagem: require("../../assets/images/jogo/lata_extrato.png"), lixeira: "metal", explicacao: "Lata de conserva é metal. Lave e coloque na lixeira amarela." },
  { nome: "Panela velha de alumínio", emoji: "🍳", imagem: require("../../assets/images/jogo/panela.png"), lixeira: "metal", explicacao: "Panela de alumínio é metal. Lixeira amarela." },
  // Vidro
  { nome: "Pote de vidro", emoji: "🫙", imagem: require("../../assets/images/jogo/pote_vidro.png"), lixeira: "vidro", explicacao: "Pote de vidro limpo vai na lixeira verde." },
  { nome: "Garrafa de vidro", emoji: "🍾", imagem: require("../../assets/images/jogo/garrafa_vidro.png"), lixeira: "vidro", explicacao: "Garrafa de vidro vai na lixeira verde." },
  // Pegadinhas: parecem recicláveis, mas não são
  { nome: "Caixa de pizza engordurada", emoji: "🍕", imagem: require("../../assets/images/jogo/caixa_pizza.png"), lixeira: "comum", explicacao: "Pegadinha! Papelão com gordura não é reciclável: a gordura estraga o papel." },
  { nome: "Papel higiênico usado", emoji: "🧻", imagem: require("../../assets/images/jogo/papel_higienico.png"), lixeira: "comum", explicacao: "Pegadinha! Papel higiênico usado não é reciclável." },
  { nome: "Espelho", emoji: "🪞", imagem: require("../../assets/images/jogo/espelho.png"), lixeira: "comum", explicacao: "Pegadinha! Espelho não se recicla junto com o vidro comum." },
  { nome: "Esponja de cozinha", emoji: "🧽", imagem: require("../../assets/images/jogo/esponja.png"), lixeira: "comum", explicacao: "Pegadinha! Esponja de cozinha usada não é reciclável." },
  { nome: "Xícara de cerâmica", emoji: "☕", imagem: require("../../assets/images/jogo/xicara.png"), lixeira: "comum", explicacao: "Pegadinha! Cerâmica parece vidro, mas não é reciclada junto com ele." },
  { nome: "Foto revelada", emoji: "🖼️", imagem: require("../../assets/images/jogo/foto.png"), lixeira: "comum", explicacao: "Pegadinha! Foto revelada tem produtos químicos e não vai no papel." },
];

export const LIXEIRAS: { tipo: Lixeira; nome: string; cor: string }[] = [
  { tipo: "papel", nome: "Papel", cor: "#1e6fd9" },
  { tipo: "plastico", nome: "Plástico", cor: "#d92b2b" },
  { tipo: "metal", nome: "Metal", cor: "#e6b800" },
  { tipo: "vidro", nome: "Vidro", cor: "#1f9d55" },
  { tipo: "comum", nome: "Lixo comum", cor: "#7a7a7a" },
];

// Mensagens educativas (uma aparece antes de cada partida)
export const MENSAGENS: string[] = [
  "Separar o lixo em casa ajuda as cooperativas de reciclagem a trabalhar com mais segurança.",
  "Lave e seque as embalagens antes de separar. Material sujo pode estragar os outros recicláveis.",
  "O vidro pode ser reciclado muitas e muitas vezes, sem perder a qualidade.",
  "Reciclar latas de alumínio economiza energia e matéria-prima.",
  "Papel engordurado e papel higiênico usado não são recicláveis. Eles vão no lixo comum.",
  "A coleta seletiva gera trabalho e renda para muitas famílias.",
  "Restos de comida não vão junto com os recicláveis. Separe sempre o lixo seco do lixo úmido.",
  "Cada embalagem separada do jeito certo é menos lixo indo para o aterro.",
];

export function sortearMensagem(): string {
  return MENSAGENS[Math.floor(Math.random() * MENSAGENS.length)];
}

// Mistura uma lista (serve para objetos e para posições do mapa)
export function embaralhar<T>(lista: T[]): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

// Mapa do bairro (o mesmo do jogo 2D)
// C = casa   A = árvore   R = rua   S = calçada   G = grama da praça
export const BAIRRO = [
  "CCSRRSCC",
  "CCSRRSCC",
  "SSSRRSSS",
  "RRRRRRRR",
  "RRRRRRRR",
  "SSSRRSGG",
  "CCSRRSGA",
  "CCSRRSAG",
];

// Cores da Cooperativa Ecolimpo (azul, verde e preto)
// Cores tiradas da logo oficial.
export const CORES = {
  azul: "#0E52B3", // azul da logo
  verde: "#A9CF46", // verde da folhinha da logo
  preto: "#1B1B1B",
  fundo: "#F3F8F5", // um branco bem clarinho, puxado para o verde
  branco: "#FFFFFF",
};

