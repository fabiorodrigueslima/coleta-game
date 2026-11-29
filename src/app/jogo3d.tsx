import "../jogo/correcao-celular"; // precisa ser a PRIMEIRA linha: corrige o 3D no celular
import type { ThreeElements } from "@react-three/fiber"; // só para o VS Code entender as tags 3D
import { useAudioPlayer } from "expo-audio";
import { router } from "expo-router";
import { memo, useEffect, useRef, useState } from "react";
import { Image, PanResponder, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { CORES, embaralhar, Item, ITENS, Lixeira, LIXEIRAS, sortearMensagem } from "../jogo/dados";
import TelaCooperativa from "../jogo/TelaCooperativa";

// No computador usa a versão web do 3D; no celular, a versão nativa
// eslint-disable-next-line @typescript-eslint/no-require-imports
const R3F = Platform.OS === "web" ? require("@react-three/fiber") : require("@react-three/fiber/native");
const { Canvas, useFrame } = R3F;

// ===== MEDIDAS DO MUNDO =====
const TAM = 4; // cada pedaço do bairro tem 4 x 4 no mundo 3D
// ===== MAPA DO BAIRRO GRANDE (só do 3D) =====
// C = casa   A = árvore   R = rua   S = calçada   G = grama   E = galpão da Ecolimpo
// Parte de baixo (linhas 6 a 13): onde a criança começa e acha o lixo.
// Parte de cima (linhas 0 a 5): onde fica a cooperativa, para a missão.
const MAPA = [
  "CCSRRSCCEEEE", // 0  galpão da Ecolimpo (dá para entrar!)
  "CCSRRSCCEEEE", // 1
  "SSSRRSSSSSSS", // 2  calçada em frente ao galpão
  "RRRRRRRRRRRR", // 3  rua de cima (o caminhão passa aqui)
  "RRRRRRRRRRRR", // 4
  "SSSRRSCCSCCS", // 5
  "CCSRRSCCSCCS", // 6  começo do bairro inicial
  "CCSRRSCCSCCS", // 7
  "SSSRRSSSSSSS", // 8  a criança começa aqui
  "RRRRRRRRRRRR", // 9  rua de baixo
  "RRRRRRRRRRRR", // 10
  "SSSRRSGGSGGS", // 11 praças
  "CCSRRSGASGAG", // 12
  "CCSRRSAGSCCC", // 13
];
const COLUNAS = 12;
const LINHAS = 14;
const RUAS_HORIZONTAIS = [3, 9]; // linha de cima de cada rua de duas pistas
const RUAS_VERTICAIS = [3]; // coluna da esquerda de cada rua de duas pistas
const PRIMEIRA_LINHA_DO_LIXO = 6; // o lixo só aparece no bairro inicial
const QUANTIDADE_OBJETOS = 8;
const VELOCIDADE = 6; // passos por segundo
const GIRO = 2.6; // velocidade para virar
const DISTANCIA_PEGAR = 1.8; // quão perto precisa chegar do lixo

type Lixo = Item & { id: number; x: number; z: number };

// Converte a posição no mapa (coluna/linha) para o mundo 3D
function paraMundo(col: number, lin: number) {
  return { x: (col - COLUNAS / 2 + 0.5) * TAM, z: (lin - LINHAS / 2 + 0.5) * TAM };
}
// Descobre em qual pedaço do mapa está um ponto do mundo 3D
function letraEm(x: number, z: number) {
  const col = Math.floor(x / TAM + COLUNAS / 2);
  const lin = Math.floor(z / TAM + LINHAS / 2);
  if (col < 0 || lin < 0 || col >= COLUNAS || lin >= LINHAS) return "X"; // fora do bairro
  return MAPA[lin][col];
}
// Pode andar? Confere em volta do personagem (para não entrar na parede)
function podeAndar(x: number, z: number) {
  const r = 0.6;
  for (const [dx, dz] of [[r, r], [r, -r], [-r, r], [-r, -r]]) {
    const l = letraEm(x + dx, z + dz);
    if (l === "C" || l === "A" || l === "X") return false;
    if (l === "E" && !livreNoGalpao(x + dx, z + dz)) return false;
  }
  return true;
}

const INICIO = paraMundo(2, 8);

// ===== GALPÃO (dá para entrar) =====
// Ocupa as letras "E" (colunas 8 a 11, linhas 0 e 1): 16 de largura por 8 de fundo
const GALPAO = { x: (9.5 - COLUNAS / 2 + 0.5) * TAM, z: (0.5 - LINHAS / 2 + 0.5) * TAM };
const G_LARG = 16; // largura (de um lado ao outro)
const G_FUNDO = 8; // do portão até a parede do fundo
const G_PAREDE = 0.4; // grossura da parede
const G_PORTAO = 4.4; // largura do portão aberto
// Coisas dentro do galpão onde não dá para passar por cima (medidas a partir do centro do galpão)
const OBSTACULOS = [
  { x: 0, z: -1.6, larg: 15.2, fundo: 1.9 }, // esteira (vai de parede a parede: ninguém passa para trás)
  { x: -6.6, z: 2.6, larg: 1.6, fundo: 1.6 }, // fardo de papelão
  { x: 6.6, z: 2.6, larg: 1.6, fundo: 1.6 }, // pilha de fardos que saem da prensa
  { x: 6.6, z: 0.4, larg: 1.9, fundo: 1.7 }, // prensa
  { x: 6.6, z: -2.8, larg: 1.6, fundo: 1.6 }, // bag de plástico
];
// Quadrado amarelo onde a criança deixa o material (no começo da esteira)
const ENTREGA = { x: GALPAO.x - 4.6, z: GALPAO.z + 0.3 };
const DISTANCIA_ENTREGA = 1.6;

// Está dentro das paredes do galpão?
function noGalpao(x: number, z: number) {
  return Math.abs(x - GALPAO.x) < G_LARG / 2 && Math.abs(z - GALPAO.z) < G_FUNDO / 2;
}
// Dentro do galpão: pode pisar aqui? (não pode na parede nem nas máquinas; no portão pode)
function livreNoGalpao(x: number, z: number) {
  const lx = x - GALPAO.x;
  const lz = z - GALPAO.z;
  const meioL = G_LARG / 2 - G_PAREDE;
  const meioF = G_FUNDO / 2 - G_PAREDE;
  const noPortao = Math.abs(lx) < G_PORTAO / 2 && lz > 0;
  const dentro = Math.abs(lx) < meioL && Math.abs(lz) < meioF;
  if (!dentro && !noPortao) return false;
  for (const o of OBSTACULOS) {
    if (Math.abs(lx - o.x) < o.larg / 2 && Math.abs(lz - o.z) < o.fundo / 2) return false;
  }
  return true;
}
const DISTANCIA_CAMINHAO = 3.2;
const RUA_DO_CAMINHAO_Z = (3 - LINHAS / 2 + 0.5) * TAM; // pista de cima da rua de cima

function espalharLixo(): Lixo[] {
  const livres: { x: number; z: number }[] = [];
  for (let lin = PRIMEIRA_LINHA_DO_LIXO; lin < LINHAS; lin++) {
    for (let col = 0; col < COLUNAS; col++) {
      const l = MAPA[lin][col];
      if (l === "C" || l === "A" || l === "E" || (col === 2 && lin === 8)) continue;
      const p = paraMundo(col, lin);
      // um pouquinho fora do centro, para parecer jogado
      livres.push({ x: p.x + (Math.random() - 0.5) * 1.5, z: p.z + (Math.random() - 0.5) * 1.5 });
    }
  }
  const lugares = embaralhar(livres);
  return embaralhar(ITENS)
    .slice(0, QUANTIDADE_OBJETOS)
    .map((item, i) => ({ ...item, id: i, x: lugares[i].x, z: lugares[i].z }));
}

// ===== PEÇAS DO CENÁRIO (tudo feito de blocos) =====
function Chao() {
  const pecas = [];
  for (let lin = 0; lin < LINHAS; lin++) {
    for (let col = 0; col < COLUNAS; col++) {
      const l = MAPA[lin][col];
      const { x, z } = paraMundo(col, lin);
      const cor = l === "R" ? "#5A5F66" : l === "G" || l === "A" ? "#8CC152" : "#D9D6CF";
      const altura = l === "R" ? 0.1 : 0.25; // calçada um pouco mais alta que a rua
      pecas.push(
        <mesh key={`c${col}-${lin}`} position={[x, altura / 2, z]}>
          <boxGeometry args={[TAM, altura, TAM]} />
          <meshLambertMaterial color={cor} />
        </mesh>
      );
      if (l !== "R") continue;
      // Faixa amarela no meio de cada rua (não desenha nos cruzamentos)
      const ruaH = RUAS_HORIZONTAIS.find((r) => lin === r || lin === r + 1);
      const ruaV = RUAS_VERTICAIS.find((c) => col === c || col === c + 1);
      if (ruaH !== undefined && ruaV !== undefined) continue; // cruzamento
      if (ruaH !== undefined) {
        pecas.push(
          <mesh key={`f${col}-${lin}`} position={[x, 0.12, lin === ruaH ? z + TAM / 2 : z - TAM / 2]}>
            <boxGeometry args={[TAM * 0.45, 0.02, 0.25]} />
            <meshLambertMaterial color="#F5D33A" />
          </mesh>
        );
      } else if (ruaV !== undefined) {
        pecas.push(
          <mesh key={`g${col}-${lin}`} position={[col === ruaV ? x + TAM / 2 : x - TAM / 2, 0.12, z]}>
            <boxGeometry args={[0.25, 0.02, TAM * 0.45]} />
            <meshLambertMaterial color="#F5D33A" />
          </mesh>
        );
      }
    }
  }
  return <group>{pecas}</group>;
}

const CORES_CASAS = [
  { parede: "#F2E2A0", telhado: "#C0392B" },
  { parede: "#BFE6FF", telhado: "#0E52B3" },
  { parede: "#E8F5C8", telhado: "#2E9E44" },
  { parede: "#FFFFFF", telhado: "#D97A2B" },
];

function Casa({ x, z, n }: { x: number; z: number; n: number }) {
  const c = CORES_CASAS[n % 4];
  return (
    <group position={[x, 0, z]}>
      {/* paredes */}
      <mesh position={[0, 1.6, 0]}>
        <boxGeometry args={[3.2, 2.8, 3.2]} />
        <meshLambertMaterial color={c.parede} />
      </mesh>
      {/* telhado (pirâmide de 4 lados) */}
      <mesh position={[0, 3.8, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[2.6, 1.6, 4]} />
        <meshLambertMaterial color={c.telhado} />
      </mesh>
      {/* porta e janelas (em todos os lados, para sempre aparecerem) */}
      {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((r, i) => (
        <group key={i} rotation={[0, r, 0]}>
          <mesh position={[0, 1.0, 1.61]}>
            <boxGeometry args={[0.8, 1.6, 0.05]} />
            <meshLambertMaterial color="#8E5A2B" />
          </mesh>
          <mesh position={[-1.0, 2.0, 1.61]}>
            <boxGeometry args={[0.7, 0.7, 0.05]} />
            <meshLambertMaterial color="#9AD3F5" />
          </mesh>
          <mesh position={[1.0, 2.0, 1.61]}>
            <boxGeometry args={[0.7, 0.7, 0.05]} />
            <meshLambertMaterial color="#9AD3F5" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Arvore({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 1.2, 0]}>
        <boxGeometry args={[0.6, 2.4, 0.6]} />
        <meshLambertMaterial color="#8E5A2B" />
      </mesh>
      <mesh position={[0, 3.0, 0]}>
        <boxGeometry args={[2.4, 2.0, 2.4]} />
        <meshLambertMaterial color="#2E9E44" />
      </mesh>
      <mesh position={[0, 4.2, 0]}>
        <boxGeometry args={[1.4, 0.8, 1.4]} />
        <meshLambertMaterial color="#A9CF46" />
      </mesh>
    </group>
  );
}

function Cenario() {
  const pecas = [];
  for (let lin = 0; lin < LINHAS; lin++) {
    for (let col = 0; col < COLUNAS; col++) {
      const l = MAPA[lin][col];
      const { x, z } = paraMundo(col, lin);
      if (l === "C") pecas.push(<Casa key={`h${col}-${lin}`} x={x} z={z} n={col * 3 + lin * 5} />);
      if (l === "A") pecas.push(<Arvore key={`a${col}-${lin}`} x={x} z={z} />);
    }
  }
  return (
    <group>
      {pecas}
      <Galpao />
      <Caminhao />
    </group>
  );
}

// ===== GALPÃO DA COOPERATIVA ECOLIMPO (por dentro e por fora) =====
// Medidas a partir do centro do galpão. A frente (portão) fica virada para a rua (+z).
const MEIO_L = G_LARG / 2;
const MEIO_F = G_FUNDO / 2;
const ALTURA_PAREDE = 4;

// Cooperado trabalhando na esteira (boneco de blocos com o uniforme da Ecolimpo)
function Cooperado3D({ x, z, atraso, pele }: { x: number; z: number; atraso: number; pele: string }) {
  const bracoE = useRef<any>(null);
  const bracoD = useRef<any>(null);
  useFrame(({ clock }: any) => {
    // braços pegando material da esteira, um de cada vez
    const t = clock.getElapsedTime() * 3 + atraso;
    if (bracoE.current) bracoE.current.rotation.x = -0.6 + Math.sin(t) * 0.5;
    if (bracoD.current) bracoD.current.rotation.x = -0.6 - Math.sin(t) * 0.5;
  });
  return (
    <group position={[x, 0.27, z]}>
      <Caixa p={[-0.22, 0.5, 0]} t={[0.36, 1.0, 0.36]} cor="#2F3E5C" />
      <Caixa p={[0.22, 0.5, 0]} t={[0.36, 1.0, 0.36]} cor="#2F3E5C" />
      <Caixa p={[0, 1.6, 0]} t={[0.95, 1.2, 0.5]} cor={CORES.azul} />
      {/* colete verde de segurança */}
      <Caixa p={[0, 1.6, 0.02]} t={[0.97, 0.25, 0.52]} cor={CORES.verde} />
      <group ref={bracoE} position={[-0.65, 2.1, 0]}>
        <Caixa p={[0, -0.45, 0]} t={[0.32, 0.9, 0.32]} cor={CORES.azul} />
        {/* luva */}
        <Caixa p={[0, -0.95, 0]} t={[0.34, 0.2, 0.34]} cor="#F5D33A" />
      </group>
      <group ref={bracoD} position={[0.65, 2.1, 0]}>
        <Caixa p={[0, -0.45, 0]} t={[0.32, 0.9, 0.32]} cor={CORES.azul} />
        <Caixa p={[0, -0.95, 0]} t={[0.34, 0.2, 0.34]} cor="#F5D33A" />
      </group>
      <Caixa p={[0, 2.6, 0]} t={[0.75, 0.75, 0.75]} cor={pele} />
      <Caixa p={[-0.16, 2.68, 0.38]} t={[0.1, 0.1, 0.02]} cor="#1B1B1B" />
      <Caixa p={[0.16, 2.68, 0.38]} t={[0.1, 0.1, 0.02]} cor="#1B1B1B" />
      {/* boné verde */}
      <Caixa p={[0, 3.05, 0]} t={[0.8, 0.18, 0.8]} cor={CORES.verde} />
      <Caixa p={[0, 2.98, 0.52]} t={[0.75, 0.07, 0.35]} cor={CORES.verde} />
    </group>
  );
}

// Material andando em cima da esteira (volta para o começo quando chega no fim)
const NA_ESTEIRA = [
  { cor: "#C98B4E", t: [0.7, 0.45, 0.6] }, // papelão
  { cor: "#BFE6FF", t: [0.3, 0.6, 0.3] }, // garrafa PET
  { cor: "#D92B2B", t: [0.25, 0.4, 0.25] }, // latinha
  { cor: "#2E9E44", t: [0.3, 0.7, 0.3] }, // garrafa de vidro
  { cor: "#EFEFEF", t: [0.7, 0.15, 0.5] }, // jornal
  { cor: "#F4F4F4", t: [0.5, 0.4, 0.4] }, // sacola
];
const ESTEIRA = { x: 0, z: -1.6, comp: 12 };

function MaterialNaEsteira() {
  const grupo = useRef<any>(null);
  useFrame(({ clock }: any) => {
    if (!grupo.current) return;
    const t = clock.getElapsedTime();
    grupo.current.children.forEach((filho: any, i: number) => {
      // cada objeto começa num lugar diferente e anda da esquerda para a direita
      const andou = (t * 1.2 + i * (ESTEIRA.comp / NA_ESTEIRA.length)) % ESTEIRA.comp;
      filho.position.x = ESTEIRA.x - ESTEIRA.comp / 2 + andou;
    });
  });
  return (
    <group ref={grupo}>
      {NA_ESTEIRA.map((m, i) => (
        <mesh key={i} position={[0, 1.05 + m.t[1] / 2, ESTEIRA.z]}>
          <boxGeometry args={m.t as any} />
          <meshLambertMaterial color={m.cor} />
        </mesh>
      ))}
    </group>
  );
}

// Rolinhos da esteira girando (dá a sensação de que ela está ligada)
function Rolos() {
  const grupo = useRef<any>(null);
  useFrame((_: any, delta: number) => {
    if (!grupo.current) return;
    grupo.current.children.forEach((r: any) => (r.rotation.x -= delta * 4));
  });
  return (
    <group ref={grupo}>
      {[-6, 6].map((x) => (
        <mesh key={x} position={[ESTEIRA.x + x, 0.95, ESTEIRA.z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.18, 0.18, 1.7, 8]} />
          <meshLambertMaterial color="#9AA3AD" />
        </mesh>
      ))}
    </group>
  );
}

// ===== PRENSA =====
// Ela aperta as garrafas PET até virar um fardo (bloco bem apertado).
// A cada volta, um fardo novo aparece na pilha do lado. Quando tem 3, a pilha recomeça.
const TEMPO_PRENSA = 4; // segundos para fazer um fardo

function Prensa({ x, z }: { x: number; z: number }) {
  const pistao = useRef<any>(null);
  const material = useRef<any>(null);
  const fardos = useRef<any>(null);
  const luz = useRef<any>(null);
  useFrame(({ clock }: any) => {
    const t = clock.getElapsedTime();
    const volta = t % TEMPO_PRENSA;
    // 0 a 1,5 s: desce devagar apertando | 1,5 a 2 s: parado | 2 a 3 s: sobe | depois: espera encher
    let descida = 0;
    if (volta < 1.5) descida = volta / 1.5;
    else if (volta < 2) descida = 1;
    else if (volta < 3) descida = 1 - (volta - 2);
    if (pistao.current) pistao.current.position.y = 2.75 - descida * 1.25;
    // o material fica mais baixinho conforme é apertado
    if (material.current) {
      const altura = 1.3 - descida * 0.85;
      material.current.scale.y = altura;
      material.current.position.y = 0.4 + altura / 2;
    }
    // luz vermelha acesa enquanto aperta (segurança!)
    if (luz.current) luz.current.material.color.set(descida > 0 ? "#FF3B30" : "#5A1A17");
    // pilha de fardos prontos (1, 2, 3 e recomeça)
    const prontos = Math.floor(t / TEMPO_PRENSA) % 4;
    if (fardos.current) fardos.current.children.forEach((f: any, i: number) => (f.visible = i < prontos));
  });
  return (
    <group>
      <group position={[x, 0.27, z]}>
        {/* base e as 4 colunas de aço */}
        <Caixa p={[0, 0.07, 0]} t={[1.8, 0.14, 1.6]} cor="#4A4A4A" />
        {[[-0.8, -0.7], [0.8, -0.7], [-0.8, 0.7], [0.8, 0.7]].map(([cx, cz], i) => (
          <Caixa key={i} p={[cx, 1.6, cz]} t={[0.18, 3.2, 0.18]} cor={CORES.verde} />
        ))}
        {/* tampa de cima e o cilindro hidráulico */}
        <Caixa p={[0, 3.25, 0]} t={[1.8, 0.2, 1.6]} cor={CORES.azul} />
        <Cilindro p={[0, 3.7, 0]} r={0.25} h={0.8} cor="#9AA3AD" />
        {/* placa de cima que desce e aperta */}
        <group ref={pistao} position={[0, 2.75, 0]}>
          <Caixa p={[0, 0, 0]} t={[1.4, 0.15, 1.2]} cor="#6E6E6E" />
          <Cilindro p={[0, 0.25, 0]} r={0.12} h={0.5} cor="#C9CED6" />
        </group>
        {/* garrafas PET sendo apertadas (azul clarinho) */}
        <mesh ref={material} position={[0, 1.05, 0]}>
          <boxGeometry args={[1.3, 1, 1.1]} />
          <meshLambertMaterial color="#BFE6FF" />
        </mesh>
        {/* parede de trás da prensa */}
        <Caixa p={[0, 1.6, -0.75]} t={[1.6, 3.0, 0.06]} cor="#7D8590" />
        {/* luz de segurança */}
        <mesh ref={luz} position={[0.9, 3.25, 0.82]}>
          <boxGeometry args={[0.22, 0.22, 0.12]} />
          <meshLambertMaterial color="#5A1A17" />
        </mesh>
      </group>
      {/* pilha de fardos prontos, com fitas pretas em volta */}
      <group ref={fardos} position={[x, 0.27, z + 2.2]}>
        {[0, 1, 2].map((i) => (
          <group key={i} position={[0, 0.4 + i * 0.82, 0]} rotation={[0, i * 0.25, 0]}>
            <Caixa p={[0, 0, 0]} t={[1.3, 0.8, 1.1]} cor="#9FD3F5" />
            <Caixa p={[-0.35, 0, 0]} t={[0.06, 0.82, 1.12]} cor="#1B1B1B" />
            <Caixa p={[0.35, 0, 0]} t={[0.06, 0.82, 1.12]} cor="#1B1B1B" />
          </group>
        ))}
      </group>
    </group>
  );
}

function Galpao() {
  const telhado = useRef<any>(null);
  const quadrado = useRef<any>(null);
  useFrame(({ clock }: any) => {
    // o telhado some quando a criança entra, para a câmera ver lá dentro
    if (telhado.current) telhado.current.visible = !posicaoJogador.dentro;
    // o quadrado amarelo pisca devagar
    if (quadrado.current) quadrado.current.material.opacity = 0.65 + Math.sin(clock.getElapsedTime() * 4) * 0.3;
  });
  const ladoPortao = (MEIO_L + G_PORTAO / 2) / 2; // centro de cada pedaço da parede da frente
  const largPedaco = MEIO_L - G_PORTAO / 2;
  return (
    <group position={[GALPAO.x, 0, GALPAO.z]}>
      {/* chão de cimento */}
      <Caixa p={[0, 0.27, 0]} t={[G_LARG, 0.04, G_FUNDO]} cor="#BDBDBD" />
      {/* faixas amarelas de segurança no chão, em volta da esteira */}
      <Caixa p={[ESTEIRA.x, 0.3, ESTEIRA.z + 1.15]} t={[12.6, 0.02, 0.12]} cor="#F5D33A" />

      {/* paredes: fundo, lados e frente (com o portão aberto no meio) */}
      <Caixa p={[0, ALTURA_PAREDE / 2, -MEIO_F + G_PAREDE / 2]} t={[G_LARG, ALTURA_PAREDE, G_PAREDE]} cor="#F2F2F2" />
      <Caixa p={[-MEIO_L + G_PAREDE / 2, ALTURA_PAREDE / 2, 0]} t={[G_PAREDE, ALTURA_PAREDE, G_FUNDO]} cor="#F2F2F2" />
      <Caixa p={[MEIO_L - G_PAREDE / 2, ALTURA_PAREDE / 2, 0]} t={[G_PAREDE, ALTURA_PAREDE, G_FUNDO]} cor="#F2F2F2" />
      <Caixa p={[-ladoPortao, ALTURA_PAREDE / 2, MEIO_F - G_PAREDE / 2]} t={[largPedaco, ALTURA_PAREDE, G_PAREDE]} cor="#F2F2F2" />
      <Caixa p={[ladoPortao, ALTURA_PAREDE / 2, MEIO_F - G_PAREDE / 2]} t={[largPedaco, ALTURA_PAREDE, G_PAREDE]} cor="#F2F2F2" />
      {/* faixa verde em volta, em cima das paredes */}
      <Caixa p={[0, ALTURA_PAREDE - 0.25, -MEIO_F + G_PAREDE / 2]} t={[G_LARG + 0.05, 0.5, G_PAREDE + 0.05]} cor={CORES.verde} />
      <Caixa p={[-ladoPortao, ALTURA_PAREDE - 0.25, MEIO_F - G_PAREDE / 2]} t={[largPedaco + 0.05, 0.5, G_PAREDE + 0.05]} cor={CORES.verde} />
      <Caixa p={[ladoPortao, ALTURA_PAREDE - 0.25, MEIO_F - G_PAREDE / 2]} t={[largPedaco + 0.05, 0.5, G_PAREDE + 0.05]} cor={CORES.verde} />
      {/* viga em cima do portão, com a placa azul e verde */}
      <Caixa p={[0, ALTURA_PAREDE - 0.4, MEIO_F - G_PAREDE / 2]} t={[G_PORTAO, 0.8, G_PAREDE]} cor={CORES.azul} />
      <Caixa p={[-1.0, ALTURA_PAREDE - 0.4, MEIO_F + 0.02]} t={[1.6, 0.3, 0.04]} cor={CORES.branco} />
      <Caixa p={[1.0, ALTURA_PAREDE - 0.4, MEIO_F + 0.02]} t={[1.6, 0.3, 0.04]} cor={CORES.verde} />
      {/* portão de enrolar, aberto (enrolado lá em cima) */}
      <Cilindro p={[0, ALTURA_PAREDE - 0.95, MEIO_F - 0.1]} r={0.3} h={G_PORTAO} cor="#6E6E6E" rot={[0, 0, Math.PI / 2]} />

      {/* telhado azul (some quando a criança entra) */}
      <group ref={telhado}>
        <Caixa p={[0, ALTURA_PAREDE + 0.2, 0]} t={[G_LARG + 0.6, 0.4, G_FUNDO + 0.6]} cor={CORES.azul} />
      </group>

      {/* ===== ESTEIRA ===== */}
      {/* pés */}
      {[-5.5, -2, 2, 5.5].map((x) =>
        [-0.6, 0.6].map((dz) => <Caixa key={`${x}${dz}`} p={[ESTEIRA.x + x, 0.55, ESTEIRA.z + dz]} t={[0.15, 0.6, 0.15]} cor="#4A4A4A" />)
      )}
      {/* corpo e borracha preta */}
      <Caixa p={[ESTEIRA.x, 0.95, ESTEIRA.z]} t={[ESTEIRA.comp, 0.3, 1.7]} cor="#9AA3AD" />
      <Caixa p={[ESTEIRA.x, 1.02, ESTEIRA.z]} t={[ESTEIRA.comp - 0.2, 0.08, 1.4]} cor="#2B2B2B" />
      {/* bordas verdes da esteira */}
      <Caixa p={[ESTEIRA.x, 1.15, ESTEIRA.z + 0.8]} t={[ESTEIRA.comp, 0.2, 0.1]} cor={CORES.verde} />
      <Caixa p={[ESTEIRA.x, 1.15, ESTEIRA.z - 0.8]} t={[ESTEIRA.comp, 0.2, 0.1]} cor={CORES.verde} />
      <Rolos />
      <MaterialNaEsteira />

      {/* cooperados atrás da esteira, de frente para a criança */}
      <Cooperado3D x={-2.8} z={-2.9} atraso={0} pele="#C98B5A" />
      <Cooperado3D x={0.4} z={-2.9} atraso={1.5} pele="#8D5A3A" />
      <Cooperado3D x={3.6} z={-2.9} atraso={3} pele="#E0B08A" />

      {/* fardos e bags de material já separado */}
      <Caixa p={[-6.6, 0.75, 2.6]} t={[1.4, 1.0, 1.4]} cor="#C98B4E" />
      <Caixa p={[-6.6, 1.75, 2.6]} t={[1.3, 1.0, 1.3]} cor="#B07A40" />
      {/* prensa de garrafa PET (a pilha de fardos prontos fica do lado) */}
      <Prensa x={6.6} z={0.4} />
      <Caixa p={[6.6, 0.95, -2.8]} t={[1.5, 1.4, 1.5]} cor="#FFFFFF" />
      <Caixa p={[6.6, 1.2, -2.8]} t={[1.52, 0.2, 1.52]} cor="#D92B2B" />

      {/* quadrado amarelo: "deixe o material aqui" */}
      <mesh ref={quadrado} position={[ENTREGA.x - GALPAO.x, 0.31, ENTREGA.z - GALPAO.z]}>
        <boxGeometry args={[2.2, 0.03, 2.2]} />
        <meshLambertMaterial color="#F5D33A" transparent opacity={0.8} />
      </mesh>
    </group>
  );
}

// ===== CAMINHÃO DA COLETA (passa pela rua) =====
// Onde o caminhão está agora (o personagem usa para saber se chegou perto)
const posicaoCaminhao = { x: 999, z: 999 };
// Onde o jogador está agora (o personagem e o mini-mapa usam)
// "pularCamera" = coloca a câmera direto atrás do personagem, sem deslizar pelo bairro
const posicaoJogador = { x: INICIO.x, z: INICIO.z, angulo: Math.PI, pularCamera: true, dentro: false };

// Para onde a câmera está olhando (muda devagar, para não dar tranco)
const olhar = { x: INICIO.x, z: INICIO.z };

// Coloca o personagem de volta no começo do bairro
function voltarAoInicio() {
  posicaoJogador.x = INICIO.x;
  posicaoJogador.z = INICIO.z;
  posicaoJogador.angulo = Math.PI;
  posicaoJogador.pularCamera = true;
}

function Caminhao() {
  const ref = useRef<any>(null);
  const ladoDoMundo = (COLUNAS / 2) * TAM + 6;
  useFrame(({ clock }: any) => {
    if (!ref.current) return;
    // anda devagar pela rua de cima e volta a aparecer do outro lado
    const t = clock.getElapsedTime();
    const x = ladoDoMundo - ((t * 3.0) % (ladoDoMundo * 2));
    ref.current.position.set(x, 0.1, RUA_DO_CAMINHAO_Z);
    posicaoCaminhao.x = x;
    posicaoCaminhao.z = RUA_DO_CAMINHAO_Z;
  });
  return (
    <group ref={ref} rotation={[0, -Math.PI / 2, 0]}>
      {/* cabine azul */}
      <Caixa p={[0, 1.2, 1.6]} t={[1.8, 1.6, 1.2]} cor={CORES.azul} />
      <Caixa p={[0, 1.55, 2.21]} t={[1.5, 0.6, 0.02]} cor="#9AD3F5" />
      {/* caçamba verde */}
      <Caixa p={[0, 1.5, -0.6]} t={[2.0, 2.2, 3.0]} cor={CORES.verde} />
      <Caixa p={[0, 1.5, -0.6]} t={[2.02, 0.3, 3.02]} cor={CORES.branco} />
      {/* rodas */}
      {[
        [-0.95, 0.4, 1.5],
        [0.95, 0.4, 1.5],
        [-0.95, 0.4, -1.4],
        [0.95, 0.4, -1.4],
      ].map((p, i) => (
        <Cilindro key={i} p={p} r={0.4} h={0.3} cor="#1B1B1B" rot={[0, 0, Math.PI / 2]} />
      ))}
    </group>
  );
}

// ===== OBJETOS EM 3D (no mesmo estilo de blocos) =====
// Atalhos para não repetir código
function Caixa({ p, t, cor, op }: { p: number[]; t: number[]; cor: string; op?: number }) {
  return (
    <mesh position={p as any}>
      <boxGeometry args={t as any} />
      <meshLambertMaterial color={cor} transparent={op !== undefined} opacity={op ?? 1} />
    </mesh>
  );
}
function Cilindro({ p, r, h, cor, op, rot, rTopo }: { p: number[]; r: number; h: number; cor: string; op?: number; rot?: number[]; rTopo?: number }) {
  return (
    <mesh position={p as any} rotation={(rot ?? [0, 0, 0]) as any}>
      <cylinderGeometry args={[rTopo ?? r, r, h, 12]} />
      <meshLambertMaterial color={cor} transparent={op !== undefined} opacity={op ?? 1} />
    </mesh>
  );
}

function Modelo({ nome }: { nome: string }) {
  switch (nome) {
    case "Garrafa PET":
      return (
        <group>
          <Cilindro p={[0, 0.45, 0]} r={0.25} h={0.9} cor="#BFE6FF" op={0.75} />
          <Cilindro p={[0, 0.45, 0]} r={0.26} h={0.25} cor="#A9CF46" />
          <Cilindro p={[0, 0.98, 0]} r={0.12} rTopo={0.1} h={0.18} cor="#BFE6FF" op={0.75} />
          <Cilindro p={[0, 1.1, 0]} r={0.11} h={0.1} cor="#1E5BB8" />
        </group>
      );
    case "Sacola plástica":
      return (
        <group>
          <Caixa p={[0, 0.35, 0]} t={[0.7, 0.7, 0.4]} cor="#F4F4F4" />
          <Caixa p={[-0.2, 0.8, 0]} t={[0.08, 0.25, 0.08]} cor="#F4F4F4" />
          <Caixa p={[0.2, 0.8, 0]} t={[0.08, 0.25, 0.08]} cor="#F4F4F4" />
          <Caixa p={[0, 0.92, 0]} t={[0.48, 0.08, 0.08]} cor="#F4F4F4" />
        </group>
      );
    case "Copo plástico limpo":
      return (
        <group>
          <Cilindro p={[0, 0.35, 0]} r={0.18} rTopo={0.26} h={0.7} cor="#FFFFFF" />
          <Cilindro p={[0, 0.42, 0]} r={0.235} rTopo={0.245} h={0.08} cor="#D92B2B" />
        </group>
      );
    case "Caixa de papelão":
      return (
        <group>
          <Caixa p={[0, 0.35, 0]} t={[0.9, 0.7, 0.7]} cor="#C98B4E" />
          <Caixa p={[0, 0.71, 0]} t={[0.92, 0.02, 0.15]} cor="#E8C08A" />
        </group>
      );
    case "Jornal":
      return (
        <group>
          <Caixa p={[0, 0.06, 0]} t={[0.8, 0.12, 0.6]} cor="#EFEFEF" />
          <Caixa p={[0, 0.125, -0.15]} t={[0.6, 0.01, 0.12]} cor="#1B1B1B" />
          <Caixa p={[-0.18, 0.125, 0.1]} t={[0.25, 0.01, 0.2]} cor="#9E9E9E" />
        </group>
      );
    case "Caderno usado":
      return (
        <group>
          <Caixa p={[0, 0.08, 0]} t={[0.6, 0.16, 0.8]} cor="#1E5BB8" />
          <Caixa p={[0, 0.165, -0.1]} t={[0.35, 0.01, 0.18]} cor="#FFFFFF" />
        </group>
      );
    case "Lata de refrigerante":
      return (
        <group>
          <Cilindro p={[0, 0.35, 0]} r={0.2} h={0.7} cor="#D92B2B" />
          <Cilindro p={[0, 0.72, 0]} r={0.18} h={0.04} cor="#C7C7C7" />
          <Cilindro p={[0, 0.4, 0]} r={0.205} h={0.1} cor="#FFFFFF" />
        </group>
      );
    case "Lata de extrato de tomate":
      return (
        <group>
          <Cilindro p={[0, 0.3, 0]} r={0.25} h={0.6} cor="#D9D9D9" />
          <Cilindro p={[0, 0.3, 0]} r={0.255} h={0.35} cor="#D92B2B" />
        </group>
      );
    case "Panela velha de alumínio":
      return (
        <group>
          <Cilindro p={[0, 0.25, 0]} r={0.4} h={0.5} cor="#C9CED6" />
          <Caixa p={[0.6, 0.42, 0]} t={[0.4, 0.08, 0.1]} cor="#1B1B1B" />
        </group>
      );
    case "Pote de vidro":
      return (
        <group>
          <Cilindro p={[0, 0.35, 0]} r={0.28} h={0.7} cor="#CFEFFF" op={0.7} />
          <Cilindro p={[0, 0.75, 0]} r={0.29} h={0.12} cor="#E6B800" />
        </group>
      );
    case "Garrafa de vidro":
      return (
        <group>
          <Cilindro p={[0, 0.4, 0]} r={0.22} h={0.8} cor="#2E9E44" op={0.85} />
          <Cilindro p={[0, 0.95, 0]} r={0.08} h={0.3} cor="#2E9E44" op={0.85} />
          <Cilindro p={[0, 1.12, 0]} r={0.09} h={0.06} cor="#E6B800" />
          <Cilindro p={[0, 0.4, 0]} r={0.225} h={0.25} cor="#F2E6C9" />
        </group>
      );
    case "Caixa de pizza engordurada":
      return (
        <group>
          <Caixa p={[0, 0.08, 0]} t={[1.0, 0.16, 1.0]} cor="#D8B07A" />
          <Cilindro p={[-0.2, 0.165, 0.15]} r={0.15} h={0.01} cor="#9C6B2E" />
          <Cilindro p={[0.25, 0.165, -0.2]} r={0.1} h={0.01} cor="#9C6B2E" />
        </group>
      );
    case "Papel higiênico usado":
      return (
        <group>
          <Cilindro p={[0, 0.22, 0]} r={0.22} h={0.45} cor="#FFFFFF" rot={[0, 0, Math.PI / 2]} />
          <Cilindro p={[0, 0.22, 0]} r={0.08} h={0.46} cor="#C9C9C9" rot={[0, 0, Math.PI / 2]} />
        </group>
      );
    case "Espelho":
      return (
        <group>
          <Caixa p={[0, 0.5, 0]} t={[0.6, 0.9, 0.08]} cor="#8E5A2B" />
          <Caixa p={[0, 0.5, 0.045]} t={[0.45, 0.75, 0.01]} cor="#DDF3FF" />
          <Caixa p={[0, 0.5, -0.045]} t={[0.45, 0.75, 0.01]} cor="#DDF3FF" />
        </group>
      );
    case "Esponja de cozinha":
      return (
        <group>
          <Caixa p={[0, 0.1, 0]} t={[0.6, 0.2, 0.4]} cor="#F5D33A" />
          <Caixa p={[0, 0.25, 0]} t={[0.6, 0.1, 0.4]} cor="#2E9E44" />
        </group>
      );
    case "Xícara de cerâmica":
      return (
        <group>
          <Cilindro p={[0, 0.03, 0]} r={0.35} h={0.06} cor="#E4E4E4" />
          <Cilindro p={[0, 0.27, 0]} r={0.18} rTopo={0.22} h={0.42} cor="#FFFFFF" />
          <Caixa p={[0.28, 0.3, 0]} t={[0.1, 0.22, 0.06]} cor="#FFFFFF" />
          <Cilindro p={[0, 0.36, 0]} r={0.205} rTopo={0.21} h={0.05} cor="#1E5BB8" />
        </group>
      );
    case "Foto revelada":
      return (
        <group>
          <Caixa p={[0, 0.4, 0]} t={[0.6, 0.7, 0.04]} cor="#FFFFFF" />
          <Caixa p={[0, 0.47, 0.025]} t={[0.5, 0.45, 0.01]} cor="#8FD3FF" />
          <Caixa p={[0, 0.3, 0.03]} t={[0.5, 0.12, 0.01]} cor="#2E9E44" />
          <Caixa p={[0, 0.47, -0.025]} t={[0.5, 0.45, 0.01]} cor="#8FD3FF" />
        </group>
      );
    default:
      // se um objeto novo não tiver modelo ainda, aparece um saco de lixo
      return <Caixa p={[0, 0.45, 0]} t={[0.9, 0.9, 0.9]} cor="#2B2B2B" />;
  }
}

// O objeto jogado no chão, girando devagar, com uma seta amarela em cima
function ObjetoNoChao({ x, z, nome }: { x: number; z: number; nome: string }) {
  const seta = useRef<any>(null);
  const objeto = useRef<any>(null);
  useFrame(({ clock }: any) => {
    const t = clock.getElapsedTime();
    if (seta.current) {
      seta.current.position.y = 2.2 + Math.sin(t * 4) * 0.25;
      seta.current.rotation.y = t * 2;
    }
    if (objeto.current) objeto.current.rotation.y = t * 0.8; // gira devagar para a criança ver
  });
  return (
    <group position={[x, 0.25, z]}>
      <group ref={objeto} scale={1.3}>
        <Modelo nome={nome} />
      </group>
      <mesh ref={seta} position={[0, 2.2, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.3, 0.5, 4]} />
        <meshLambertMaterial color="#F5D33A" />
      </mesh>
    </group>
  );
}

// Seta grande em cima do galpão, mostrando para onde ir
function SetaGalpao() {
  const ref = useRef<any>(null);
  useFrame(({ clock }: any) => {
    if (ref.current) ref.current.position.y = 6.2 + Math.sin(clock.getElapsedTime() * 3) * 0.5;
  });
  return (
    <mesh ref={ref} position={[ENTREGA.x, 6.2, ENTREGA.z]} rotation={[Math.PI, 0, 0]}>
      <coneGeometry args={[1.0, 1.6, 4]} />
      <meshLambertMaterial color="#F5D33A" />
    </mesh>
  );
}

// ===== PERSONAGEM (de blocos, com as cores da Ecolimpo) =====
type Controle = { frente: number; girar: number; pausado: boolean };

function Personagem({
  controle,
  lixos,
  onAchou,
  onEntregou,
}: {
  controle: React.MutableRefObject<Controle>;
  lixos: React.MutableRefObject<Lixo[]>; // lista sempre atualizada (sem atraso)
  onAchou: (l: Lixo) => void;
  onEntregou: (onde: "cooperativa" | "caminhao") => void;
}) {
  const corpo = useRef<any>(null);
  const pernaE = useRef<any>(null);
  const pernaD = useRef<any>(null);
  const bracoE = useRef<any>(null);
  const bracoD = useRef<any>(null);

  useFrame(({ camera, clock }: any, delta: number) => {
    const c = controle.current;
    const p = posicaoJogador;
    const lista = lixos.current;
    const dt = Math.min(delta, 0.05);
    let andando = false;

    if (!c.pausado) {
      p.angulo += c.girar * GIRO * dt;
      if (c.frente !== 0) {
        const nx = p.x + Math.sin(p.angulo) * c.frente * VELOCIDADE * dt;
        const nz = p.z + Math.cos(p.angulo) * c.frente * VELOCIDADE * dt;
        // anda separado em X e em Z, para "escorregar" na parede em vez de travar
        if (podeAndar(nx, p.z)) p.x = nx;
        if (podeAndar(p.x, nz)) p.z = nz;
        andando = true;
      }
      // Chegou perto de um lixo?
      const perto = lista.find((l) => Math.hypot(l.x - p.x, l.z - p.z) < DISTANCIA_PEGAR);
      if (perto) {
        c.pausado = true;
        onAchou(perto);
      }
      // Separou tudo? Pode entregar no galpão ou no caminhão!
      if (!c.pausado && lista.length === 0) {
        if (Math.hypot(ENTREGA.x - p.x, ENTREGA.z - p.z) < DISTANCIA_ENTREGA) {
          c.pausado = true;
          onEntregou("cooperativa");
        } else if (Math.hypot(posicaoCaminhao.x - p.x, posicaoCaminhao.z - p.z) < DISTANCIA_CAMINHAO) {
          c.pausado = true;
          onEntregou("caminhao");
        }
      }
    }

    if (corpo.current) {
      corpo.current.position.set(p.x, 0.25, p.z);
      corpo.current.rotation.y = p.angulo;
    }
    // Balança pernas e braços enquanto anda
    const balanco = andando ? Math.sin(clock.getElapsedTime() * 10) * 0.6 : 0;
    if (pernaE.current) pernaE.current.rotation.x = balanco;
    if (pernaD.current) pernaD.current.rotation.x = -balanco;
    if (bracoE.current) bracoE.current.rotation.x = -balanco;
    if (bracoD.current) bracoD.current.rotation.x = balanco;

    // Câmera atrás e um pouco acima do personagem.
    // Dentro do galpão ela chega mais perto e sobe (e o telhado some), para ver tudo lá dentro.
    p.dentro = noGalpao(p.x, p.z);
    const distancia = p.dentro ? 3.2 : 6;
    const alturaCamera = p.dentro ? 8 : 4.5;
    const alvoX = p.x - Math.sin(p.angulo) * distancia;
    const alvoZ = p.z - Math.cos(p.angulo) * distancia;
    // (a câmera segue suave; só "pula" quando o jogo recomeça)
    const suave = p.pularCamera ? 1 : 0.1;
    p.pularCamera = false;
    camera.position.x += (alvoX - camera.position.x) * suave;
    camera.position.z += (alvoZ - camera.position.z) * suave;
    camera.position.y += (alturaCamera - camera.position.y) * suave;
    // Dentro do galpão a câmera olha um pouco à frente do personagem (para ver a prensa e a esteira)
    const frente = p.dentro ? 3 : 0;
    const olharX = p.x + Math.sin(p.angulo) * frente;
    const olharZ = p.z + Math.cos(p.angulo) * frente;
    olhar.x += (olharX - olhar.x) * suave;
    olhar.z += (olharZ - olhar.z) * suave;
    camera.lookAt(olhar.x, 1.4, olhar.z);
  });

  return (
    <group ref={corpo}>
      {/* pernas (giram a partir do quadril) */}
      <group ref={pernaE} position={[-0.25, 1.0, 0]}>
        <mesh position={[0, -0.5, 0]}>
          <boxGeometry args={[0.4, 1.0, 0.4]} />
          <meshLambertMaterial color="#2F3E5C" />
        </mesh>
      </group>
      <group ref={pernaD} position={[0.25, 1.0, 0]}>
        <mesh position={[0, -0.5, 0]}>
          <boxGeometry args={[0.4, 1.0, 0.4]} />
          <meshLambertMaterial color="#2F3E5C" />
        </mesh>
      </group>
      {/* camisa azul da Ecolimpo */}
      <mesh position={[0, 1.6, 0]}>
        <boxGeometry args={[1.0, 1.2, 0.5]} />
        <meshLambertMaterial color={CORES.azul} />
      </mesh>
      {/* braços (giram a partir do ombro) */}
      <group ref={bracoE} position={[-0.7, 2.1, 0]}>
        <mesh position={[0, -0.5, 0]}>
          <boxGeometry args={[0.35, 1.0, 0.35]} />
          <meshLambertMaterial color="#C98B5A" />
        </mesh>
      </group>
      <group ref={bracoD} position={[0.7, 2.1, 0]}>
        <mesh position={[0, -0.5, 0]}>
          <boxGeometry args={[0.35, 1.0, 0.35]} />
          <meshLambertMaterial color="#C98B5A" />
        </mesh>
      </group>
      {/* cabeça */}
      <mesh position={[0, 2.6, 0]}>
        <boxGeometry args={[0.8, 0.8, 0.8]} />
        <meshLambertMaterial color="#C98B5A" />
      </mesh>
      {/* olhos (do lado da frente) */}
      <mesh position={[-0.18, 2.7, 0.41]}>
        <boxGeometry args={[0.12, 0.12, 0.02]} />
        <meshLambertMaterial color="#1B1B1B" />
      </mesh>
      <mesh position={[0.18, 2.7, 0.41]}>
        <boxGeometry args={[0.12, 0.12, 0.02]} />
        <meshLambertMaterial color="#1B1B1B" />
      </mesh>
      {/* boné verde da Ecolimpo */}
      <mesh position={[0, 3.08, 0]}>
        <boxGeometry args={[0.86, 0.2, 0.86]} />
        <meshLambertMaterial color={CORES.verde} />
      </mesh>
      <mesh position={[0, 3.0, 0.6]}>
        <boxGeometry args={[0.8, 0.08, 0.4]} />
        <meshLambertMaterial color={CORES.verde} />
      </mesh>
    </group>
  );
}

// ===== JOYSTICK (arrastar o dedo para andar) =====
const RAIO_JOYSTICK = 55; // até onde a bolinha pode ir

function Joystick({ controle }: { controle: React.MutableRefObject<Controle> }) {
  const [bolinha, setBolinha] = useState({ x: 0, y: 0 });

  function soltar() {
    setBolinha({ x: 0, y: 0 });
    controle.current.frente = 0;
    controle.current.girar = 0;
  }

  const toque = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderMove: (_e, g) => {
        let dx = g.dx;
        let dy = g.dy;
        const distancia = Math.hypot(dx, dy);
        // não deixa a bolinha sair do círculo
        if (distancia > RAIO_JOYSTICK) {
          dx = (dx / distancia) * RAIO_JOYSTICK;
          dy = (dy / distancia) * RAIO_JOYSTICK;
        }
        setBolinha({ x: dx, y: dy });
        // para cima = andar para frente | para os lados = virar
        const frente = -dy / RAIO_JOYSTICK;
        const girar = -dx / RAIO_JOYSTICK;
        controle.current.frente = Math.abs(frente) < 0.2 ? 0 : frente; // zona morta: evita andar sem querer
        controle.current.girar = Math.abs(girar) < 0.2 ? 0 : girar * 0.8;
      },
      onPanResponderRelease: soltar,
      onPanResponderTerminate: soltar,
    })
  ).current;

  return (
    <View style={estilos.joystickBase} {...toque.panHandlers}>
      <View style={[estilos.joystickBolinha, { transform: [{ translateX: bolinha.x }, { translateY: bolinha.y }] }]} />
    </View>
  );
}

// ===== MINI-MAPA (canto da tela) =====
const PIXEL = 9; // tamanho de cada pedaço do bairro no mini-mapa

// O desenho do bairro nunca muda, então é feito uma vez só (deixa o celular mais leve)
const CORES_MINI: Record<string, string> = { R: "#5A5F66", S: "#D9D6CF", G: "#8CC152", A: "#2E9E44", C: "#C98B4E", E: CORES.azul };
const DesenhoDoBairro = memo(function DesenhoDoBairro() {
  return (
    <>
      {MAPA.map((linha, lin) => (
        <View key={lin} style={{ flexDirection: "row" }}>
          {linha.split("").map((l, col) => (
            <View key={col} style={{ width: PIXEL, height: PIXEL, backgroundColor: CORES_MINI[l] ?? "#000" }} />
          ))}
        </View>
      ))}
    </>
  );
});

function MiniMapa({ lixos, mostrarDestino }: { lixos: Lixo[]; mostrarDestino: boolean }) {
  // Atualiza o mini-mapa 8 vezes por segundo (é suficiente e não pesa)
  const [, setTique] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTique((t) => t + 1), 125);
    return () => clearInterval(id);
  }, []);

  // Converte posição do mundo 3D para pixels do mini-mapa
  const paraTela = (x: number, z: number) => ({
    left: (x / TAM + COLUNAS / 2) * PIXEL,
    top: (z / TAM + LINHAS / 2) * PIXEL,
  });
  const eu = paraTela(posicaoJogador.x, posicaoJogador.z);
  const caminhao = paraTela(posicaoCaminhao.x, posicaoCaminhao.z);
  const galpao = paraTela(GALPAO.x, GALPAO.z);
  const entrega = paraTela(ENTREGA.x, ENTREGA.z);
  const caminhaoNaTela = caminhao.left > 0 && caminhao.left < COLUNAS * PIXEL;

  return (
    <View style={[estilos.miniMapa, { width: COLUNAS * PIXEL + 6, height: LINHAS * PIXEL + 6 }]}>
      <DesenhoDoBairro />
      {/* cooperativa */}
      <Text style={[estilos.iconeMini, { left: galpao.left - 6, top: galpao.top - 8 }]}>🏭</Text>
      {/* lixo que falta pegar */}
      {lixos.map((l) => {
        const t = paraTela(l.x, l.z);
        return <View key={l.id} style={[estilos.pontoLixo, { left: t.left - 3, top: t.top - 3 }]} />;
      })}
      {/* caminhão */}
      {caminhaoNaTela && <Text style={[estilos.iconeMini, { left: caminhao.left - 7, top: caminhao.top - 8 }]}>🚛</Text>}
      {/* destino piscando quando é hora da missão */}
      {mostrarDestino && <View style={[estilos.destino, { left: entrega.left - 6, top: entrega.top - 6 }]} />}
      {/* eu (com uma setinha para onde estou olhando) */}
      <View
        style={[
          estilos.pontoEu,
          { left: eu.left - 6, top: eu.top - 6, transform: [{ rotate: `${-posicaoJogador.angulo}rad` }] },
        ]}
      >
        <View style={estilos.narizEu} />
      </View>
    </View>
  );
}

// ===== TELA DO JOGO 3D =====
export default function Jogo3D() {
  const controle = useRef<Controle>({ frente: 0, girar: 0, pausado: true });
  const [lixos, setLixosTela] = useState<Lixo[]>(() => espalharLixo());
  // Cópia da lista que o personagem lê na hora (o estado do React chega com atraso no 3D,
  // e isso fazia o mesmo lixo aparecer 2 vezes)
  const lixosAgora = useRef<Lixo[]>(lixos);
  function setLixos(novos: Lixo[]) {
    lixosAgora.current = novos;
    setLixosTela(novos);
  }
  // Ao abrir a tela, o personagem sempre começa no início do bairro
  useEffect(() => {
    voltarAoInicio();
  }, []);
  const [atual, setAtual] = useState<Lixo | null>(null);
  const [mensagem, setMensagem] = useState("");
  const [acertou, setAcertou] = useState<boolean | null>(null);
  const [pontos, setPontos] = useState(0);
  const [encontrados, setEncontrados] = useState(0);
  const [comecou, setComecou] = useState(false);
  const [dica] = useState(() => sortearMensagem());
  const [musicaLigada, setMusicaLigada] = useState(true);
  // recicláveis que a criança separou certo (vão para a esteira da cooperativa)
  const [separados, setSeparados] = useState<Item[]>([]);
  const [viuCooperativa, setViuCooperativa] = useState(false);
  const [entregue, setEntregue] = useState(false);
  const [entregouOnde, setEntregouOnde] = useState<"cooperativa" | "caminhao">("cooperativa");

  const somAcerto = useAudioPlayer(require("../../assets/sounds/acerto.wav"));
  const somErro = useAudioPlayer(require("../../assets/sounds/erro.wav"));
  const somClique = useAudioPlayer(require("../../assets/sounds/clique.wav"));
  const musica = useAudioPlayer(require("../../assets/sounds/musica.mp3"));
  const somEsteira = useAudioPlayer(require("../../assets/sounds/esteira.wav"));

  useEffect(() => {
    musica.loop = true;
    musica.volume = 0.3;
  }, [musica]);

  function tocar(som: typeof somAcerto) {
    som.seekTo(0);
    som.play();
  }

  // Teclado no computador: setas ou W A S D
  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    const teclas: Record<string, [keyof Controle, number]> = {
      ArrowUp: ["frente", 1], w: ["frente", 1], W: ["frente", 1],
      ArrowDown: ["frente", -1], s: ["frente", -1], S: ["frente", -1],
      ArrowLeft: ["girar", 1], a: ["girar", 1], A: ["girar", 1],
      ArrowRight: ["girar", -1], d: ["girar", -1], D: ["girar", -1],
    };
    // Guarda todas as teclas apertadas. Assim, soltar uma tecla não para o personagem
    // se outra ainda estiver apertada (ex.: segurar W e soltar A).
    const apertadas = new Set<string>();
    function atualizar() {
      let frente = 0;
      let girar = 0;
      apertadas.forEach((k) => {
        const t = teclas[k];
        if (t[0] === "frente") frente += t[1];
        else girar += t[1];
      });
      controle.current.frente = Math.max(-1, Math.min(1, frente));
      controle.current.girar = Math.max(-1, Math.min(1, girar));
    }
    function apertou(e: KeyboardEvent) {
      if (!teclas[e.key]) return;
      e.preventDefault();
      apertadas.add(e.key);
      atualizar();
    }
    function soltou(e: KeyboardEvent) {
      // solta a letra maiúscula e a minúscula (caso o Caps Lock mude no meio)
      apertadas.delete(e.key);
      apertadas.delete(e.key.toLowerCase());
      apertadas.delete(e.key.toUpperCase());
      atualizar();
    }
    // Se a janela perder o foco com tecla apertada, para de andar
    function perdeuFoco() {
      apertadas.clear();
      atualizar();
    }
    window.addEventListener("blur", perdeuFoco);
    window.addEventListener("keydown", apertou);
    window.addEventListener("keyup", soltou);
    return () => {
      window.removeEventListener("keydown", apertou);
      window.removeEventListener("keyup", soltou);
      window.removeEventListener("blur", perdeuFoco);
    };
  }, []);

  // Som da esteira: só toca com a criança dentro do galpão.
  // Lá dentro, a música fica mais baixinha para dar para ouvir a máquina.
  useEffect(() => {
    somEsteira.loop = true;
    somEsteira.volume = 0.45;
    let tocando = false;
    const id = setInterval(() => {
      const dentro = posicaoJogador.dentro;
      const deveTocar = comecou && musicaLigada && dentro && !entregue;
      if (deveTocar && !tocando) {
        somEsteira.play();
        tocando = true;
      } else if (!deveTocar && tocando) {
        somEsteira.pause();
        tocando = false;
      }
      musica.volume = dentro ? 0.12 : 0.3;
    }, 250);
    return () => {
      clearInterval(id);
      try {
        somEsteira.pause();
      } catch {
        // a tela já fechou: não tem o que pausar
      }
    };
  }, [comecou, musicaLigada, entregue, somEsteira, musica]);

  function comecar() {
    tocar(somClique);
    setComecou(true);
    controle.current.pausado = false;
    if (musicaLigada) musica.play();
  }

  function achou(l: Lixo) {
    controle.current.frente = 0;
    controle.current.girar = 0;
    tocar(somClique);
    setAtual(l);
  }

  function escolher(tipo: Lixeira) {
    if (!atual || acertou !== null) return;
    if (tipo === atual.lixeira) {
      tocar(somAcerto);
      setPontos(pontos + 1);
      if (atual.lixeira !== "comum") setSeparados([...separados, atual]);
      setAcertou(true);
      setMensagem("Muito bem! ♻️ " + atual.explicacao);
    } else {
      tocar(somErro);
      setAcertou(false);
      setMensagem("Ops! ❌ " + atual.explicacao);
    }
  }

  function continuar() {
    if (!atual) return;
    tocar(somClique);
    setLixos(lixos.filter((l) => l.id !== atual.id));
    setEncontrados(encontrados + 1);
    setAtual(null);
    setMensagem("");
    setAcertou(null);
    controle.current.pausado = false;
  }

  function entregou(onde: "cooperativa" | "caminhao") {
    controle.current.frente = 0;
    controle.current.girar = 0;
    tocar(somAcerto);
    setEntregouOnde(onde);
    setEntregue(true);
  }

  function jogarDeNovo() {
    tocar(somClique);
    setEntregue(false);
    setViuCooperativa(false);
    setSeparados([]);
    setLixos(espalharLixo());
    setPontos(0);
    setEncontrados(0);
    voltarAoInicio(); // antes, o personagem continuava lá no galpão
    controle.current.pausado = false;
  }

  function voltarAoMenu() {
    tocar(somClique);
    // se a página foi aberta direto pelo link, não tem "voltar": vai para o menu
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }

  function ligarDesligarMusica() {
    if (musicaLigada) musica.pause();
    else musica.play();
    setMusicaLigada(!musicaLigada);
  }

  const levarParaCooperativa = comecou && lixos.length === 0 && !entregue; // falta só entregar
  const acabou = entregue;
  useEffect(() => {
    if (acabou) controle.current.pausado = true;
  }, [acabou]);

  return (
    <View style={estilos.tela}>
      <Canvas camera={{ position: [INICIO.x, 4.5, INICIO.z - 6], fov: 60 }} style={{ flex: 1 }}>
        <color attach="background" args={["#8FD3FF"]} />
        <fog attach="fog" args={["#8FD3FF", 20, 45]} />
        <ambientLight intensity={0.7} />
        <directionalLight position={[10, 20, 5]} intensity={1.2} />
        <Chao />
        <Cenario />
        {lixos.map((l) => (
          <ObjetoNoChao key={l.id} x={l.x} z={l.z} nome={l.nome} />
        ))}
        {levarParaCooperativa && <SetaGalpao />}
        <Personagem controle={controle} lixos={lixosAgora}onAchou={achou} onEntregou={entregou} />
      </Canvas>

      {/* Mini-mapa (canto de baixo, à direita) */}
      {comecou && !atual && !acabou && <MiniMapa lixos={lixos} mostrarDestino={levarParaCooperativa} />}

      {/* Placar e música (em cima) */}
      <View style={estilos.topo}>
        <Text style={estilos.placar}>
          ⭐ {pontos} | 🗑️ {encontrados} de {QUANTIDADE_OBJETOS}
        </Text>
        <Pressable style={estilos.botaoPequeno} onPress={ligarDesligarMusica}>
          <Text style={estilos.textoBotaoPequeno}>{musicaLigada ? "🔊" : "🔇"}</Text>
        </Pressable>
      </View>

      {/* Aviso: levar para a cooperativa */}
      {levarParaCooperativa && !atual && (
        <View style={estilos.aviso}>
          <Text style={estilos.textoAviso}>Tudo separado! 🎉 Missão: entregue o material!</Text>
          <Text style={estilos.textoAvisoPequeno}>
            Entre no galpão da Cooperativa Ecolimpo 🏭 e pise no quadrado amarelo da esteira, ou alcance o caminhão da coleta 🚛.
          </Text>
        </View>
      )}

      {/* Joystick (embaixo, à esquerda) */}
      {comecou && !atual && !acabou && (
        <View style={estilos.areaJoystick}>
          <Joystick controle={controle} />
          <Text style={estilos.legendaJoystick}>Arraste para andar</Text>
        </View>
      )}

      {/* Tela de começo */}
      {!comecou && (
        <View style={estilos.fundoEscuro}>
          <View style={estilos.cartao}>
            <Text style={estilos.titulo}>Coleta Game 3D ♻️</Text>
            <Text style={estilos.texto}>Ande pelo bairro e encontre o lixo jogado no chão. Procure a seta amarela!</Text>
            <Text style={estilos.texto}>🕹️ Arraste a bolinha: para cima anda, para os lados vira.</Text>
            <Text style={estilos.textoPequeno}>No computador: setas do teclado ou W A S D.</Text>
            <Text style={estilos.subtitulo}>Você sabia? 💡</Text>
            <Text style={estilos.texto}>{dica}</Text>
            <Pressable style={estilos.botao} onPress={comecar}>
              <Text style={estilos.textoBotao}>Vamos jogar!</Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* Achou um lixo: escolher a lixeira */}
      {atual && (
        <View style={estilos.fundoEscuro}>
          <View style={estilos.cartao}>
            <Text style={estilos.texto}>Você encontrou:</Text>
            <Image source={atual.imagem} style={estilos.imagemObjeto} />
            <Text style={estilos.nome}>{atual.nome}</Text>
            {mensagem === "" ? (
              <>
                <Text style={estilos.texto}>Em qual lixeira vai?</Text>
                <View style={estilos.lixeiras}>
                  {LIXEIRAS.map((l) => (
                    <Pressable key={l.tipo} style={[estilos.lixeira, { backgroundColor: l.cor }]} onPress={() => escolher(l.tipo)}>
                      <Image source={require("../../assets/images/jogo/lixeira.png")} style={estilos.iconeLixeira} />
                      <Text style={estilos.textoLixeira}>{l.nome}</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : (
              <View style={[estilos.caixaMensagem, { backgroundColor: acertou ? "#d4f5dd" : "#fde2e2" }]}>
                <Text style={estilos.texto}>{mensagem}</Text>
                <Pressable style={estilos.botao} onPress={continuar}>
                  <Text style={estilos.textoBotao}>Continuar</Text>
                </Pressable>
              </View>
            )}
          </View>
        </View>
      )}

      {/* Na cooperativa: esteira e quanto o material vale */}
      {acabou && !viuCooperativa && (
        <TelaCooperativa
          separados={separados}
          onde={entregouOnde}
          onCaiu={() => tocar(somClique)}
          onContinuar={() => {
            tocar(somClique);
            setViuCooperativa(true);
          }}
        />
      )}

      {/* Fim de jogo */}
      {acabou && viuCooperativa && (
        <View style={estilos.fundoEscuro}>
          <View style={estilos.cartao}>
            <Text style={estilos.titulo}>Bairro limpinho! 🎉</Text>
            <Text style={estilos.texto}>
              Você acertou {pontos} de {QUANTIDADE_OBJETOS}.
            </Text>
            <Image source={require("../../assets/images/logo-ecolimpo.png")} style={estilos.logo} resizeMode="contain" />
            {entregouOnde === "cooperativa" ? (
              <Text style={estilos.textoForte}>
                Você levou tudo direto para a Cooperativa Ecolimpo! 🏭 Depois da esteira, o material é prensado e
                vendido para virar coisas novas.
              </Text>
            ) : (
              <Text style={estilos.textoForte}>
                Você entregou tudo para o caminhão da coleta seletiva! 🚛 Ele passa pelas ruas recolhendo os
                recicláveis e leva tudo para a Cooperativa Ecolimpo.
              </Text>
            )}
            <Text style={estilos.textoForte}>
              Cada material separado vira trabalho e renda para famílias, e menos lixo no meio ambiente. Separar o
              lixo é um gesto pequeno que muda o mundo. ♻️💚
            </Text>
            <Pressable style={estilos.botao} onPress={jogarDeNovo}>
              <Text style={estilos.textoBotao}>Jogar de novo</Text>
            </Pressable>
            <Pressable style={[estilos.botao, { backgroundColor: CORES.branco }]} onPress={voltarAoMenu}>
              <Text style={estilos.textoBotao}>Voltar ao menu</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: "#8FD3FF" },
  miniMapa: { position: "absolute", bottom: 24, right: 16, borderWidth: 3, borderColor: CORES.preto, borderRadius: 6, overflow: "hidden", backgroundColor: "#000" },
  iconeMini: { position: "absolute", fontSize: 13 },
  pontoLixo: { position: "absolute", width: 7, height: 7, borderRadius: 4, backgroundColor: "#F5D33A", borderWidth: 1, borderColor: "#000" },
  pontoEu: { position: "absolute", width: 12, height: 12, borderRadius: 6, backgroundColor: "#FFFFFF", borderWidth: 2, borderColor: CORES.azul, alignItems: "center" },
  narizEu: { position: "absolute", bottom: -5, width: 4, height: 6, backgroundColor: CORES.azul },
  destino: { position: "absolute", width: 12, height: 12, borderRadius: 3, backgroundColor: "#F5D33A", borderWidth: 1, borderColor: "#000" },
  topo: { position: "absolute", top: 12, left: 12, right: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  placar: { backgroundColor: CORES.branco, paddingVertical: 6, paddingHorizontal: 14, borderRadius: 20, borderWidth: 2, borderColor: CORES.azul, fontSize: 18, fontWeight: "bold", color: CORES.azul },
  botaoPequeno: { backgroundColor: CORES.branco, width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: CORES.azul, alignItems: "center", justifyContent: "center" },
  textoBotaoPequeno: { fontSize: 20 },
  areaJoystick: { position: "absolute", bottom: 24, left: 24, alignItems: "center" },
  joystickBase: { width: 140, height: 140, borderRadius: 70, backgroundColor: "rgba(255,255,255,0.35)", borderWidth: 3, borderColor: CORES.azul, alignItems: "center", justifyContent: "center" },
  joystickBolinha: { width: 64, height: 64, borderRadius: 32, backgroundColor: CORES.verde, borderWidth: 3, borderColor: CORES.preto },
  legendaJoystick: { marginTop: 6, color: CORES.branco, fontWeight: "bold", fontSize: 14, textShadowColor: "#000", textShadowRadius: 4 },
  fundoEscuro: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.45)", alignItems: "center", justifyContent: "center", padding: 16 },
  cartao: { backgroundColor: CORES.fundo, borderRadius: 16, padding: 20, maxWidth: 440, width: "100%", alignItems: "center", borderWidth: 3, borderColor: CORES.preto },
  aviso: { position: "absolute", top: 70, left: 16, right: 16, backgroundColor: CORES.verde, borderRadius: 12, borderWidth: 3, borderColor: CORES.preto, padding: 10, alignItems: "center" },
  textoAviso: { fontSize: 17, fontWeight: "bold", color: CORES.preto, textAlign: "center" },
  textoAvisoPequeno: { fontSize: 14, color: CORES.preto, textAlign: "center" },
  logo: { width: "100%", height: 70, marginVertical: 8 },
  textoForte: { fontSize: 16, textAlign: "center", color: CORES.azul, fontWeight: "bold", marginVertical: 4 },
  titulo: { fontSize: 28, fontWeight: "bold", color: CORES.azul, marginBottom: 8, textAlign: "center" },
  subtitulo: { fontSize: 20, fontWeight: "bold", color: CORES.azul, marginTop: 12 },
  texto: { fontSize: 17, textAlign: "center", marginVertical: 4, color: CORES.preto },
  textoPequeno: { fontSize: 14, textAlign: "center", color: CORES.preto },
  nome: { fontSize: 22, fontWeight: "bold", textAlign: "center", color: CORES.preto },
  imagemObjeto: { width: 90, height: 90 },
  lixeiras: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", marginTop: 8 },
  lixeira: { width: 70, height: 70, margin: 4, borderRadius: 10, alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: CORES.preto },
  iconeLixeira: { width: 30, height: 30 },
  textoLixeira: { color: CORES.branco, fontSize: 12, fontWeight: "bold", textAlign: "center" },
  caixaMensagem: { marginTop: 12, padding: 14, borderRadius: 12, alignItems: "center", borderWidth: 2, borderColor: CORES.preto },
  botao: { marginTop: 12, backgroundColor: CORES.verde, paddingVertical: 12, paddingHorizontal: 28, borderRadius: 8, borderWidth: 2, borderColor: CORES.preto },
  textoBotao: { color: CORES.preto, fontSize: 18, fontWeight: "bold" },
});
