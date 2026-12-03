import { renderHook, act } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useStore } from '../useStore';
import { gastosStore } from '../gastosStore';

const gasto = (id) => ({
  id, titulo: 'x', categoriaId: 'cat-lazer', valorCentavos: 100, dataGasto: '2026-12-01',
});

describe('useStore', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    await gastosStore.carregar();
  });

  it('re-renderiza o componente quando o store muda', () => {
    let renders = 0;
    const { result } = renderHook(() => {
      renders += 1;
      useStore(gastosStore);
      return gastosStore.obterGastos().length;
    });
    const antes = renders;

    act(() => gastosStore.adicionarGasto(gasto('g1')));

    expect(result.current).toBe(1);
    expect(renders).toBeGreaterThan(antes);
  });

  it('cancela a inscrição ao desmontar', () => {
    const { unmount } = renderHook(() => useStore(gastosStore));
    unmount();
    expect(() => gastosStore.adicionarGasto(gasto('g2'))).not.toThrow();
  });
});
