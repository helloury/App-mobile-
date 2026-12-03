import AsyncStorage from '@react-native-async-storage/async-storage';
import { CHAVES } from '../storage';
import { categoriasStore } from '../categoriasStore';
import { esperarGravacao } from '../../test-utils/helpers';

describe('categoriasStore', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    await categoriasStore.carregar();
  });

  it('começa só com as 4 categorias base e nenhuma meta', () => {
    expect(categoriasStore.obterCategorias()).toHaveLength(4);
    expect(categoriasStore.obterMetas()).toEqual([]);
  });

  it('cria uma meta e ela passa a aparecer como categoria do tipo "meta"', async () => {
    expect(categoriasStore.adicionarMeta('Viagem', 100000)).toBe(true);
    await esperarGravacao();

    const meta = categoriasStore.obterMetas()[0];
    expect(meta.nome).toBe('Viagem');
    expect(meta.alvoCentavos).toBe(100000);
    expect(typeof meta.id).toBe('string');

    const todas = categoriasStore.obterCategorias();
    expect(todas).toHaveLength(5);
    expect(todas[4].tipo).toBe('meta');
    expect(JSON.parse(await AsyncStorage.getItem(CHAVES.categorias))).toHaveLength(1);
  });

  it('remove espaços extras do nome da meta', () => {
    categoriasStore.adicionarMeta('  Notebook  ', 500000);
    expect(categoriasStore.obterMetas()[0].nome).toBe('Notebook');
  });

  it('recusa nome repetido, ignorando maiúsculas e acentos', () => {
    categoriasStore.adicionarMeta('Viagem', 100000);
    expect(categoriasStore.adicionarMeta('viagem', 1)).toBe(false);
    expect(categoriasStore.adicionarMeta('ALIMENTAÇÃO', 1)).toBe(false); // categoria base
    expect(categoriasStore.obterMetas()).toHaveLength(1);
  });

  it('atualiza nome e alvo da meta mantendo o mesmo id', () => {
    categoriasStore.adicionarMeta('Viagem', 100000);
    const { id } = categoriasStore.obterMetas()[0];

    expect(categoriasStore.atualizarMeta(id, { nome: 'Viagem Europa', alvoCentavos: 300000 })).toBe(true);

    const meta = categoriasStore.obterMetas()[0];
    expect(meta.id).toBe(id);
    expect(meta.nome).toBe('Viagem Europa');
    expect(meta.alvoCentavos).toBe(300000);
  });

  it('permite atualizar só o alvo, sem mexer no nome', () => {
    categoriasStore.adicionarMeta('Viagem', 100000);
    const { id } = categoriasStore.obterMetas()[0];
    categoriasStore.atualizarMeta(id, { alvoCentavos: 200000 });
    expect(categoriasStore.obterMetas()[0].nome).toBe('Viagem');
  });

  it('recusa renomear para um nome que já existe em outra categoria', () => {
    categoriasStore.adicionarMeta('Viagem', 100000);
    categoriasStore.adicionarMeta('Notebook', 500000);
    const { id } = categoriasStore.obterMetas()[1];
    expect(categoriasStore.atualizarMeta(id, { nome: 'viagem' })).toBe(false);
    expect(categoriasStore.obterMetas()[1].nome).toBe('Notebook');
  });

  it('arquivar some das telas, mas o nome continua resolvendo para o histórico', () => {
    categoriasStore.adicionarMeta('Viagem', 100000);
    const { id } = categoriasStore.obterMetas()[0];

    categoriasStore.arquivarMeta(id);

    expect(categoriasStore.obterMetas()).toHaveLength(0);
    expect(categoriasStore.obterCategorias()).toHaveLength(4);
    expect(categoriasStore.ehMeta(id)).toBe(false);
    expect(categoriasStore.nomeDe(id)).toBe('Viagem');
  });

  it('nomeDe devolve "Sem categoria" para id desconhecido', () => {
    expect(categoriasStore.nomeDe('nao-existe')).toBe('Sem categoria');
  });

  it('ehMeta é verdadeiro só para metas ativas', () => {
    categoriasStore.adicionarMeta('Viagem', 100000);
    const { id } = categoriasStore.obterMetas()[0];
    expect(categoriasStore.ehMeta(id)).toBe(true);
    expect(categoriasStore.ehMeta('cat-lazer')).toBe(false);
  });

  it('exporta e substitui as metas (backup)', () => {
    const lista = [{ id: 'm1', nome: 'Carro', alvoCentavos: 1, arquivada: false }];
    categoriasStore.substituir(lista);
    expect(categoriasStore.exportar()).toEqual(lista);
  });
});
