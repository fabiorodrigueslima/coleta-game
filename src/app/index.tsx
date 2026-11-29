import { useAudioPlayer } from "expo-audio";
import { useEffect, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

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

// Mistura a lista para cada partida ser diferente
function embaralhar(lista: Item[]): Item[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

export default function Jogo() {
  // Começa na ordem normal e mistura só depois que a tela abre.
  // (Se misturar antes, a versão web dá erro de "Hydration".)
  const [itens, setItens] = useState<Item[]>(ITENS);
  useEffect(() => {
    setItens(embaralhar(ITENS));
  }, []);
  const [posicao, setPosicao] = useState(0); // qual objeto está na tela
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

  function tocar(som: typeof somAcerto) {
    som.seekTo(0); // volta para o começo, para tocar de novo
    som.play();
  }

  const acabou = posicao >= itens.length;
  const item = itens[posicao];

  function escolherLixeira(tipo: Lixeira) {
    if (acertou !== null) return; // já respondeu este objeto
    if (tipo === item.lixeira) {
      tocar(somAcerto);
      setPontos(pontos + 1);
      setAcertou(true);
      setMensagem("Muito bem! ♻️ " + item.explicacao);
    } else {
      tocar(somErro);
      setAcertou(false);
      setMensagem("Ops! ❌ " + item.explicacao);
    }
  }

  function proximo() {
    tocar(somClique);
    setPosicao(posicao + 1);
    setMensagem("");
    setAcertou(null);
  }

  function jogarDeNovo() {
    tocar(somClique);
    setMensagemEducativa(sortearMensagem());
    setMostrarMensagem(true);
    setItens(embaralhar(ITENS));
    setPosicao(0);
    setPontos(0);
    setMensagem("");
    setAcertou(null);
  }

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

  if (!comecou) {
    return (
      <View style={estilos.tela}>
        <Text style={estilos.emoji}>♻️</Text>
        <Text style={estilos.titulo}>Coleta Game</Text>
        <Text style={estilos.texto}>Ajude a separar o lixo!</Text>
        <View style={estilos.caixaRegras}>
          <Text style={estilos.texto}>1. Veja o objeto que aparece na tela.</Text>
          <Text style={estilos.texto}>2. Toque na lixeira certa.</Text>
          <Text style={estilos.texto}>3. Cuidado com as pegadinhas! Nem tudo é reciclável.</Text>
        </View>
        <Pressable style={estilos.botao} onPress={comecar}>
          <Text style={estilos.textoBotao}>Começar</Text>
        </Pressable>
      </View>
    );
  }

  if (acabou) {
    return (
      <View style={estilos.tela}>
        <Text style={estilos.titulo}>Fim de jogo! 🎉</Text>
        <Text style={estilos.texto}>
          Você acertou {pontos} de {itens.length}.
        </Text>
        <Pressable style={estilos.botao} onPress={jogarDeNovo}>
          <Text style={estilos.textoBotao}>Jogar de novo</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={estilos.tela}>
      <Pressable style={estilos.botaoMusica} onPress={ligarDesligarMusica}>
        <Text style={estilos.textoBotaoMusica}>{musicaLigada ? "🔊 Música" : "🔇 Música"}</Text>
      </Pressable>
      <Text style={estilos.titulo}>Coleta Game ♻️</Text>
      <Text style={estilos.texto}>
        Pontos: {pontos} | Objeto {posicao + 1} de {itens.length}
      </Text>

      <Text style={estilos.emoji}>{item.emoji}</Text>
      <Text style={estilos.nomeItem}>{item.nome}</Text>
      <Text style={estilos.texto}>Em qual lixeira vai?</Text>

      <View style={estilos.lixeiras}>
        {LIXEIRAS.map((l) => (
          <Pressable
            key={l.tipo}
            style={[estilos.lixeira, { backgroundColor: l.cor }]}
            onPress={() => escolherLixeira(l.tipo)}
          >
            <Text style={estilos.textoLixeira}>🗑️</Text>
            <Text style={estilos.textoLixeira}>{l.nome}</Text>
          </Pressable>
        ))}
      </View>

      {mensagem !== "" && (
        <View style={[estilos.caixaMensagem, { backgroundColor: acertou ? "#d4f5dd" : "#fde2e2" }]}>
          <Text style={estilos.texto}>{mensagem}</Text>
          <Pressable style={estilos.botao} onPress={proximo}>
            <Text style={estilos.textoBotao}>Próximo</Text>
          </Pressable>
        </View>
      )}
    </View>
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
  titulo: { fontSize: 30, fontWeight: "bold", marginBottom: 8, color: CORES.azul },
  texto: { fontSize: 18, textAlign: "center", marginVertical: 4, color: CORES.preto },
  emoji: { fontSize: 90, marginTop: 16 },
  nomeItem: { fontSize: 22, fontWeight: "bold", textAlign: "center", color: CORES.preto },
  lixeiras: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", marginTop: 16 },
  lixeira: { width: 100, height: 100, margin: 6, borderRadius: 12, alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: CORES.preto },
  textoLixeira: { color: CORES.branco, fontSize: 16, fontWeight: "bold", textAlign: "center" },
  botaoMusica: { position: "absolute", top: 16, right: 16, backgroundColor: CORES.branco, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 20, borderWidth: 2, borderColor: CORES.azul },
  textoBotaoMusica: { fontSize: 16, color: CORES.azul, fontWeight: "bold" },
  logo: { backgroundColor: CORES.branco, borderRadius: 16, padding: 12, marginBottom: 8, width: "100%", maxWidth: 420, alignItems: "center" },
  logoImagem: { width: "100%", height: 100 },
  subtitulo: { fontSize: 22, fontWeight: "bold", textAlign: "center", color: CORES.azul, marginBottom: 6 },
  caixaRegras: { marginVertical: 16, padding: 16, borderRadius: 12, backgroundColor: CORES.branco, maxWidth: 420, borderWidth: 2, borderColor: CORES.verde },
  caixaMensagem: { marginTop: 16, padding: 16, borderRadius: 12, maxWidth: 400, alignItems: "center", borderWidth: 2, borderColor: CORES.preto },
  botao: { marginTop: 12, backgroundColor: CORES.verde, paddingVertical: 12, paddingHorizontal: 28, borderRadius: 8, borderWidth: 2, borderColor: CORES.preto },
  textoBotao: { color: CORES.preto, fontSize: 18, fontWeight: "bold" }, // texto preto: lê melhor no verde claro
});
