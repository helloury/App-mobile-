import { CHAVES, carregarDado, salvarDado } from './storage';
import { gerarId } from '../utils/id';

// Categorias fixas (constantes, não são salvas)
const BASE = [
  { id: 'cat-alimentacao', nome: 'Alimentação', tipo: 'base' },
  { id: 'cat-transporte', nome: 'Transporte', tipo: 'base' },
  { id: 'cat-lazer', nome: 'Lazer', tipo: 'base' },
  { id: 'cat-contas', nome: 'Contas', tipo: 'base' },
];

// Metas são categorias com um valor alvo. Salvas: { id, nome, alvoCentavos, arquivada }
// "arquivada" = meta excluída: some das telas, mas os gastos antigos mantêm o nome no histórico.
let metas = [];
const ouvintes = new Set();

function persistir() {
  const gravacao = salvarDado(CHAVES.categorias, metas);
  ouvintes.forEach((fn) => fn());
  return gravacao;
}

const normalizar = (t) =>
  String(t || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

export const categoriasStore = {
  async carregar() {
    const salvo = await carregarDado(CHAVES.categorias, []);
    metas = Array.isArray(salvo)
      ? salvo.filter((m) => m && typeof m === 'object' && typeof m.id === 'string')
      : [];
    ouvintes.forEach((fn) => fn());
  },
  inscrever(fn) {
    ouvintes.add(fn);
    return () => ouvintes.delete(fn);
  },

  // Categorias selecionáveis: fixas + metas ativas
  obterCategorias() {
    return [...BASE, ...metas.filter((m) => !m.arquivada).map((m) => ({ ...m, tipo: 'meta' }))];
  },
  obterMetas() {
    return metas.filter((m) => !m.arquivada);
  },
  // Inclui metas arquivadas (usado para histórico e conquistas)
  obterTodasMetas() {
    return [...metas];
  },
  obterPorId(id) {
    return BASE.find((c) => c.id === id) || metas.find((m) => m.id === id) || null;
  },
  nomeDe(id) {
    const c = this.obterPorId(id);
    return c ? c.nome : 'Sem categoria';
  },
  ehMeta(id) {
    return metas.some((m) => m.id === id && !m.arquivada);
  },

  // CREATE (retorna false se inválido ou se já existe categoria com o mesmo nome)
  adicionarMeta(nome, alvoCentavos) {
    const nomeLimpo = String(nome || '').trim();
    const alvo = Math.round(Number(alvoCentavos) || 0);
    if (!nomeLimpo || alvo <= 0) return false;
    if (this.obterCategorias().some((c) => normalizar(c.nome) === normalizar(nomeLimpo))) {
      return false;
    }
    metas = [...metas, { id: gerarId(), nome: nomeLimpo, alvoCentavos: alvo, arquivada: false }];
    persistir();
    return true;
  },
  // UPDATE
  atualizarMeta(id, mudancas) {
    const nomeLimpo =
      mudancas.nome !== undefined ? String(mudancas.nome || '').trim() : undefined;
    if (nomeLimpo !== undefined) {
      if (!nomeLimpo) return false;
      const repetido = this.obterCategorias().some(
        (c) => c.id !== id && normalizar(c.nome) === normalizar(nomeLimpo)
      );
      if (repetido) return false;
    }
    if (mudancas.alvoCentavos !== undefined && !(Number(mudancas.alvoCentavos) > 0)) {
      return false;
    }
    metas = metas.map((m) =>
      m.id === id
        ? {
            ...m,
            ...mudancas,
            nome: nomeLimpo !== undefined ? nomeLimpo : m.nome,
          }
        : m
    );
    persistir();
    return true;
  },
  // DELETE lógico
  arquivarMeta(id) {
    metas = metas.map((m) => (m.id === id ? { ...m, arquivada: true } : m));
    return persistir();
  },
};