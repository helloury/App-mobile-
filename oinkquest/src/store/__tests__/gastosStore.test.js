import AsyncStorage from '@react-native-async-storage/async-storage';
import { CHAVES } from '../storage';
import { gastosStore, somar } from '../gastosStore';
import { esperarGravacao } from '../../test-utils/helpers';

const novoGasto = (extra = {}) => ({
  id: 'g1',
  titulo: 'Mercado',
  categoriaId: 'cat-alimentacao',
  valorCentavos: 5000,
  dataGasto: '2026-12-01',
  ...extra,
});

const gravados = async () => JSON.parse(await AsyncStorage.getItem(CHAVES.gastos));

describe('gastosStore', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    await gastosStore.carregar(); // zera o estado em memória
  });

  it('começa vazio quando não há nada salvo', () => {
    expect(gastosStore.obterGastos()).toEqual([]);
  });

  it('carrega os gastos que estavam salvos', async () => {
    await AsyncStorage.setItem(CHAVES.gastos, JSON.stringify([novoGasto()]));
    await gastosStore.carregar();
    expect(gastosStore.obterGastos()).toHaveLength(1);
    expect(gastosStore.obterGastos()[0].titulo).toBe('Mercado');
  });

  it('adiciona o gasto no topo da lista e registra criadoEm automaticamente', () => {
    gastosStore.adicionarGasto(novoGasto({ id: 'g1' }));
    gastosStore.adicionarGasto(novoGasto({ id: 'g2' }));

    const lista = gastosStore.obterGastos();
    expect(lista.map((g) => g.id)).toEqual(['g2', 'g1']);
    expect(typeof lista[0].criadoEm).toBe('number');
  });

  it('persiste no AsyncStorage depois de adicionar', async () => {
    gastosStore.adicionarGasto(novoGasto());
    await esperarGravacao();
    expect(await gravados()).toHaveLength(1);
  });

  it('atualiza apenas o gasto indicado', () => {
    gastosStore.adicionarGasto(novoGasto({ id: 'g1' }));
    gastosStore.adicionarGasto(novoGasto({ id: 'g2', titulo: 'Padaria' }));

    gastosStore.atualizarGasto('g1', { valorCentavos: 9900 });

    const porId = Object.fromEntries(gastosStore.obterGastos().map((g) => [g.id, g]));
    expect(porId.g1.valorCentavos).toBe(9900);
    expect(porId.g2.titulo).toBe('Padaria');
  });

  it('remove o gasto pelo id', async () => {
    gastosStore.adicionarGasto(novoGasto({ id: 'g1' }));
    gastosStore.adicionarGasto(novoGasto({ id: 'g2' }));

    gastosStore.removerGasto('g1');
    await esperarGravacao();

    expect(gastosStore.obterGastos().map((g) => g.id)).toEqual(['g2']);
    expect(await gravados()).toHaveLength(1);
  });

  it('substitui toda a lista (usado na restauração de backup)', () => {
    gastosStore.adicionarGasto(novoGasto({ id: 'g1' }));
    gastosStore.substituir([novoGasto({ id: 'novo' })]);
    expect(gastosStore.obterGastos().map((g) => g.id)).toEqual(['novo']);
  });

  it('avisa os ouvintes a cada mudança e para de avisar após cancelar', () => {
    const ouvinte = jest.fn();
    const cancelar = gastosStore.inscrever(ouvinte);

    gastosStore.adicionarGasto(novoGasto());
    expect(ouvinte).toHaveBeenCalledTimes(1);

    cancelar();
    gastosStore.adicionarGasto(novoGasto({ id: 'g2' }));
    expect(ouvinte).toHaveBeenCalledTimes(1);
  });

  describe('somar', () => {
    it('soma os valores em centavos', () => {
      expect(somar([{ valorCentavos: 150 }, { valorCentavos: 250 }])).toBe(400);
    });
    it('retorna 0 para lista vazia', () => {
      expect(somar([])).toBe(0);
    });
  });
});
