import "../jogo/correcao-celular"; // precisa ser a PRIMEIRA linha: corrige o 3D no celular
import type { ThreeElements } from "@react-three/fiber"; // só para o VS Code entender as tags 3D
import { useAudioPlayer } from "expo-audio";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Image, PanResponder, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { BAIRRO, CORES, embaralhar, Item, ITENS, Lixeira, LIXEIRAS, sortearMensagem } from "../jogo/dados";

// No computador usa a versão web do 3D; no celular, a versão nativa
// eslint-disable-next-line @typescript-eslint/no-require-imports
const R3F = Platform.OS === "web" ? require("@react-three/fiber") : require("@react-three/fiber/native");
const { Canvas, useFrame } = R3F;

// ===== MEDIDAS DO MUNDO =====
const TAM = 4; // cada pedaço do bairro tem 4 x 4 no mundo 3D
const COLUNAS = 8;
const LINHAS = 8;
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
  return BAIRRO[lin][col];
}
// Pode andar? Confere em volta do personagem (para não entrar na parede)
function podeAndar(x: number, z: number) {
  const r = 0.6;
  for (const [dx, dz] of [[r, r], [r, -r], [-r, r], [-r, -r]]) {
    const l = letraEm(x + dx, z + dz);
    if (l === "C" || l === "A" || l === "X") return false;
  }
  return true;
}

const INICIO = paraMundo(2, 2);

function espalharLixo(): Lixo[] {
  const livres: { x: number; z: number }[] = [];
  for (let lin = 0; lin < LINHAS; lin++) {
    for (let col = 0; col < COLUNAS; col++) {
      const l = BAIRRO[lin][col];
      if (l === "C" || l === "A" || (col === 2 && lin === 2)) continue;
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
      const l = BAIRRO[lin][col];
      const { x, z } = paraMundo(col, lin);
      const cor = l === "R" ? "#5A5F66" : l === "G" || l === "A" ? "#8CC152" : "#D9D6CF";
      const altura = l === "R" ? 0.1 : 0.25; // calçada um pouco mais alta que a rua
      pecas.push(
        <mesh key={`c${col}-${lin}`} position={[x, altura / 2, z]}>
          <boxGeometry args={[TAM, altura, TAM]} />
          <meshLambertMaterial color={cor} />
        </mesh>
      );
      // Faixa amarela no meio das ruas
      if (l === "R") {
        const cruzamento = (col === 3 || col === 4) && (lin === 3 || lin === 4);
        if (!cruzamento && (lin === 3 || lin === 4)) {
          pecas.push(
            <mesh key={`f${col}-${lin}`} position={[x, 0.12, lin === 3 ? z + TAM / 2 : z - TAM / 2]}>
              <boxGeometry args={[TAM * 0.45, 0.02, 0.25]} />
              <meshLambertMaterial color="#F5D33A" />
            </mesh>
          );
        }
        if (!cruzamento && (col === 3 || col === 4)) {
          pecas.push(
            <mesh key={`g${col}-${lin}`} position={[col === 3 ? x + TAM / 2 : x - TAM / 2, 0.12, z]}>
              <boxGeometry args={[0.25, 0.02, TAM * 0.45]} />
              <meshLambertMaterial color="#F5D33A" />
            </mesh>
          );
        }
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
      const l = BAIRRO[lin][col];
      const { x, z } = paraMundo(col, lin);
      if (l === "C") pecas.push(<Casa key={`h${col}-${lin}`} x={x} z={z} n={col * 3 + lin * 5} />);
      if (l === "A") pecas.push(<Arvore key={`a${col}-${lin}`} x={x} z={z} />);
    }
  }
  return <group>{pecas}</group>;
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

// ===== PERSONAGEM (de blocos, com as cores da Ecolimpo) =====
type Controle = { frente: number; girar: number; pausado: boolean };

function Personagem({
  controle,
  lixos,
  onAchou,
}: {
  controle: React.MutableRefObject<Controle>;
  lixos: Lixo[];
  onAchou: (l: Lixo) => void;
}) {
  const corpo = useRef<any>(null);
  const pernaE = useRef<any>(null);
  const pernaD = useRef<any>(null);
  const bracoE = useRef<any>(null);
  const bracoD = useRef<any>(null);
  const pos = useRef({ x: INICIO.x, z: INICIO.z, angulo: Math.PI }); // começa olhando para a rua

  useFrame(({ camera, clock }: any, delta: number) => {
    const c = controle.current;
    const p = pos.current;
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
      const perto = lixos.find((l) => Math.hypot(l.x - p.x, l.z - p.z) < DISTANCIA_PEGAR);
      if (perto) {
        c.pausado = true;
        onAchou(perto);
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

    // Câmera atrás e um pouco acima do personagem
    const alvoX = p.x - Math.sin(p.angulo) * 6;
    const alvoZ = p.z - Math.cos(p.angulo) * 6;
    camera.position.x += (alvoX - camera.position.x) * 0.1;
    camera.position.z += (alvoZ - camera.position.z) * 0.1;
    camera.position.y += (4.5 - camera.position.y) * 0.1;
    camera.lookAt(p.x, 1.6, p.z);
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

// ===== TELA DO JOGO 3D =====
export default function Jogo3D() {
  const controle = useRef<Controle>({ frente: 0, girar: 0, pausado: true });
  const [lixos, setLixos] = useState<Lixo[]>(() => espalharLixo());
  const [atual, setAtual] = useState<Lixo | null>(null);
  const [mensagem, setMensagem] = useState("");
  const [acertou, setAcertou] = useState<boolean | null>(null);
  const [pontos, setPontos] = useState(0);
  const [encontrados, setEncontrados] = useState(0);
  const [comecou, setComecou] = useState(false);
  const [dica] = useState(() => sortearMensagem());
  const [musicaLigada, setMusicaLigada] = useState(true);

  const somAcerto = useAudioPlayer(require("../../assets/sounds/acerto.wav"));
  const somErro = useAudioPlayer(require("../../assets/sounds/erro.wav"));
  const somClique = useAudioPlayer(require("../../assets/sounds/clique.wav"));
  const musica = useAudioPlayer(require("../../assets/sounds/musica.mp3"));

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
    function apertou(e: KeyboardEvent) {
      const t = teclas[e.key];
      if (t) {
        e.preventDefault();
        (controle.current as any)[t[0]] = t[1];
      }
    }
    function soltou(e: KeyboardEvent) {
      const t = teclas[e.key];
      if (t) (controle.current as any)[t[0]] = 0;
    }
    window.addEventListener("keydown", apertou);
    window.addEventListener("keyup", soltou);
    return () => {
      window.removeEventListener("keydown", apertou);
      window.removeEventListener("keyup", soltou);
    };
  }, []);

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

  function jogarDeNovo() {
    tocar(somClique);
    setLixos(espalharLixo());
    setPontos(0);
    setEncontrados(0);
    controle.current.pausado = false;
  }

  function ligarDesligarMusica() {
    if (musicaLigada) musica.pause();
    else musica.play();
    setMusicaLigada(!musicaLigada);
  }

  const acabou = comecou && lixos.length === 0;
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
        <Personagem controle={controle} lixos={lixos} onAchou={achou} />
      </Canvas>

      {/* Placar e música (em cima) */}
      <View style={estilos.topo}>
        <Text style={estilos.placar}>
          ⭐ {pontos} | 🗑️ {encontrados} de {QUANTIDADE_OBJETOS}
        </Text>
        <Pressable style={estilos.botaoPequeno} onPress={ligarDesligarMusica}>
          <Text style={estilos.textoBotaoPequeno}>{musicaLigada ? "🔊" : "🔇"}</Text>
        </Pressable>
      </View>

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

      {/* Fim de jogo */}
      {acabou && (
        <View style={estilos.fundoEscuro}>
          <View style={estilos.cartao}>
            <Text style={estilos.titulo}>Bairro limpinho! 🎉</Text>
            <Text style={estilos.texto}>
              Você acertou {pontos} de {QUANTIDADE_OBJETOS}.
            </Text>
            <Pressable style={estilos.botao} onPress={jogarDeNovo}>
              <Text style={estilos.textoBotao}>Jogar de novo</Text>
            </Pressable>
            <Pressable style={[estilos.botao, { backgroundColor: CORES.branco }]} onPress={() => router.back()}>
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
