import AsyncStorage from '@react-native-async-storage/async-storage';
import { CHAVES } from '../storage';
import { configStore, calcularResumo } from '../configStore';
import { esperarGravacao } from '../../test-utils/helpers';

const cfg = (extra = {}) => ({
  salarioCentavos: 300000,
  lancamentosFixos: [],
  ...extra,
});

describe('calcularResumo', () => {
  it('sem lançamentos, o teto é igual ao salário', () => {
    const r = calcularResumo(cfg());
    expect(r.rendaTotal).toBe(300000);
    expect(r.gastosFixos).toBe(0);
    expect(r.teto).toBe(300000);
  });

  it('soma rendas extras e subtrai gastos fixos, separando por grupo', () => {
    const r = calcularResumo(
      cfg({
        lancamentosFixos: [
          { id: '1', tipo: 'renda', grupo: 'extra', valorCentavos: 50000 },
          { id: '2', tipo: 'gasto', grupo: 'moradia', valorCentavos: 100000 },
          { id: '3', tipo: 'gasto', grupo: 'contas', valorCentavos: 20000 },
          { id: '4', tipo: 'gasto', grupo: 'streamings', valorCentavos: 5000 },
        ],
      })
    );
    expect(r.rendaTotal).toBe(350000);
    expect(r.gastosFixos).toBe(125000);
    expect(r.moradia).toBe(100000);
    expect(r.contas).toBe(20000);
    expect(r.streamings).toBe(5000);
    expect(r.teto).toBe(225000);
    expect(r.tetoCalculado).toBe(r.teto);
  });

  it('o teto nunca fica negativo', () => {
    const r = calcularResumo(
      cfg({
        salarioCentavos: 100000,
        lancamentosFixos: [{ id: '1', tipo: 'gasto', grupo: 'moradia', valorCentavos: 900000 }],
      })
    );
    expect(r.teto).toBe(0);
  });
});

describe('configStore', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    await configStore.carregar();
  });

  it('usa os valores padrão na primeira abertura', () => {
    const c = configStore.obter();
    expect(c.onboardingConcluido).toBe(false);
    expect(c.diaVirada).toBe(1);
    expect(c.salarioCentavos).toBe(0);
    expect(c.lancamentosFixos).toEqual([]);
  });

  it('mescla o que estava salvo com os padrões (campos novos não quebram dados antigos)', async () => {
    await AsyncStorage.setItem(CHAVES.config, JSON.stringify({ salarioCentavos: 123 }));
    await configStore.carregar();
    expect(configStore.obter().salarioCentavos).toBe(123);
    expect(configStore.obter().diaVirada).toBe(1);
  });

  it('concluirOnboarding grava renda, gastos fixos e dia de virada', async () => {
    await configStore.concluirOnboarding({
      salarioCentavos: 400000,
      lancamentosFixos: [{ id: '1', tipo: 'gasto', grupo: 'moradia', valorCentavos: 100000 }],
      diaVirada: 5,
    });

    const c = configStore.obter();
    expect(c.onboardingConcluido).toBe(true);
    expect(c.diaVirada).toBe(5);

    const salvo = JSON.parse(await AsyncStorage.getItem(CHAVES.config));
    expect(salvo.salarioCentavos).toBe(400000);
    expect(salvo.onboardingConcluido).toBe(true);
  });

  it('atualizarConfiguracao mantém o onboarding concluído e descarta o teto manual antigo', async () => {
    await AsyncStorage.setItem(
      CHAVES.config,
      JSON.stringify({ onboardingConcluido: true, tetoManualCentavos: 99999 })
    );
    await configStore.carregar();

    await configStore.atualizarConfiguracao({
      salarioCentavos: 250000,
      lancamentosFixos: [],
      diaVirada: 10,
    });

    const c = configStore.obter();
    expect(c.onboardingConcluido).toBe(true);
    expect(c.tetoManualCentavos).toBeNull();
    expect(c.salarioCentavos).toBe(250000);
    expect(c.diaVirada).toBe(10);
  });

  it('substituir mescla o backup com os padrões e persiste', async () => {
    configStore.substituir({ salarioCentavos: 777 });
    await esperarGravacao();
    expect(configStore.obter().diaVirada).toBe(1);
    expect(JSON.parse(await AsyncStorage.getItem(CHAVES.config)).salarioCentavos).toBe(777);
  });

  it('avisa os ouvintes quando a configuração muda', async () => {
    const ouvinte = jest.fn();
    const cancelar = configStore.inscrever(ouvinte);
    await configStore.atualizarConfiguracao({ salarioCentavos: 1, lancamentosFixos: [], diaVirada: 1 });
    expect(ouvinte).toHaveBeenCalled();
    cancelar();
  });
});
