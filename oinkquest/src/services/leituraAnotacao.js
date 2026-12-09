import { API_URL, TEMPO_LIMITE_MS } from '../config/api';

const CATEGORIA_POR_NOME = {
  alimentacao: 'cat-alimentacao',
  transporte: 'cat-transporte',
  lazer: 'cat-lazer',
  contas: 'cat-contas',
};

const FORMATO_ISO = /^\d{4}-\d{2}-\d{2}$/;

export class ErroLeitura extends Error {}

export async function lerAnotacao({ base64, mimeType }) {
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS);

  let resposta;
  try {
    resposta = await fetch(`${API_URL}/api/ler-anotacao`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imagemBase64: base64, mimeType }),
      signal: controle.signal,
    });
  } catch (e) {
    if (e.name === 'AbortError') {
      throw new ErroLeitura('A leitura demorou demais. Tente de novo ou digite o valor.');
    }
    throw new ErroLeitura(
      'Sem conexão com o servidor. O app continua funcionando offline: digite o valor manualmente.'
    );
  } finally {
    clearTimeout(timer);
  }

  let dados = null;
  try {
    dados = await resposta.json();
  } catch {
    /* corpo vazio ou inválido: tratado abaixo */
  }

  if (!resposta.ok) {
    if (resposta.status === 429) {
      throw new ErroLeitura('Muitas leituras seguidas. Espere um pouco ou digite o valor.');
    }
    throw new ErroLeitura(dados?.erro || 'O servidor não conseguiu ler a foto. Tente de novo.');
  }

  const itens = Array.isArray(dados?.itens) ? dados.itens : [];
  return itens.map((it) => ({
    descricao: String(it?.descricao || '').trim(),
    valorCentavos: Math.max(0, Math.round(Number(it?.valorCentavos) || 0)),
    categoriaId: CATEGORIA_POR_NOME[it?.categoria] || 'cat-alimentacao',
    dataGasto:
      typeof it?.dataGasto === 'string' && FORMATO_ISO.test(it.dataGasto) ? it.dataGasto : null,
  }));
}