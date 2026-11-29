// Correção para o 3D funcionar no celular.
// A biblioteca "three" usa process.emitWarning para dar avisos,
// mas essa função não existe no celular. Aqui criamos uma versão vazia.
const proc: any = typeof process !== "undefined" ? process : ((globalThis as any).process = {});
if (typeof proc.emitWarning !== "function") proc.emitWarning = () => {};

export {};
