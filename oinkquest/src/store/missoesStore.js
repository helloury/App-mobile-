// src/store/missoesStore.js
import AsyncStorage from '@react-native-async-storage/async-storage';
import { gastosStore } from './gastosStore';
import { categoriasStore } from './categoriasStore';
import { metasStore } from './metasStore';
import { configStore } from './configStore';

const CHAVE_MISSOES = '@oinkquest_missoes_v1';

const CATALOGO_MISSOES = [
  {
    id: 'auto_dentro_teto',
    titulo: 'Dentro da Meta Diária',
    descricao: 'Mantenha os gastos de hoje dentro do limite calculado para o dia.',
    icone: '🛡️',
    xp: 35,
    frequencia: 'diaria',
    automatica: true,
  },
  {
    id: 'auto_checkin',
    titulo: 'Check-in Financeiro',
    descricao: 'Registre pelo menos 1 gasto hoje na aba Registrar.',
    icone: '📝',
    xp: 30,
    frequencia: 'diaria',
    automatica: true,
  },
  {
    id: 'habito_sem_delivery',
    titulo: 'Dia Sem Delivery',
    descricao: 'Prepare suas refeições em casa e evite pedidos.',
    icone: '🥗',
    xp: 30,
    frequencia: 'diaria',
    automatica: false,
  },
  {
    id: 'auto_foco_meta',
    titulo: 'Foco no Objetivo',
    descricao: 'Faça um aporte em qualquer meta ou cofre cadastrado.',
    icone: '🐷',
    xp: 40,
    frequencia: 'diaria',
    automatica: true,
  },
  {
    id: 'habito_cafe_caseiro',
    titulo: 'Consumo Consciente',
    descricao: 'Evite pequenas compras por impulso na rua hoje.',
    icone: '☕',
    xp: 25,
    frequencia: 'diaria',
    automatica: false,
  },
  {
    id: 'semanal_assinaturas',
    titulo: 'Faxina de Assinaturas',
    descricao: 'Revise serviços recorrentes e cancele o que não usa.',
    icone: '🧹',
    xp: 80,
    frequencia: 'semanal',
    automatica: false,
  },
];

const CATALOGO_CONQUISTAS = [
  {
    id: 'primeiro_passo',
    titulo: 'Primeiro Passo',
    descricao: 'Registrou o primeiro gasto no app',
    icone: '🎯',
  },
  {
    id: 'primeiro_cofre',
    titulo: 'Primeiro Cofre',
    descricao: 'Criou sua primeira meta financeira',
    icone: '💰',
  },
  {
    id: 'streak_7',
    titulo: 'Consistência 7 Dias',
    descricao: 'Manteve 7 dias seguidos de foco',
    icone: '🔥',
  },
  {
    id: 'mes_verde',
    titulo: 'Estrategista',
    descricao: 'Alcançou o Nível 3 no Oinkquest',
    icone: '🏆',
  },
];

const CLASSES_NIVEL = [
  { nivelMin: 1, titulo: 'Iniciante do Cofre' },
  { nivelMin: 2, titulo: 'Poupador Aprendiz' },
  { nivelMin: 3, titulo: 'Guardião do Orçamento' },
  { nivelMin: 4, titulo: 'Estrategista Financeiro' },
  { nivelMin: 5, titulo: 'Mestre do Cofre' },
];

function inicioDoDia(data = new Date()) {
  return new Date(data.getFullYear(), data.getMonth(), data.getDate());
}

function obterDataChave(data = new Date()) {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

function obterOntemChave() {
  const ontem = new Date();
  ontem.setDate(ontem.getDate() - 1);
  return obterDataChave(ontem);
}

function obterSemanaChave(data = new Date()) {
  const copia = new Date(Date.UTC(data.getFullYear(), data.getMonth(), data.getDate()));
  const diaSemana = copia.getUTCDay() || 7;
  copia.setUTCDate(copia.getUTCDate() + 4 - diaSemana);
  const inicioAno = new Date(Date.UTC(copia.getUTCFullYear(), 0, 1));
  const numSemana = Math.ceil(((copia - inicioAno) / 86400000 + 1) / 7);
  return `${copia.getUTCFullYear()}-W${String(numSemana).padStart(2, '0')}`;
}

function parseDataGasto(gasto) {
  if (!gasto) return null;
  const hoje = inicioDoDia();
  const texto = String(gasto.data || '').trim();

  if (texto.toLowerCase() === 'hoje') return hoje;

  if (texto.toLowerCase() === 'ontem') {
    const ontem = new Date(hoje);
    ontem.setDate(ontem.getDate() - 1);
    return ontem;
  }

  // Formato YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}/.test(texto)) {
    const [ano, mes, dia] = texto.slice(0, 10).split('-').map(Number);
    return new Date(ano, mes - 1, dia);
  }

  // Formato DD/MM/YYYY ou DD/MM
  if (/^\d{2}\/\d{2}/.test(texto)) {
    const partes = texto.split('/').map(Number);
    const dia = partes[0];
    const mes = partes[1];
    const ano = partes[2] || hoje.getFullYear();
    return new Date(ano, mes - 1, dia);
  }

  // Fallback pelo timestamp numérico do id (Date.now())
  const idNum = Number(gasto.id);
  if (!Number.isNaN(idNum) && idNum > 1700000000000) {
    return inicioDoDia(new Date(idNum));
  }

  return hoje;
}

function gastoEhDeHoje(gasto) {
  const dataGasto = parseDataGasto(gasto);
  if (!dataGasto) return false;
  return obterDataChave(dataGasto) === obterDataChave();
}

// Calcula o início do ciclo atual, a próxima virada e os dias restantes (incluindo hoje)
function calcularJanelaCiclo(diaViradaRaw, referencia = new Date()) {
  const hoje = inicioDoDia(referencia);
  const diaVirada = Math.min(31, Math.max(1, Number(diaViradaRaw) || 1));

  const criarDataSegura = (ano, mes, dia) => {
    const ultimoDiaMes = new Date(ano, mes + 1, 0).getDate();
    return new Date(ano, mes, Math.min(dia, ultimoDiaMes));
  };

  const anoAtual = hoje.getFullYear();
  const mesAtual = hoje.getMonth();
  const corteMesAtual = criarDataSegura(anoAtual, mesAtual, diaVirada);

  let inicioCiclo;
  let proximaVirada;

  if (hoje < corteMesAtual) {
    inicioCiclo = criarDataSegura(anoAtual, mesAtual - 1, diaVirada);
    proximaVirada = corteMesAtual;
  } else {
    inicioCiclo = corteMesAtual;
    proximaVirada = criarDataSegura(anoAtual, mesAtual + 1, diaVirada);
  }

  const msPorDia = 86400000;
  const diasRestantes = Math.max(1, Math.round((proximaVirada - hoje) / msPorDia));

  return {
    inicioCiclo,
    proximaVirada,
    diasRestantes,
    diaVirada,
  };
}

let parametrosManuais = {
  tetoMensal: 0,
  diaVirada: 1,
};

function lerDadosExternos() {
  const gastos =
    typeof gastosStore?.obterGastos === 'function' ? gastosStore.obterGastos() : [];

  const metasCategorias =
    typeof categoriasStore?.obterApenasMetas === 'function'
      ? categoriasStore.obterApenasMetas()
      : typeof categoriasStore?.obterMetas === 'function'
      ? categoriasStore.obterMetas()
      : [];

  const metasDiretas =
    typeof metasStore?.obterMetas === 'function' ? metasStore.obterMetas() : [];

  const config =
    typeof configStore?.obterConfig === 'function'
      ? configStore.obterConfig()
      : typeof configStore?.obterConfiguracoes === 'function'
      ? configStore.obterConfiguracoes()
      : null;

  const tetoMensal = Number(
    config?.tetoMensal ?? config?.limiteMensal ?? parametrosManuais.tetoMensal ?? 0
  );
  const diaVirada = Number(
    config?.diaVirada ?? config?.diaCiclo ?? parametrosManuais.diaVirada ?? 1
  );

  return {
    gastos: Array.isArray(gastos) ? gastos : [],
    metas: [
      ...(Array.isArray(metasCategorias) ? metasCategorias : []),
      ...(Array.isArray(metasDiretas) ? metasDiretas : []),
    ],
    tetoMensal: Math.max(0, tetoMensal),
    diaVirada: Math.min(31, Math.max(1, diaVirada)),
  };
}

function calcularProgressoNivel(xpTotal) {
  const xpSeguro = Math.max(0, xpTotal);
  const nivel = Math.floor(xpSeguro / 150) + 1;
  const xpInicioNivel = (nivel - 1) * 150;
  const xpNoNivel = xpSeguro - xpInicioNivel;
  const xpProximoNivel = 150;

  let tituloClasse = CLASSES_NIVEL[0].titulo;
  for (const item of CLASSES_NIVEL) {
    if (nivel >= item.nivelMin) {
      tituloClasse = item.titulo;
    }
  }

  return {
    nivel,
    tituloClasse,
    xpTotal: xpSeguro,
    xpNoNivel,
    xpProximoNivel,
    porcentagemNivel: Math.min(Math.round((xpNoNivel / xpProximoNivel) * 100), 100),
  };
}

let estadoPersistido = {
  dataAtual: obterDataChave(),
  semanaAtual: obterSemanaChave(),
  xpBase: 0,
  streak: 0,
  ultimoDiaStreak: null,
  manuaisDiarias: {},
  manuaisSemanais: {},
  automaticasRecompensadasHoje: {},
  comemoracaoMetaDiariaExibidaHoje: false,
  diaSemGastosConfirmadoHoje: false,
  conquistas: {},
};

let comemoracaoAtiva = null;
let inicializado = false;
let inscritosExternos = false;
const ouvintes = new Set();

function verificarViradaPeriodo() {
  const hoje = obterDataChave();
  const semana = obterSemanaChave();
  const ontem = obterOntemChave();
  let mudou = false;

  if (estadoPersistido.dataAtual !== hoje) {
    if (
      estadoPersistido.ultimoDiaStreak &&
      estadoPersistido.ultimoDiaStreak !== ontem &&
      estadoPersistido.ultimoDiaStreak !== hoje
    ) {
      estadoPersistido.streak = 0;
    }

    estadoPersistido.dataAtual = hoje;
    estadoPersistido.manuaisDiarias = {};
    estadoPersistido.automaticasRecompensadasHoje = {};
    estadoPersistido.comemoracaoMetaDiariaExibidaHoje = false;
    estadoPersistido.diaSemGastosConfirmadoHoje = false;
    comemoracaoAtiva = null;
    mudou = true;
  }

  if (estadoPersistido.semanaAtual !== semana) {
    estadoPersistido.semanaAtual = semana;
    estadoPersistido.manuaisSemanais = {};
    mudou = true;
  }

  return mudou;
}

function avaliarAutomaticasEConquistas() {
  const { gastos, metas, tetoMensal, diaVirada } = lerDadosExternos();
  const hojeData = inicioDoDia();
  const hoje = obterDataChave();
  const ontem = obterOntemChave();

  const { inicioCiclo, proximaVirada, diasRestantes } = calcularJanelaCiclo(diaVirada, hojeData);

  // Filtra gastos pertencentes ao ciclo mensal atual (reinicia na virada do mês)
  const gastosNoCiclo = gastos.filter((g) => {
    const dt = parseDataGasto(g);
    return dt && dt >= inicioCiclo && dt <= hojeData;
  });

  const gastosHoje = gastosNoCiclo.filter(gastoEhDeHoje);
  const gastosAnterioresCiclo = gastosNoCiclo.filter((g) => !gastoEhDeHoje(g));

  const totalGastoHoje = gastosHoje.reduce((acc, g) => acc + (Number(g.valor) || 0), 0);
  const totalGastoAntesDeHoje = gastosAnterioresCiclo.reduce(
    (acc, g) => acc + (Number(g.valor) || 0),
    0
  );
  const totalGastoCiclo = totalGastoAntesDeHoje + totalGastoHoje;

  // Saldo disponível na abertura do dia e saldo atual
  const saldoInicioDoDia = Math.max(0, tetoMensal - totalGastoAntesDeHoje);
  const dinheiroDisponivel = Math.max(0, tetoMensal - totalGastoCiclo);

  // Meta diária recalculada todo dia de acordo com o dinheiro disponível e dias até a virada
  const metaDiaria = tetoMensal > 0 ? saldoInicioDoDia / diasRestantes : 0;
  const restanteHoje = Math.max(0, metaDiaria - totalGastoHoje);
  const excessoHoje = metaDiaria > 0 ? Math.max(0, totalGastoHoje - metaDiaria) : 0;

  // Estados da meta diária: 'sem_teto' | 'em_andamento' | 'concluida' | 'falhou'
  let statusMetaDiaria = 'sem_teto';
  if (tetoMensal > 0) {
    if (totalGastoHoje > metaDiaria) {
      statusMetaDiaria = 'falhou';
    } else if (gastosHoje.length > 0 || estadoPersistido.diaSemGastosConfirmadoHoje) {
      statusMetaDiaria = 'concluida';
    } else {
      statusMetaDiaria = 'em_andamento';
    }
  }

  const nomesMetas = new Set(
    metas
      .map((m) => (typeof m === 'string' ? m : m.titulo || m.nome || ''))
      .filter(Boolean)
      .map((n) => n.toLowerCase().trim())
  );

  const houveAporteMetaHoje = gastosHoje.some((g) =>
    nomesMetas.has(String(g.categoria || '').toLowerCase().trim())
  );

  const statusAutomaticas = {
    auto_checkin: gastosHoje.length > 0,
    auto_foco_meta: houveAporteMetaHoje,
    auto_dentro_teto: statusMetaDiaria === 'concluida',
  };

  let alterouEstado = false;

  // Credita ou estorna XP das missões automáticas (ex: se estourar o limite depois no mesmo dia)
  for (const missao of CATALOGO_MISSOES) {
    if (!missao.automatica) continue;
    const concluida = Boolean(statusAutomaticas[missao.id]);
    const jaRecompensada = Boolean(estadoPersistido.automaticasRecompensadasHoje[missao.id]);

    if (concluida && !jaRecompensada) {
      estadoPersistido.automaticasRecompensadasHoje[missao.id] = true;
      estadoPersistido.xpBase += missao.xp;
      alterouEstado = true;
    } else if (!concluida && jaRecompensada) {
      delete estadoPersistido.automaticasRecompensadasHoje[missao.id];
      estadoPersistido.xpBase = Math.max(0, estadoPersistido.xpBase - missao.xp);
      alterouEstado = true;
    }
  }

  // Dispara comemoração uma vez no dia quando bater a meta diária
  if (statusMetaDiaria === 'concluida' && !estadoPersistido.comemoracaoMetaDiariaExibidaHoje) {
    estadoPersistido.comemoracaoMetaDiariaExibidaHoje = true;
    comemoracaoAtiva = {
      titulo: 'Meta Diária Batida!',
      mensagem: `Você manteve os gastos de hoje dentro do limite de R$ ${metaDiaria.toFixed(2)}.`,
      xpGanho: 35,
      metaDiaria,
      totalGastoHoje,
    };
    alterouEstado = true;
  } else if (statusMetaDiaria === 'falhou') {
    comemoracaoAtiva = null;
  }

  const missoes = CATALOGO_MISSOES.map((m) => {
    let concluida = false;
    let falhou = false;
    let subtituloStatus = null;

    if (m.id === 'auto_dentro_teto') {
      concluida = statusMetaDiaria === 'concluida';
      falhou = statusMetaDiaria === 'falhou';
      if (falhou) {
        subtituloStatus = `Não concluída • Passou R$ ${excessoHoje.toFixed(2)} da meta de R$ ${metaDiaria.toFixed(2)}`;
      } else if (concluida) {
        subtituloStatus = `Concluída • Gasto R$ ${totalGastoHoje.toFixed(2)} de R$ ${metaDiaria.toFixed(2)}`;
      } else if (tetoMensal > 0) {
        subtituloStatus = `Meta de hoje: R$ ${metaDiaria.toFixed(2)} (${diasRestantes}d p/ virada)`;
      } else {
        subtituloStatus = 'Defina um teto mensal para calcular sua meta diária';
      }
    } else if (m.automatica) {
      concluida = Boolean(statusAutomaticas[m.id]);
    } else if (m.frequencia === 'semanal') {
      concluida = Boolean(estadoPersistido.manuaisSemanais[m.id]);
    } else {
      concluida = Boolean(estadoPersistido.manuaisDiarias[m.id]);
    }

    return { ...m, concluida, falhou, subtituloStatus };
  });

  const algumaConcluidaHoje = missoes.some((m) => m.frequencia === 'diaria' && m.concluida);
  if (algumaConcluidaHoje && estadoPersistido.ultimoDiaStreak !== hoje) {
    estadoPersistido.streak =
      estadoPersistido.ultimoDiaStreak === ontem ? estadoPersistido.streak + 1 : 1;
    estadoPersistido.ultimoDiaStreak = hoje;
    alterouEstado = true;
  }

  const progresso = calcularProgressoNivel(estadoPersistido.xpBase);

  const condicoesConquistas = {
    primeiro_passo: gastos.length >= 1,
    primeiro_cofre: metas.length >= 1,
    streak_7: estadoPersistido.streak >= 7,
    mes_verde: progresso.nivel >= 3,
  };

  for (const c of CATALOGO_CONQUISTAS) {
    if (condicoesConquistas[c.id] && !estadoPersistido.conquistas[c.id]) {
      estadoPersistido.conquistas[c.id] = hoje;
      alterouEstado = true;
    }
  }

  const conquistas = CATALOGO_CONQUISTAS.map((c) => ({
    ...c,
    desbloqueado: Boolean(estadoPersistido.conquistas[c.id]),
    dataDesbloqueio: estadoPersistido.conquistas[c.id] || null,
  }));

  const diarias = missoes.filter((m) => m.frequencia === 'diaria');
  const diariasConcluidas = diarias.filter((m) => m.concluida).length;

  return {
    snapshot: {
      missoes,
      conquistas,
      progresso,
      streak: estadoPersistido.streak,
      diariasConcluidas,
      totalDiarias: diarias.length,
      todasDiariasConcluidas: diarias.length > 0 && diariasConcluidas === diarias.length,
      resumoDiario: {
        tetoMensal,
        dinheiroDisponivel,
        totalGastoCiclo,
        totalGastoHoje,
        metaDiaria,
        restanteHoje,
        excessoHoje,
        diasRestantes,
        diaVirada,
        proximaVirada: obterDataChave(proximaVirada),
        statusMetaDiaria,
      },
      comemoracao: comemoracaoAtiva,
    },
    alterouEstado,
  };
}

async function salvarNoDisco() {
  try {
    await AsyncStorage.setItem(CHAVE_MISSOES, JSON.stringify(estadoPersistido));
  } catch (error) {
    console.error('Erro ao salvar missões:', error);
  }
}

function notificar() {
  const mudouPeriodo = verificarViradaPeriodo();
  const { snapshot, alterouEstado } = avaliarAutomaticasEConquistas();
  if (mudouPeriodo || alterouEstado) {
    salvarNoDisco();
  }
  ouvintes.forEach((cb) => cb(snapshot));
}

function conectarStoresExternas() {
  if (inscritosExternos) return;
  inscritosExternos = true;

  try {
    if (typeof gastosStore?.inscrever === 'function') {
      gastosStore.inscrever(() => notificar());
    }
    if (typeof categoriasStore?.inscrever === 'function') {
      categoriasStore.inscrever(() => notificar());
    }
    if (typeof metasStore?.inscrever === 'function') {
      metasStore.inscrever(() => notificar());
    }
    if (typeof configStore?.inscrever === 'function') {
      configStore.inscrever(() => notificar());
    }
  } catch (error) {
    console.error('Erro ao conectar stores em missoesStore:', error);
  }
}

export const missoesStore = {
  carregar: () => missoesStore.inicializar(),

  inicializar: async () => {
    conectarStoresExternas();
    if (!inicializado) {
      try {
        const salvo = await AsyncStorage.getItem(CHAVE_MISSOES);
        if (salvo) {
          const parsed = JSON.parse(salvo);
          estadoPersistido = { ...estadoPersistido, ...parsed };
        }
      } catch (error) {
        console.error('Erro ao carregar missões:', error);
      }
      inicializado = true;
    }
    notificar();
  },

  definirParametrosCiclo: ({ tetoMensal, diaVirada }) => {
    if (typeof tetoMensal === 'number' && !Number.isNaN(tetoMensal)) {
      parametrosManuais.tetoMensal = Math.max(0, tetoMensal);
    }
    if (typeof diaVirada === 'number' && !Number.isNaN(diaVirada)) {
      parametrosManuais.diaVirada = Math.min(31, Math.max(1, diaVirada));
    }
    notificar();
  },

  confirmarDiaSemGastos: async () => {
    verificarViradaPeriodo();
    estadoPersistido.diaSemGastosConfirmadoHoje = true;
    notificar();
    await salvarNoDisco();
  },

  dispensarComemoracao: () => {
    comemoracaoAtiva = null;
    notificar();
  },

  obterEstado: () => {
    verificarViradaPeriodo();
    return avaliarAutomaticasEConquistas().snapshot;
  },

  obterMissoes: () => missoesStore.obterEstado().missoes,

  alternarMissao: (id) => missoesStore.alternarMissaoManual(id),

  alternarMissaoManual: async (id) => {
    verificarViradaPeriodo();
    const missao = CATALOGO_MISSOES.find((m) => m.id === id);
    if (!missao || missao.automatica) return;

    const mapa =
      missao.frequencia === 'semanal'
        ? estadoPersistido.manuaisSemanais
        : estadoPersistido.manuaisDiarias;

    const estavaConcluida = Boolean(mapa[id]);
    mapa[id] = !estavaConcluida;

    if (!estavaConcluida) {
      estadoPersistido.xpBase += missao.xp;
    } else {
      estadoPersistido.xpBase = Math.max(0, estadoPersistido.xpBase - missao.xp);
    }

    notificar();
    await salvarNoDisco();
  },

  resetarMissoesHoje: async () => {
    estadoPersistido.dataAtual = obterDataChave();
    estadoPersistido.semanaAtual = obterSemanaChave();
    estadoPersistido.manuaisDiarias = {};
    estadoPersistido.manuaisSemanais = {};
    estadoPersistido.automaticasRecompensadasHoje = {};
    estadoPersistido.comemoracaoMetaDiariaExibidaHoje = false;
    estadoPersistido.diaSemGastosConfirmadoHoje = false;
    estadoPersistido.xpBase = 0;
    estadoPersistido.streak = 0;
    estadoPersistido.ultimoDiaStreak = null;
    estadoPersistido.conquistas = {};
    comemoracaoAtiva = null;
    notificar();
    await salvarNoDisco();
  },

  inscrever: (callback) => {
    conectarStoresExternas();
    ouvintes.add(callback);
    return () => ouvintes.delete(callback);
  },
};

export default missoesStore;