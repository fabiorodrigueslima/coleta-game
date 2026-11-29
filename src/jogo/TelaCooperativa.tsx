// Tela que aparece quando a criança entrega o material:
// 1) a esteira da Cooperativa Ecolimpo, com os cooperados separando
// 2) quanto o material vale e quanto isso vira de renda
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Image, LayoutChangeEvent, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { calcularGanho, FAMILIAS, MATERIAIS, peso, reais } from "./cooperativa";
import { CORES, Item } from "./dados";

const NATIVO = Platform.OS !== "web"; // a animação roda mais leve no celular
const TAM_ITEM = 36;
const ALTURA_CENA = 230;
const Y_ITEM = 48; // altura onde o objeto anda em cima da esteira
const Y_SACO = 150; // onde ficam os sacos de cada material
const TEMPO_NA_ESTEIRA = 1800; // milissegundos para atravessar a esteira
const INTERVALO = 900; // tempo entre um objeto e o próximo

type Props = {
  separados: Item[]; // os recicláveis que a criança separou certo
  onde: "cooperativa" | "caminhao";
  onContinuar: () => void;
  onCaiu?: () => void; // som quando um objeto cai no saco
};

// ===== Cooperado (bonequinho de blocos, igual ao estilo do jogo) =====
function Cooperado({ esquerda, atraso }: { esquerda: number; atraso: number }) {
  const braco = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.delay(atraso),
        Animated.timing(braco, { toValue: 1, duration: 350, useNativeDriver: NATIVO }),
        Animated.timing(braco, { toValue: 0, duration: 350, useNativeDriver: NATIVO }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [braco, atraso]);
  const giro = braco.interpolate({ inputRange: [0, 1], outputRange: ["-35deg", "35deg"] });
  return (
    <View style={[estilos.cooperado, { left: esquerda - 20 }]}>
      <View style={estilos.bone} />
      <View style={estilos.cabeca} />
      <View style={estilos.corpo}>
        <Animated.View style={[estilos.braco, { left: -8, transform: [{ rotate: giro }] }]} />
        <Animated.View style={[estilos.braco, { right: -8, transform: [{ rotate: giro }] }]} />
      </View>
    </View>
  );
}

// ===== Faixas da esteira andando =====
function Esteira() {
  const anda = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const anim = Animated.loop(
      Animated.timing(anda, { toValue: 1, duration: 500, easing: Easing.linear, useNativeDriver: NATIVO })
    );
    anim.start();
    return () => anim.stop();
  }, [anda]);
  const x = anda.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] });
  return (
    <View style={estilos.esteira}>
      <Animated.View style={[estilos.faixas, { transform: [{ translateX: x }] }]}>
        {Array.from({ length: 40 }).map((_, i) => (
          <View key={i} style={estilos.faixa} />
        ))}
      </Animated.View>
    </View>
  );
}

export default function TelaCooperativa({ separados, onde, onContinuar, onCaiu }: Props) {
  const [largura, setLargura] = useState(0);
  const [fase, setFase] = useState<"esteira" | "resultado">(separados.length === 0 ? "resultado" : "esteira");
  const [nosSacos, setNosSacos] = useState<Record<string, number>>({});
  const progresso = useRef(separados.map(() => new Animated.Value(0))).current;
  const ganho = calcularGanho(separados);

  // Começa a animação quando já sabemos a largura da cena
  useEffect(() => {
    if (largura === 0 || fase !== "esteira") return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    separados.forEach((item, i) => {
      timers.push(
        setTimeout(() => {
          Animated.sequence([
            Animated.timing(progresso[i], { toValue: 1, duration: TEMPO_NA_ESTEIRA, easing: Easing.linear, useNativeDriver: NATIVO }),
            Animated.timing(progresso[i], { toValue: 2, duration: 380, easing: Easing.in(Easing.quad), useNativeDriver: NATIVO }),
          ]).start(({ finished }) => {
            if (!finished) return;
            onCaiu?.();
            setNosSacos((s) => ({ ...s, [item.lixeira]: (s[item.lixeira] ?? 0) + 1 }));
          });
        }, i * INTERVALO)
      );
    });
    // Quando o último objeto cair, mostra o resultado
    const fim = (separados.length - 1) * INTERVALO + TEMPO_NA_ESTEIRA + 380 + 900;
    timers.push(setTimeout(() => setFase("resultado"), fim));
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [largura, fase]);

  function medir(e: LayoutChangeEvent) {
    if (largura === 0) setLargura(e.nativeEvent.layout.width);
  }

  // Centro de cada saco (4 colunas iguais)
  const centroDoSaco = (tipo: string) => {
    const i = MATERIAIS.findIndex((m) => m.tipo === tipo);
    return (largura * (i + 0.5)) / 4;
  };

  return (
    <View style={estilos.fundoEscuro}>
      {/* rola a tela se o celular estiver deitado e o cartão não couber */}
      <ScrollView style={{ width: "100%" }} contentContainerStyle={estilos.rolagem}>
      <View style={estilos.cartao}>
        <Text style={estilos.titulo}>Na Cooperativa Ecolimpo 🏭</Text>

        {fase === "esteira" ? (
          <>
            <Text style={estilos.texto}>
              {onde === "caminhao"
                ? "O caminhão levou o material até o galpão. Agora os cooperados separam tudo na esteira!"
                : "Os cooperados estão separando o seu material na esteira!"}
            </Text>

            <View style={estilos.cena} onLayout={medir}>
              {largura > 0 && (
                <>
                  <Cooperado esquerda={largura * 0.3} atraso={0} />
                  <Cooperado esquerda={largura * 0.72} atraso={200} />
                  <Esteira />
                  {/* sacos de cada material */}
                  {MATERIAIS.map((m) => (
                    <View key={m.tipo} style={[estilos.saco, { left: centroDoSaco(m.tipo) - 30, backgroundColor: m.cor }]}>
                      <Text style={estilos.textoSaco}>{m.nome}</Text>
                      <Text style={estilos.numeroSaco}>{nosSacos[m.tipo] ?? 0}</Text>
                    </View>
                  ))}
                  {/* objetos andando na esteira e caindo no saco certo */}
                  {separados.map((item, i) => {
                    const destino = centroDoSaco(item.lixeira) - TAM_ITEM / 2;
                    const p = progresso[i];
                    const x = p.interpolate({ inputRange: [0, 1, 2], outputRange: [-TAM_ITEM, destino, destino] });
                    const y = p.interpolate({ inputRange: [0, 1, 2], outputRange: [0, 0, Y_SACO - Y_ITEM + 10] });
                    const opacidade = p.interpolate({ inputRange: [0, 0.05, 1.85, 2], outputRange: [0, 1, 1, 0] });
                    return (
                      <Animated.View
                        key={i}
                        style={[estilos.item, { opacity: opacidade, transform: [{ translateX: x }, { translateY: y }] }]}
                      >
                        <Image source={item.imagem} style={{ width: TAM_ITEM, height: TAM_ITEM }} resizeMode="contain" />
                      </Animated.View>
                    );
                  })}
                </>
              )}
            </View>

            <Pressable style={[estilos.botao, estilos.botaoPular]} onPress={() => setFase("resultado")}>
              <Text style={estilos.textoBotaoPular}>Pular ⏩</Text>
            </Pressable>
          </>
        ) : separados.length === 0 ? (
          <>
            <Text style={estilos.texto}>
              Desta vez nenhum reciclável chegou separado do jeito certo. 😕 Material misturado dá mais trabalho e
              muitas vezes não pode ser vendido.
            </Text>
            <Text style={estilos.textoForte}>Tente de novo e ajude os cooperados! 💪</Text>
            <Pressable style={estilos.botao} onPress={onContinuar}>
              <Text style={estilos.textoBotao}>Continuar</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Text style={estilos.texto}>Você separou certinho:</Text>
            <View style={estilos.tabela}>
              {ganho.porMaterial
                .filter((m) => m.quantidade > 0)
                .map((m) => (
                  <View key={m.tipo} style={estilos.linha}>
                    <View style={[estilos.bolinha, { backgroundColor: m.cor }]} />
                    <Text style={estilos.celulaNome}>
                      {m.nome} ({m.quantidade})
                    </Text>
                    <Text style={estilos.celula}>{peso(m.kg)}</Text>
                    <Text style={estilos.celulaValor}>{reais(m.valor)}</Text>
                  </View>
                ))}
              <View style={[estilos.linha, estilos.linhaTotal]}>
                <Text style={[estilos.celulaNome, estilos.negrito]}>Total</Text>
                <Text style={[estilos.celula, estilos.negrito]}>{peso(ganho.kg)}</Text>
                <Text style={[estilos.celulaValor, estilos.negrito]}>{reais(ganho.valor)}</Text>
              </View>
            </View>

            <View style={estilos.destaque}>
              <Text style={estilos.textoDestaque}>
                Parece pouco? Imagine {FAMILIAS.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")} famílias separando assim toda semana:
              </Text>
              <Text style={estilos.valorGrande}>{reais(ganho.valorNoMes)} por mês</Text>
              <Text style={estilos.textoDestaque}>
                Esse dinheiro vira trabalho e renda para as famílias dos cooperados da Ecolimpo. 💚
              </Text>
            </View>
            <Text style={estilos.aviso}>Valores aproximados.</Text>

            <Pressable style={estilos.botao} onPress={onContinuar}>
              <Text style={estilos.textoBotao}>Continuar</Text>
            </Pressable>
          </>
        )}
      </View>
      </ScrollView>
    </View>
  );
}

const estilos = StyleSheet.create({
  fundoEscuro: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.45)", alignItems: "center", justifyContent: "center" },
  rolagem: { flexGrow: 1, alignItems: "center", justifyContent: "center", padding: 16 },
  cartao: { backgroundColor: CORES.fundo, borderRadius: 16, padding: 18, maxWidth: 440, width: "100%", alignItems: "center", borderWidth: 3, borderColor: CORES.preto },
  titulo: { fontSize: 24, fontWeight: "bold", color: CORES.azul, marginBottom: 6, textAlign: "center" },
  texto: { fontSize: 16, textAlign: "center", marginVertical: 4, color: CORES.preto },
  textoForte: { fontSize: 16, textAlign: "center", color: CORES.azul, fontWeight: "bold", marginVertical: 6 },
  // cena da esteira
  cena: { width: "100%", height: ALTURA_CENA, marginTop: 8, backgroundColor: "#E9EEF2", borderRadius: 10, borderWidth: 2, borderColor: "#B8C2CC", overflow: "hidden" },
  cooperado: { position: "absolute", top: 18, width: 40, alignItems: "center" },
  bone: { width: 24, height: 7, backgroundColor: CORES.verde, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  cabeca: { width: 20, height: 20, backgroundColor: "#C98B5A" },
  corpo: { width: 30, height: 34, backgroundColor: CORES.azul },
  braco: { position: "absolute", top: 2, width: 8, height: 26, backgroundColor: "#C98B5A" },
  esteira: { position: "absolute", top: Y_ITEM + TAM_ITEM - 2, left: 0, right: 0, height: 22, backgroundColor: "#3A3F45", borderTopWidth: 3, borderBottomWidth: 3, borderColor: "#1B1B1B", overflow: "hidden" },
  faixas: { flexDirection: "row", height: "100%" },
  faixa: { width: 12, height: "100%", marginRight: 12, backgroundColor: "#565C63" },
  saco: { position: "absolute", top: Y_SACO, width: 60, height: 66, borderRadius: 12, borderWidth: 2, borderColor: CORES.preto, alignItems: "center", justifyContent: "center" },
  textoSaco: { color: CORES.branco, fontSize: 11, fontWeight: "bold" },
  numeroSaco: { color: CORES.branco, fontSize: 22, fontWeight: "bold" },
  item: { position: "absolute", top: Y_ITEM, left: 0, width: TAM_ITEM, height: TAM_ITEM },
  // resultado
  tabela: { width: "100%", marginTop: 6, borderWidth: 2, borderColor: CORES.preto, borderRadius: 10, overflow: "hidden", backgroundColor: CORES.branco },
  linha: { flexDirection: "row", alignItems: "center", paddingVertical: 7, paddingHorizontal: 10, borderBottomWidth: 1, borderColor: "#DDD" },
  linhaTotal: { backgroundColor: "#EAF4D3", borderBottomWidth: 0 },
  bolinha: { width: 12, height: 12, borderRadius: 6, marginRight: 8, borderWidth: 1, borderColor: CORES.preto },
  celulaNome: { flex: 1.4, fontSize: 15, color: CORES.preto },
  celula: { flex: 1, fontSize: 15, textAlign: "right", color: CORES.preto },
  celulaValor: { flex: 1.1, fontSize: 15, textAlign: "right", color: CORES.preto },
  negrito: { fontWeight: "bold" },
  destaque: { width: "100%", marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: CORES.verde, borderWidth: 2, borderColor: CORES.preto, alignItems: "center" },
  textoDestaque: { fontSize: 15, textAlign: "center", color: CORES.preto },
  valorGrande: { fontSize: 26, fontWeight: "bold", color: CORES.azul, marginVertical: 4, textAlign: "center" },
  aviso: { fontSize: 12, color: "#666", marginTop: 4 },
  botao: { marginTop: 12, backgroundColor: CORES.verde, paddingVertical: 12, paddingHorizontal: 28, borderRadius: 8, borderWidth: 2, borderColor: CORES.preto },
  textoBotao: { color: CORES.preto, fontSize: 18, fontWeight: "bold" },
  botaoPular: { backgroundColor: CORES.branco, paddingVertical: 8, paddingHorizontal: 18 },
  textoBotaoPular: { color: CORES.preto, fontSize: 15, fontWeight: "bold" },
});
