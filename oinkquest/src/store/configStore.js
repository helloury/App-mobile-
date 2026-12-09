import { CHAVES, carregarDado, salvarDado } from './storage';

const PADRAO = {
  onboardingConcluido: false,
  diaVirada: 1,
  salarioCentavos: 0,
  lancamentosFixos: [],
  tetoManualCentavos: null,
};

let config = { ...PADRAO };
const ouvintes = new Set();

function persistir() {
  const gravacao = salvarDado(CHAVES.config, config);
  ouvintes.forEach((fn) => fn());
  return gravacao;
}

// Valores derivados: nunca são salvos, sempre calculados a partir dos lançamentos.
export function calcularResumo(cfg) {
  const lista = Array.isArray(cfg?.lancamentosFixos) ? cfg.lancamentosFixos : [];
  const salario = Number(cfg?.salarioCentavos) || 0;

  const soma = (filtro) =>
    lista.filter(filtro).reduce((acc, l) => acc + (Number(l.valorCentavos) || 0), 0);

  const rendasExtras = soma((l) => l.tipo === 'renda');
  const gastosFixos = soma((l) => l.tipo === 'gasto');
  const rendaTotal = salario + rendasExtras;
  const tetoCalculado = Math.max(0, rendaTotal - gastosFixos);

  return {
    rendaTotal,
    gastosFixos,
    moradia: soma((l) => l.grupo === 'moradia'),
    contas: soma((l) => l.grupo === 'contas'),
    streamings: soma((l) => l.grupo === 'streamings'),
    tetoCalculado,
    teto: tetoCalculado,
  };
}

export const configStore = {
  async carregar() {
    const salvo = await carregarDado(CHAVES.config, {});
    const valido = salvo && typeof salvo === 'object' && !Array.isArray(salvo) ? salvo : {};
    config = {
      ...PADRAO,
      ...valido,
      diaVirada: Math.min(31, Math.max(1, Number(valido.diaVirada) || 1)),
      salarioCentavos: Math.max(0, Math.round(Number(valido.salarioCentavos) || 0)),
      lancamentosFixos: Array.isArray(valido.lancamentosFixos) ? valido.lancamentosFixos : [],
    };
    ouvintes.forEach((fn) => fn());
  },
  obter() {
    return config;
  },
  inscrever(fn) {
    ouvintes.add(fn);
    return () => ouvintes.delete(fn);
  },
  // CREATE (fim do onboarding)
  concluirOnboarding({ salarioCentavos, lancamentosFixos, diaVirada }) {
    config = {
      ...PADRAO,
      salarioCentavos: Math.max(0, Math.round(Number(salarioCentavos) || 0)),
      lancamentosFixos: Array.isArray(lancamentosFixos) ? lancamentosFixos : [],
      diaVirada: Math.min(31, Math.max(1, Number(diaVirada) || 1)),
      onboardingConcluido: true,
    };
    return persistir();
  },
  // UPDATE (tela "Editar configuração")
  atualizarConfiguracao({ salarioCentavos, lancamentosFixos, diaVirada }) {
    config = {
      ...config,
      salarioCentavos: Math.max(0, Math.round(Number(salarioCentavos) || 0)),
      lancamentosFixos: Array.isArray(lancamentosFixos) ? lancamentosFixos : [],
      diaVirada: Math.min(31, Math.max(1, Number(diaVirada) || 1)),
      tetoManualCentavos: null,
    };
    return persistir();
  },
};