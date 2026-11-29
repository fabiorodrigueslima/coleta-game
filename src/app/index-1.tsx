import { useState } from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";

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
  { nome: "Garrafa PET", emoji: "🧴", lixeira: "plastico", explicacao: "Garrafa PET é plástico. Vai na lixeira vermelha." },
  { nome: "Caixa de papelão", emoji: "📦", lixeira: "papel", explicacao: "Papelão limpo e seco é papel. Vai na lixeira azul." },
  { nome: "Lata de refrigerante", emoji: "🥫", lixeira: "metal", explicacao: "Lata de alumínio é metal. Vai na lixeira amarela." },
  { nome: "Pote de vidro", emoji: "🫙", lixeira: "vidro", explicacao: "Pote de vidro limpo vai na lixeira verde." },
  // Pegadinhas: parecem recicláveis, mas não são
  { nome: "Guardanapo sujo", emoji: "🧻", lixeira: "comum", explicacao: "Pegadinha! Guardanapo sujo não é reciclável: a gordura estraga o papel." },
  { nome: "Espelho", emoji: "🪞", lixeira: "comum", explicacao: "Pegadinha! Espelho não se recicla junto com o vidro comum." },
];

const LIXEIRAS: { tipo: Lixeira; nome: string; cor: string }[] = [
  { tipo: "papel", nome: "Papel", cor: "#1e6fd9" },
  { tipo: "plastico", nome: "Plástico", cor: "#d92b2b" },
  { tipo: "metal", nome: "Metal", cor: "#e6b800" },
  { tipo: "vidro", nome: "Vidro", cor: "#1f9d55" },
  { tipo: "comum", nome: "Lixo comum", cor: "#7a7a7a" },
];

export default function Jogo() {
  const [posicao, setPosicao] = useState(0); // qual objeto está na tela
  const [pontos, setPontos] = useState(0);
  const [mensagem, setMensagem] = useState("");
  const [acertou, setAcertou] = useState<boolean | null>(null);

  const item = ITENS[posicao];
  const acabou = posicao >= ITENS.length;

  function escolherLixeira(tipo: Lixeira) {
    if (acertou !== null) return; // já respondeu este objeto
    if (tipo === item.lixeira) {
      setPontos(pontos + 1);
      setAcertou(true);
      setMensagem("Muito bem! ♻️ " + item.explicacao);
    } else {
      setAcertou(false);
      setMensagem("Ops! ❌ " + item.explicacao);
    }
  }

  function proximo() {
    setPosicao(posicao + 1);
    setMensagem("");
    setAcertou(null);
  }

  function jogarDeNovo() {
    setPosicao(0);
    setPontos(0);
    setMensagem("");
    setAcertou(null);
  }

  if (acabou) {
    return (
      <View style={estilos.tela}>
        <Text style={estilos.titulo}>Fim de jogo! 🎉</Text>
        <Text style={estilos.texto}>
          Você acertou {pontos} de {ITENS.length}.
        </Text>
        <Pressable style={estilos.botao} onPress={jogarDeNovo}>
          <Text style={estilos.textoBotao}>Jogar de novo</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={estilos.tela}>
      <Text style={estilos.titulo}>Coleta Game ♻️</Text>
      <Text style={estilos.texto}>Pontos: {pontos}</Text>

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

const estilos = StyleSheet.create({
  tela: { flex: 1, alignItems: "center", justifyContent: "center", padding: 20, backgroundColor: "#f4fbf6" },
  titulo: { fontSize: 28, fontWeight: "bold", marginBottom: 8 },
  texto: { fontSize: 18, textAlign: "center", marginVertical: 4 },
  emoji: { fontSize: 90, marginTop: 16 },
  nomeItem: { fontSize: 22, fontWeight: "bold" },
  lixeiras: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", marginTop: 16 },
  lixeira: { width: 100, height: 100, margin: 6, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  textoLixeira: { color: "#fff", fontSize: 16, fontWeight: "bold" },
  caixaMensagem: { marginTop: 16, padding: 16, borderRadius: 12, maxWidth: 400, alignItems: "center" },
  botao: { marginTop: 12, backgroundColor: "#1f9d55", paddingVertical: 10, paddingHorizontal: 24, borderRadius: 8 },
  textoBotao: { color: "#fff", fontSize: 18, fontWeight: "bold" },
});
