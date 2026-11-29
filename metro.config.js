// Configuração do Metro (o "empacotador" do Expo).
const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const config = getDefaultConfig(__dirname);

// O celular estava pegando o arquivo antigo "three.cjs", que só dá um aviso e trava.
// Aqui mandamos o Metro usar sempre a versão boa: "three.module.js".
const threeBom = path.resolve(__dirname, "node_modules/three/build/three.module.js");
const resolverOriginal = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === "three") {
    return { type: "sourceFile", filePath: threeBom };
  }
  return (resolverOriginal ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = config;
