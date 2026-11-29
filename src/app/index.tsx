import { useAudioPlayer } from "expo-audio";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Image, ImageSourcePropType, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";

// As lixeiras do jogo
type Lixeira = "papel" | "plastico" | "metal" | "vidro" | "comum";

// Cada objeto do jogo
type Item = {
  nome: string;
  emoji: string;
  imagem: ImageSourcePropType; // desenho do objeto
  lixeira: Lixeira; // a lixeira certa
  explicacao: string; // mensagem que aparece depois
};

const ITENS: Item[] = [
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

const LIXEIRAS: { tipo: Lixeira; nome: string; cor: string }[] = [
  { tipo: "papel", nome: "Papel", cor: "#1e6fd9" },
  { tipo: "plastico", nome: "Plástico", cor: "#d92b2b" },
  { tipo: "metal", nome: "Metal", cor: "#e6b800" },
  { tipo: "vidro", nome: "Vidro", cor: "#1f9d55" },
  { tipo: "comum", nome: "Lixo comum", cor: "#7a7a7a" },
];

// Mensagens educativas (uma aparece antes de cada partida)
const MENSAGENS: string[] = [
  "Separar o lixo em casa ajuda as cooperativas de reciclagem a trabalhar com mais segurança.",
  "Lave e seque as embalagens antes de separar. Material sujo pode estragar os outros recicláveis.",
  "O vidro pode ser reciclado muitas e muitas vezes, sem perder a qualidade.",
  "Reciclar latas de alumínio economiza energia e matéria-prima.",
  "Papel engordurado e papel higiênico usado não são recicláveis. Eles vão no lixo comum.",
  "A coleta seletiva gera trabalho e renda para muitas famílias.",
  "Restos de comida não vão junto com os recicláveis. Separe sempre o lixo seco do lixo úmido.",
  "Cada embalagem separada do jeito certo é menos lixo indo para o aterro.",
];

function sortearMensagem(): string {
  return MENSAGENS[Math.floor(Math.random() * MENSAGENS.length)];
}

// Mistura uma lista (serve para objetos e para posições do mapa)
function embaralhar<T>(lista: T[]): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

// ===== MAPA DO BAIRRO =====
// Cada letra é um pedaço do bairro:
// C = casa   A = árvore   R = rua   S = calçada   G = grama da praça
const BAIRRO = [
  "CCSRRSCC",
  "CCSRRSCC",
  "SSSRRSSS",
  "RRRRRRRR",
  "RRRRRRRR",
  "SSSRRSGG",
  "CCSRRSGA",
  "CCSRRSAG",
];
const COLUNAS = 8;
const LINHAS = 8;
const QUANTIDADE_OBJETOS = 8; // quantos objetos aparecem em cada partida (sorteados entre todos)

type Posicao = { x: number; y: number };
type ObjetoNoMapa = Item & Posicao & { id: number };
type Mapa = { objetos: ObjetoNoMapa[] };

const INICIO: Posicao = { x: 2, y: 2 }; // onde o jogador começa (na calçada)

const IMG_JOGADOR = require("../../assets/images/jogo/jogador.png");
const IMG_ARVORE = require("../../assets/images/jogo/arvore.png");
const IMG_LIXEIRA = require("../../assets/images/jogo/lixeira.png");

// Desenhos do chão do bairro
const PISOS: Record<string, ImageSourcePropType> = {
  rua: require("../../assets/images/cenario/rua.png"),
  rua_h1: require("../../assets/images/cenario/rua_h1.png"),
  rua_h2: require("../../assets/images/cenario/rua_h2.png"),
  rua_v1: require("../../assets/images/cenario/rua_v1.png"),
  rua_v2: require("../../assets/images/cenario/rua_v2.png"),
  calcada: require("../../assets/images/cenario/calcada.png"),
  grama: require("../../assets/images/cenario/grama.png"),
  casa1: require("../../assets/images/cenario/casa1.png"),
  casa2: require("../../assets/images/cenario/casa2.png"),
  casa3: require("../../assets/images/cenario/casa3.png"),
  casa4: require("../../assets/images/cenario/casa4.png"),
};

function mesmaPosicao(a: Posicao, b: Posicao) {
  return a.x === b.x && a.y === b.y;
}

// Casas e árvores bloqueiam o caminho
function ehObstaculo(p: Posicao) {
  const letra = BAIRRO[p.y][p.x];
  return letra === "C" || letra === "A";
}

// Escolhe o desenho do chão de cada pedaço do bairro
function pisoDe(x: number, y: number): ImageSourcePropType {
  const letra = BAIRRO[y][x];
  if (letra === "C") return PISOS["casa" + (((x * 3 + y * 5) % 4) + 1)]; // casas de cores diferentes
  if (letra === "G" || letra === "A") return PISOS.grama;
  if (letra === "S") return PISOS.calcada;
  // Rua: a faixa amarela fica no meio das duas pistas
  const cruzamento = (x === 3 || x === 4) && (y === 3 || y === 4);
  if (cruzamento) return PISOS.rua;
  if (y === 3) return PISOS.rua_h1;
  if (y === 4) return PISOS.rua_h2;
  if (x === 3) return PISOS.rua_v1;
  if (x === 4) return PISOS.rua_v2;
  return PISOS.rua;
}

// Cria uma partida nova: espalha o lixo pela rua, calçada e praça
function criarMapa(): Mapa {
  const livres: Posicao[] = [];
  for (let y = 0; y < LINHAS; y++) {
    for (let x = 0; x < COLUNAS; x++) {
      const p = { x, y };
      if (!ehObstaculo(p) && !mesmaPosicao(p, INICIO)) livres.push(p);
    }
  }
  const posicoes = embaralhar(livres);
  const escolhidos = embaralhar(ITENS).slice(0, QUANTIDADE_OBJETOS);
  return { objetos: escolhidos.map((item, i) => ({ ...item, ...posicoes[i], id: i })) };
}

export default function Jogo() {
  const { width } = useWindowDimensions();
  const tamanhoCelula = Math.min(48, Math.floor((width - 32) / COLUNAS));

  const [mapa, setMapa] = useState<Mapa>(() => criarMapa());
  const [jogador, setJogador] = useState<Posicao>(INICIO);
  const [objetoAtual, setObjetoAtual] = useState<ObjetoNoMapa | null>(null); // objeto que o jogador pegou
  const [encontrados, setEncontrados] = useState(0);
  const [pontos, setPontos] = useState(0);
  const [mensagem, setMensagem] = useState("");
  const [acertou, setAcertou] = useState<boolean | null>(null);
  const [comecou, setComecou] = useState(false); // false = tela inicial
  const [mostrarMensagem, setMostrarMensagem] = useState(false); // tela da logo + mensagem
  const [mensagemEducativa, setMensagemEducativa] = useState(MENSAGENS[0]);

  // Sons do jogo
  const somAcerto = useAudioPlayer(require("../../assets/sounds/acerto.wav"));
  const somErro = useAudioPlayer(require("../../assets/sounds/erro.wav"));
  const somClique = useAudioPlayer(require("../../assets/sounds/clique.wav"));
  const musica = useAudioPlayer(require("../../assets/sounds/musica.mp3"));
  const [musicaLigada, setMusicaLigada] = useState(true);

  // A música toca em repetição e mais baixinha que os outros sons
  useEffect(() => {
    musica.loop = true;
    musica.volume = 0.3;
  }, [musica]);

  function tocar(som: typeof somAcerto) {
    som.seekTo(0); // volta para o começo, para tocar de novo
    som.play();
  }

  function comecar() {
    tocar(somClique);
    setMensagemEducativa(sortearMensagem());
    setMostrarMensagem(true);
    if (musicaLigada) musica.play(); // a música começa junto com o jogo
  }

  function irParaOJogo() {
    tocar(somClique);
    setMostrarMensagem(false);
    setComecou(true);
  }

  function ligarDesligarMusica() {
    if (musicaLigada) {
      musica.pause();
    } else {
      musica.play();
    }
    setMusicaLigada(!musicaLigada);
  }

  // Anda uma casa no mapa (dx = esquerda/direita, dy = cima/baixo)
  function mover(dx: number, dy: number) {
    if (objetoAtual) return; // não anda enquanto escolhe a lixeira
    const nova = { x: jogador.x + dx, y: jogador.y + dy };
    if (nova.x < 0 || nova.y < 0 || nova.x >= COLUNAS || nova.y >= LINHAS) return; // fora do mapa
    if (ehObstaculo(nova)) return; // casa ou árvore no caminho
    setJogador(nova);
    const achou = mapa.objetos.find((o) => mesmaPosicao(o, nova));
    if (achou) {
      tocar(somClique);
      setObjetoAtual(achou);
    }
  }

  // No computador, também dá para andar com as setas do teclado
  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    function teclado(e: KeyboardEvent) {
      const direcoes: Record<string, [number, number]> = {
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
      };
      const d = direcoes[e.key];
      if (d) {
        e.preventDefault();
        mover(d[0], d[1]);
      }
    }
    window.addEventListener("keydown", teclado);
    return () => window.removeEventListener("keydown", teclado);
  });

  function escolherLixeira(tipo: Lixeira) {
    if (!objetoAtual || acertou !== null) return; // já respondeu
    if (tipo === objetoAtual.lixeira) {
      tocar(somAcerto);
      setPontos(pontos + 1);
      setAcertou(true);
      setMensagem("Muito bem! ♻️ " + objetoAtual.explicacao);
    } else {
      tocar(somErro);
      setAcertou(false);
      setMensagem("Ops! ❌ " + objetoAtual.explicacao);
    }
  }

  // Depois da mensagem: tira o objeto do mapa e volta a andar
  function continuar() {
    if (!objetoAtual) return;
    tocar(somClique);
    setMapa({ ...mapa, objetos: mapa.objetos.filter((o) => o.id !== objetoAtual.id) });
    setEncontrados(encontrados + 1);
    setObjetoAtual(null);
    setMensagem("");
    setAcertou(null);
  }

  function jogarDeNovo() {
    tocar(somClique);
    setMensagemEducativa(sortearMensagem());
    setMostrarMensagem(true);
    setMapa(criarMapa());
    setJogador(INICIO);
    setObjetoAtual(null);
    setEncontrados(0);
    setPontos(0);
    setMensagem("");
    setAcertou(null);
  }

  const acabou = comecou && mapa.objetos.length === 0;

  // ===== TELA DA LOGO + MENSAGEM EDUCATIVA =====
  if (mostrarMensagem) {
    return (
      <View style={estilos.tela}>
        {/* Logo da Cooperativa Ecolimpo */}
        <View style={estilos.logo}>
          <Image
            source={require("../../assets/images/logo-ecolimpo.png")}
            style={estilos.logoImagem}
            resizeMode="contain"
          />
        </View>
        <View style={estilos.caixaRegras}>
          <Text style={estilos.subtitulo}>Você sabia? 💡</Text>
          <Text style={estilos.texto}>{mensagemEducativa}</Text>
        </View>
        <Pressable style={estilos.botao} onPress={irParaOJogo}>
          <Text style={estilos.textoBotao}>Vamos jogar!</Text>
        </Pressable>
      </View>
    );
  }

  // ===== TELA INICIAL =====
  if (!comecou) {
    return (
      <View style={estilos.tela}>
        <Text style={estilos.emoji}>♻️</Text>
        <Text style={estilos.titulo}>Coleta Game</Text>
        <Text style={estilos.texto}>Ajude a limpar o seu bairro!</Text>
        <View style={estilos.caixaRegras}>
          <Text style={estilos.texto}>1. Ande pelo mapa com as setas.</Text>
          <Text style={estilos.texto}>2. Encontre o lixo jogado na rua, na calçada e na praça.</Text>
          <Text style={estilos.texto}>3. Escolha a lixeira certa para cada um.</Text>
          <Text style={estilos.texto}>4. Cuidado com as pegadinhas! Nem tudo é reciclável.</Text>
        </View>
        <Pressable style={estilos.botao} onPress={comecar}>
          <Text style={estilos.textoBotao}>Começar (2D)</Text>
        </Pressable>
        <Pressable style={[estilos.botao, { backgroundColor: CORES.azul }]} onPress={() => router.push("/jogo3d")}>
          <Text style={[estilos.textoBotao, { color: CORES.branco }]}>Jogar em 3D (novo!) 🎮</Text>
        </Pressable>
      </View>
    );
  }

  // ===== FIM DE JOGO =====
  if (acabou) {
    return (
      <View style={estilos.tela}>
        <Text style={estilos.titulo}>Fim de jogo! 🎉</Text>
        <Text style={estilos.texto}>Você deixou o bairro limpinho!</Text>
        <Text style={estilos.texto}>
          Acertou {pontos} de {QUANTIDADE_OBJETOS}.
        </Text>
        <Pressable style={estilos.botao} onPress={jogarDeNovo}>
          <Text style={estilos.textoBotao}>Jogar de novo</Text>
        </Pressable>
      </View>
    );
  }

  // ===== JOGO COM O MAPA =====
  return (
    <ScrollView contentContainerStyle={estilos.telaJogo}>
      <Pressable style={estilos.botaoMusica} onPress={ligarDesligarMusica}>
        <Text style={estilos.textoBotaoMusica}>{musicaLigada ? "🔊 Música" : "🔇 Música"}</Text>
      </Pressable>
      <Text style={estilos.titulo}>Coleta Game ♻️</Text>
      <Text style={estilos.texto}>
        Pontos: {pontos} | Encontrados: {encontrados} de {QUANTIDADE_OBJETOS}
      </Text>

      {/* O mapa do bairro */}
      <View style={estilos.mapa}>
        {Array.from({ length: LINHAS }).map((_, y) => (
          <View key={y} style={estilos.linhaMapa}>
            {Array.from({ length: COLUNAS }).map((_, x) => {
              const pos = { x, y };
              let desenho: ImageSourcePropType | null = null;
              if (mesmaPosicao(pos, jogador)) desenho = IMG_JOGADOR;
              else if (BAIRRO[y][x] === "A") desenho = IMG_ARVORE;
              else desenho = mapa.objetos.find((o) => mesmaPosicao(o, pos))?.imagem ?? null;
              return (
                <View
                  key={x}
                  style={[
                    estilos.celula,
                    { width: tamanhoCelula, height: tamanhoCelula },
                  ]}
                >
                  {/* Chão do bairro */}
                  <Image source={pisoDe(x, y)} style={estilos.piso} />
                  {desenho && (
                    <Image source={desenho} style={{ width: tamanhoCelula * 0.85, height: tamanhoCelula * 0.85 }} />
                  )}
                </View>
              );
            })}
          </View>
        ))}
      </View>

      {objetoAtual ? (
        // Pegou um objeto: escolher a lixeira
        <View style={estilos.painel}>
          <Text style={estilos.texto}>Você encontrou:</Text>
          <Image source={objetoAtual.imagem} style={estilos.imagemObjeto} />
          <Text style={estilos.nomeItem}>{objetoAtual.nome}</Text>
          {mensagem === "" ? (
            <>
              <Text style={estilos.texto}>Em qual lixeira vai?</Text>
              <View style={estilos.lixeiras}>
                {LIXEIRAS.map((l) => (
                  <Pressable
                    key={l.tipo}
                    style={[estilos.lixeiraPequena, { backgroundColor: l.cor }]}
                    onPress={() => escolherLixeira(l.tipo)}
                  >
                    <Image source={IMG_LIXEIRA} style={estilos.iconeLixeira} />
                    <Text style={estilos.textoLixeiraPequena}>{l.nome}</Text>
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
      ) : (
        // Andando: setas na tela
        <View style={estilos.controles}>
          <Pressable style={estilos.seta} onPress={() => mover(0, -1)}>
            <Text style={estilos.textoSeta}>⬆️</Text>
          </Pressable>
          <View style={estilos.linhaSetas}>
            <Pressable style={estilos.seta} onPress={() => mover(-1, 0)}>
              <Text style={estilos.textoSeta}>⬅️</Text>
            </Pressable>
            <Pressable style={estilos.seta} onPress={() => mover(0, 1)}>
              <Text style={estilos.textoSeta}>⬇️</Text>
            </Pressable>
            <Pressable style={estilos.seta} onPress={() => mover(1, 0)}>
              <Text style={estilos.textoSeta}>➡️</Text>
            </Pressable>
          </View>
          <Text style={estilos.dica}>Ande até um objeto para pegar. No computador, use as setas do teclado.</Text>
        </View>
      )}
    </ScrollView>
  );
}

// Cores da Cooperativa Ecolimpo (azul, verde e preto)
// Cores tiradas da logo oficial.
const CORES = {
  azul: "#0E52B3", // azul da logo
  verde: "#A9CF46", // verde da folhinha da logo
  preto: "#1B1B1B",
  fundo: "#F3F8F5", // um branco bem clarinho, puxado para o verde
  branco: "#FFFFFF",
};

const estilos = StyleSheet.create({
  tela: { flex: 1, alignItems: "center", justifyContent: "center", padding: 20, backgroundColor: CORES.fundo },
  telaJogo: { flexGrow: 1, alignItems: "center", padding: 16, paddingTop: 56, backgroundColor: CORES.fundo },
  titulo: { fontSize: 30, fontWeight: "bold", marginBottom: 8, color: CORES.azul },
  subtitulo: { fontSize: 22, fontWeight: "bold", textAlign: "center", color: CORES.azul, marginBottom: 6 },
  texto: { fontSize: 18, textAlign: "center", marginVertical: 4, color: CORES.preto },
  dica: { fontSize: 14, textAlign: "center", marginTop: 8, color: CORES.preto, maxWidth: 360 },
  emoji: { fontSize: 90, marginTop: 16 },
  imagemObjeto: { width: 80, height: 80 },
  iconeLixeira: { width: 30, height: 30 },
  nomeItem: { fontSize: 22, fontWeight: "bold", textAlign: "center", color: CORES.preto },
  logo: { backgroundColor: CORES.branco, borderRadius: 16, padding: 12, marginBottom: 8, width: "100%", maxWidth: 420, alignItems: "center" },
  logoImagem: { width: "100%", height: 100 },
  mapa: { marginTop: 8, borderWidth: 3, borderColor: CORES.preto, borderRadius: 8, overflow: "hidden" },
  linhaMapa: { flexDirection: "row" },
  celula: { alignItems: "center", justifyContent: "center" },
  piso: { position: "absolute", width: "100%", height: "100%" },
  controles: { alignItems: "center", marginTop: 12 },
  linhaSetas: { flexDirection: "row" },
  seta: { width: 64, height: 64, margin: 4, borderRadius: 12, backgroundColor: CORES.branco, borderWidth: 2, borderColor: CORES.azul, alignItems: "center", justifyContent: "center" },
  textoSeta: { fontSize: 30 },
  painel: { marginTop: 12, alignItems: "center", maxWidth: 420 },
  lixeiras: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", marginTop: 8 },
  lixeiraPequena: { width: 70, height: 70, margin: 4, borderRadius: 10, alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: CORES.preto },
  textoLixeiraPequena: { color: CORES.branco, fontSize: 12, fontWeight: "bold", textAlign: "center" },
  botaoMusica: { position: "absolute", top: 12, right: 12, backgroundColor: CORES.branco, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 20, borderWidth: 2, borderColor: CORES.azul, zIndex: 1 },
  textoBotaoMusica: { fontSize: 16, color: CORES.azul, fontWeight: "bold" },
  caixaRegras: { marginVertical: 16, padding: 16, borderRadius: 12, backgroundColor: CORES.branco, maxWidth: 420, borderWidth: 2, borderColor: CORES.verde },
  caixaMensagem: { marginTop: 12, padding: 16, borderRadius: 12, maxWidth: 400, alignItems: "center", borderWidth: 2, borderColor: CORES.preto },
  botao: { marginTop: 12, backgroundColor: CORES.verde, paddingVertical: 12, paddingHorizontal: 28, borderRadius: 8, borderWidth: 2, borderColor: CORES.preto },
  textoBotao: { color: CORES.preto, fontSize: 18, fontWeight: "bold" }, // texto preto: lê melhor no verde claro
});
