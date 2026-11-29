import { Stack } from "expo-router";

// Layout simples: sem barra de abas e sem cabeçalho,
// para o jogo ocupar a tela inteira.
export default function Layout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
