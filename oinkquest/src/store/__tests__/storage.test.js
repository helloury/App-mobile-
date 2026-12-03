import AsyncStorage from '@react-native-async-storage/async-storage';
import { CHAVES, VERSAO_ESQUEMA, carregarDado, prepararStorage, salvarDado } from '../storage';

describe('storage', () => {
  let aviso;

  beforeEach(async () => {
    await AsyncStorage.clear();
    aviso = jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('prepararStorage', () => {
    it('grava a versão atual do esquema na primeira execução', async () => {
      await prepararStorage();
      expect(await AsyncStorage.getItem(CHAVES.versao)).toBe(String(VERSAO_ESQUEMA));
    });

    it('apaga as chaves do modelo antigo quando a versão salva é menor que 2', async () => {
      await AsyncStorage.setItem('@oinkquest:gastos', '[1]');
      await AsyncStorage.setItem('@oinkquest:config', '{}');
      await AsyncStorage.setItem(CHAVES.versao, '1');

      await prepararStorage();

      expect(await AsyncStorage.getItem('@oinkquest:gastos')).toBeNull();
      expect(await AsyncStorage.getItem('@oinkquest:config')).toBeNull();
    });

    it('preserva os dados atuais quando a versão já é a atual', async () => {
      await AsyncStorage.setItem(CHAVES.versao, String(VERSAO_ESQUEMA));
      await AsyncStorage.setItem(CHAVES.gastos, '["mantido"]');

      await prepararStorage();

      expect(await AsyncStorage.getItem(CHAVES.gastos)).toBe('["mantido"]');
    });

    it('não lança erro se o AsyncStorage falhar', async () => {
      jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('falha'));
      await expect(prepararStorage()).resolves.toBeUndefined();
      expect(aviso).toHaveBeenCalled();
    });
  });

  describe('carregarDado', () => {
    it('retorna o padrão quando a chave não existe', async () => {
      expect(await carregarDado('@x', ['padrao'])).toEqual(['padrao']);
    });

    it('retorna o valor salvo, já convertido de JSON', async () => {
      await AsyncStorage.setItem('@x', JSON.stringify({ a: 1 }));
      expect(await carregarDado('@x', null)).toEqual({ a: 1 });
    });

    it('retorna o padrão quando o JSON salvo está corrompido', async () => {
      await AsyncStorage.setItem('@x', '{quebrado');
      expect(await carregarDado('@x', 'padrao')).toBe('padrao');
      expect(aviso).toHaveBeenCalled();
    });

    it('retorna o padrão quando a leitura falha', async () => {
      jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('falha'));
      expect(await carregarDado('@x', 'padrao')).toBe('padrao');
    });
  });

  describe('salvarDado', () => {
    it('grava o valor como JSON', async () => {
      await salvarDado('@x', { ok: true });
      expect(await AsyncStorage.getItem('@x')).toBe('{"ok":true}');
    });

    it('não lança erro se a gravação falhar', async () => {
      jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('falha'));
      await expect(salvarDado('@x', 1)).resolves.toBeUndefined();
      expect(aviso).toHaveBeenCalled();
    });
  });
});
