import { useAudioPlayer } from "expo-audio";
import { useEffect, useState } from "react";
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";

// As lixeiras do jogo
type Lixeira = "papel" | "plastico" | "metal" | "vidro" | "comum";

// Cada objeto do jogo
type Item = {
  nome: string;
  emoji: string;
  lixeira: Lixeira; // a lixeira certa
  explicacao: string; // mensagem que aparece depois
};

const ITENS: Item[] = [
  // Plástico
  { nome: "Garrafa PET", emoji: "🧴", lixeira: "plastico", explicacao: "Garrafa PET é plástico. Vai na lixeira vermelha." },
  { nome: "Sacola plástica", emoji: "🛍️", lixeira: "plastico", explicacao: "Sacola plástica vai na lixeira vermelha." },
  { nome: "Copo plástico limpo", emoji: "🥤", lixeira: "plastico", explicacao: "Copo plástico limpo é reciclável. Lixeira vermelha." },
  // Papel
  { nome: "Caixa de papelão", emoji: "📦", lixeira: "papel", explicacao: "Papelão limpo e seco é papel. Vai na lixeira azul." },
  { nome: "Jornal", emoji: "📰", lixeira: "papel", explicacao: "Jornal é papel. Vai na lixeira azul." },
  { nome: "Caderno usado", emoji: "📓", lixeira: "papel", explicacao: "Caderno usado é papel. Vai na lixeira azul." },
  // Metal
  { nome: "Lata de extrato de tomate", emoji: "🥫", lixeira: "metal", explicacao: "Lata de conserva é metal. Lave e coloque na lixeira amarela." },
  { nome: "Panela velha de alumínio", emoji: "🍳", lixeira: "metal", explicacao: "Panela de alumínio é metal. Lixeira amarela." },
  // Vidro
  { nome: "Pote de vidro", emoji: "🫙", lixeira: "vidro", explicacao: "Pote de vidro limpo vai na lixeira verde." },
  { nome: "Garrafa de vidro", emoji: "🍾", lixeira: "vidro", explicacao: "Garrafa de vidro vai na lixeira verde." },
  // Pegadinhas: parecem recicláveis, mas não são
  { nome: "Caixa de pizza engordurada", emoji: "🍕", lixeira: "comum", explicacao: "Pegadinha! Papelão com gordura não é reciclável: a gordura estraga o papel." },
  { nome: "Papel higiênico usado", emoji: "🧻", lixeira: "comum", explicacao: "Pegadinha! Papel higiênico usado não é reciclável." },
  { nome: "Espelho", emoji: "🪞", lixeira: "comum", explicacao: "Pegadinha! Espelho não se recicla junto com o vidro comum." },
  { nome: "Esponja de cozinha", emoji: "🧽", lixeira: "comum", explicacao: "Pegadinha! Esponja de cozinha usada não é reciclável." },
  { nome: "Xícara de cerâmica", emoji: "☕", lixeira: "comum", explicacao: "Pegadinha! Cerâmica parece vidro, mas não é reciclada junto com ele." },
  { nome: "Foto revelada", emoji: "🖼️", lixeira: "comum", explicacao: "Pegadinha! Foto revelada tem produtos químicos e não vai no papel." },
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

// ===== MAPA =====
const COLUNAS = 8;
const LINHAS = 8;
const QUANTIDADE_OBJETOS = 8; // quantos objetos aparecem em cada partida
const QUANTIDADE_ARVORES = 8; // árvores são obstáculos: não dá para passar

type Posicao = { x: number; y: number };
type ObjetoNoMapa = Item & Posicao & { id: number };
type Mapa = { arvores: Posicao[]; objetos: ObjetoNoMapa[] };

const INICIO: Posicao = { x: 0, y: 0 }; // onde o jogador começa

function mesmaPosicao(a: Posicao, b: Posicao) {
  return a.x === b.x && a.y === b.y;
}

// Confere se o jogador consegue chegar em todos os objetos (sem ficar preso pelas árvores)
function todosAlcancaveis(arvores: Posicao[], objetos: Posicao[]) {
  const visitados = new Set<string>([`${INICIO.x},${INICIO.y}`]);
  const fila: Posicao[] = [INICIO];
  while (fila.length > 0) {
    const p = fila.shift()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = { x: p.x + dx, y: p.y + dy };
      const chave = `${n.x},${n.y}`;
      const fora = n.x < 0 || n.y < 0 || n.x >= COLUNAS || n.y >= LINHAS;
      if (fora || visitados.has(chave) || arvores.some((a) => mesmaPosicao(a, n))) continue;
      visitados.add(chave);
      fila.push(n);
    }
  }
  return objetos.every((o) => visitados.has(`${o.x},${o.y}`));
}

// Cria um mapa novo: espalha objetos e árvores em lugares sorteados
function criarMapa(): Mapa {
  const livres: Posicao[] = [];
  for (let y = 0; y < LINHAS; y++) {
    for (let x = 0; x < COLUNAS; x++) {
      if (!mesmaPosicao({ x, y }, INICIO)) livres.push({ x, y });
    }
  }
  while (true) {
    const posicoes = embaralhar(livres);
    const escolhidos = embaralhar(ITENS).slice(0, QUANTIDADE_OBJETOS);
    const objetos = escolhidos.map((item, i) => ({ ...item, ...posicoes[i], id: i }));
    const arvores = posicoes.slice(QUANTIDADE_OBJETOS, QUANTIDADE_OBJETOS + QUANTIDADE_ARVORES);
    if (todosAlcancaveis(arvores, objetos)) return { arvores, objetos };
  }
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
    if (mapa.arvores.some((a) => mesmaPosicao(a, nova))) return; // árvore no caminho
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
        <Text style={estilos.texto}>Ajude a limpar o bairro!</Text>
        <View style={estilos.caixaRegras}>
          <Text style={estilos.texto}>1. Ande pelo mapa com as setas.</Text>
          <Text style={estilos.texto}>2. Encontre os objetos jogados no chão.</Text>
          <Text style={estilos.texto}>3. Escolha a lixeira certa para cada um.</Text>
          <Text style={estilos.texto}>4. Cuidado com as pegadinhas! Nem tudo é reciclável.</Text>
        </View>
        <Pressable style={estilos.botao} onPress={comecar}>
          <Text style={estilos.textoBotao}>Começar</Text>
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

      {/* O mapa: um quadriculado de grama */}
      <View style={estilos.mapa}>
        {Array.from({ length: LINHAS }).map((_, y) => (
          <View key={y} style={estilos.linhaMapa}>
            {Array.from({ length: COLUNAS }).map((_, x) => {
              const pos = { x, y };
              let conteudo = "";
              if (mesmaPosicao(pos, jogador)) conteudo = "🧒";
              else if (mapa.arvores.some((a) => mesmaPosicao(a, pos))) conteudo = "🌳";
              else conteudo = mapa.objetos.find((o) => mesmaPosicao(o, pos))?.emoji ?? "";
              return (
                <View
                  key={x}
                  style={[
                    estilos.celula,
                    {
                      width: tamanhoCelula,
                      height: tamanhoCelula,
                      backgroundColor: (x + y) % 2 === 0 ? "#CFE9A6" : "#BFE08C",
                    },
                  ]}
                >
                  <Text style={{ fontSize: tamanhoCelula * 0.6 }}>{conteudo}</Text>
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
          <Text style={estilos.emojiMedio}>{objetoAtual.emoji}</Text>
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
                    <Text style={estilos.textoLixeiraPequena}>🗑️</Text>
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
  emojiMedio: { fontSize: 56 },
  nomeItem: { fontSize: 22, fontWeight: "bold", textAlign: "center", color: CORES.preto },
  logo: { backgroundColor: CORES.branco, borderRadius: 16, padding: 12, marginBottom: 8, width: "100%", maxWidth: 420, alignItems: "center" },
  logoImagem: { width: "100%", height: 100 },
  mapa: { marginTop: 8, borderWidth: 3, borderColor: CORES.preto, borderRadius: 8, overflow: "hidden" },
  linhaMapa: { flexDirection: "row" },
  celula: { alignItems: "center", justifyContent: "center" },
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
