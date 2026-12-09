import { CHAVES, carregarDado, salvarDado } from './storage';
import { hojeISO } from '../utils/datas';

// Gasto: { id, titulo, categoriaId, valorCentavos, dataGasto: "AAAA-MM-DD", criadoEm: timestamp }
let gastos = [];
const ouvintes = new Set();

function persistir() {
  const gravacao = salvarDado(CHAVES.gastos, gastos);
  ouvintes.forEach((fn) => fn());
  return gravacao;
}

export function somar(lista) {
  return (Array.isArray(lista) ? lista : []).reduce(
    (acc, g) => acc + (Number(g?.valorCentavos) || 0),
    0
  );
}

export const gastosStore = {
  async carregar() {
    const salvo = await carregarDado(CHAVES.gastos, []);
    gastos = Array.isArray(salvo)
      ? salvo.filter((g) => g && typeof g === 'object' && typeof g.id === 'string')
      : [];
    ouvintes.forEach((fn) => fn());
  },
  obterGastos() {
    return gastos;
  },
  inscrever(fn) {
    ouvintes.add(fn);
    return () => ouvintes.delete(fn);
  },
  // CREATE
  adicionarGasto(gasto) {
    const novo = {
      criadoEm: Date.now(),
      dataGasto: hojeISO(),
      ...gasto,
      valorCentavos: Math.max(0, Math.round(Number(gasto.valorCentavos) || 0)),
    };
    gastos = [novo, ...gastos];
    return persistir();
  },
  // UPDATE
  atualizarGasto(id, mudancas) {
    gastos = gastos.map((g) => (g.id === id ? { ...g, ...mudancas } : g));
    return persistir();
  },
  // DELETE
  removerGasto(id) {
    gastos = gastos.filter((g) => g.id !== id);
    return persistir();
  },
};