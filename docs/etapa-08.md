# Etapa 8 — Segurança, Testes e Qualidade de Código

Projeto: **OinkQuest** (React Native + Expo, JavaScript, Expo Router)
Tag Git desta etapa: `etapa-08`

---

## 1. Informações sensíveis existentes na aplicação e como são protegidas

O OinkQuest é um app de controle financeiro pessoal. Os dados tratados são sensíveis por natureza:

| Informação | Onde é usada | Onde fica guardada |
|---|---|---|
| Salário e rendas extras | Cálculo do teto mensal (`configStore`) | AsyncStorage, chave `@oinkquest:v2:config` |
| Gastos fixos (moradia, contas, assinaturas) | Cálculo do teto mensal (`configStore`) | AsyncStorage, mesma chave |
| Gastos registrados (descrição, valor, data, categoria) | Painel e metas (`gastosStore`) | AsyncStorage, chave `@oinkquest:v2:gastos` |
| Metas e valores-alvo | Aba Metas (`categoriasStore`) | AsyncStorage, chave `@oinkquest:v2:categorias` |
| Progresso das missões | Aba Missões (`missoesStore`) | AsyncStorage, chave `@oinkquest:v2:missoes` |
| Foto da anotação de gastos | Leitura por câmera (`registro.js`) | Não é salva: enviada ao serviço de leitura e descartada |
| Arquivo de backup exportado | Tela do Painel (`backup.js`) | Gerado como texto e entregue pelo menu "Compartilhar" do sistema |
| Endereço e credenciais do serviço de leitura | `services/leituraAnotacao.js` | Ver seção 3 |

### Como são protegidas

- **Armazenamento local, sem nuvem.** Nenhum dado financeiro é enviado a servidores do projeto. Tudo
  fica no aparelho da pessoa (o próprio texto do Painel informa: "Seus dados ficam só neste aparelho").
- **Nada sensível no código-fonte.** O repositório não contém renda, gastos nem dados reais de usuário.
  Os testes automatizados usam apenas valores fictícios e um AsyncStorage simulado em memória
  (`jest.setup.js`), sem tocar em dados reais.
- **Dados validados antes de serem aceitos.** Ao restaurar um backup, `importarBackup` confere o
  identificador do app, a versão do esquema e o formato dos gastos antes de substituir qualquer coisa;
  em caso de erro, os dados atuais permanecem intactos (coberto por teste).
- **Leitura resistente a falhas.** `carregarDado` devolve um valor padrão se o dado salvo estiver
  corrompido ou o armazenamento falhar, evitando que o app quebre exibindo ou expondo dados parciais.
- **Versionamento do esquema.** `prepararStorage` apaga chaves do modelo antigo e registra a versão
  atual, evitando que dados em formato antigo sejam lidos como se fossem do formato novo.
- **Cópia automática do Android desativada** *`"android": { "allowBackup": false }`
  foi adicionado ao `app.json`. Isso impede que o Android copie os dados
  do app para o backup em nuvem da conta Google.
- **Arquivos de ambiente fora do Git.** `.env` e `.env.*` estão no `.gitignore`; o repositório
  só traz o modelo `.env.example`, sem valores reais.

### Limitação conhecida (transparência)

O AsyncStorage **não é criptografado**. Quem tiver acesso ao aparelho desbloqueado, ou a um
aparelho com root/jailbreak, poderia ler os dados do app. Mantemos essa decisão porque o
`expo-secure-store` é indicado para segredos pequenos (tokens, chaves), não para listas de gastos
que crescem. Como evolução, uma opção seria criptografar o conteúdo com uma chave guardada no
SecureStore. O backup exportado também sai em texto puro e deve ser guardado pela pessoa com cuidado.

---

## 2. Estratégia de comunicação segura

O único serviço externo do app é a **leitura de anotações por foto** (`src/services/leituraAnotacao.js`,
chamado pela tela `registro.js`). A estratégia adotada:

- Toda comunicação externa passa por **HTTPS**.
- A chamada fica **isolada em um único módulo** (`services/`), e as telas não usam `fetch` diretamente.
  Assim, a regra de segurança fica em um só lugar.
- A foto é reduzida (`quality: 0.5`) antes do envio, diminuindo a quantidade de dados trafegados.
- Erros de rede e de leitura são traduzidos para mensagens amigáveis (`ErroLeitura`), sem expor
  detalhes técnicos nem dados ao usuário.
---

## 3. Estratégia de armazenamento e uso de tokens e credenciais

- **O app não possui login nem contas de usuário**, portanto não armazena tokens de sessão.
- A única configuração externa é o endereço do serviço de leitura de anotações.
  Modelo de texto:
  INSTRUCAO = `Você lê fotos de anotações de gastos (cadernos, recibos, listas) escritas em português do Brasil.
  Extraia cada gasto como um item com: "descricao" (curta), "valor" (número em reais, ex.: 12.5), "categoria" e "data".
  Categorias permitidas: ${CATEGORIAS_ACEITAS.join(', ')}. Use "outros" se não souber.
  "data" no formato AAAA-MM-DD, ou null se a anotação não tiver data.
  Ignore totais, saldos e textos que não sejam gastos. Se não houver gastos legíveis, devolva {"itens": []}.
  Nunca invente valores: só inclua o que estiver escrito na imagem.`;
  - O valor é lido de variável de ambiente (`.env`), exposto ao app por `app.config.js`
    (`extra`) e acessado por `src/config/env.js`.
  - O arquivo `.env` não é versionado; o repositório contém apenas `.env.example`.
  - Se houver chave de API: ela deve ser **restrita** (por aplicativo e por serviço) no painel do
    provedor. Observação importante: qualquer valor embutido em um app móvel pode, em tese, ser extraído
    do pacote instalado. Por isso, chaves realmente secretas devem ficar em um **backend**, e o app
    só conhece o endereço desse backend.
- Caso passe a existir algum token de usuário no futuro, o plano é guardá-lo com `expo-secure-store`
  (armazenamento seguro do sistema), e **não** no AsyncStorage.

---

## 4. Testes automatizados

**Ferramentas:** Jest (preset `jest-expo`) e React Native Testing Library.
**Tipos de teste:** testes unitários (stores e funções) e teste de hook (`useStore`).

O AsyncStorage é substituído por uma versão em memória (`jest.setup.js`), então os testes são rápidos,
independentes entre si e não alteram dados reais. O relógio é congelado nos testes de missões para
que a contagem de sequência de dias seja reproduzível.

### 4.1 Arquivos testados e o que é verificado

| Módulo testado | Arquivo de teste | Casos | Principais comportamentos verificados |
|---|---|---|---|
| `src/store/storage.js` | `storage.test.js` | 10 | Grava a versão do esquema; apaga chaves do modelo antigo; preserva dados atuais; não quebra se o armazenamento falhar; JSON corrompido volta ao padrão |
| `src/store/gastosStore.js` | `gastosStore.test.js` | 10 | Criar, atualizar e remover gastos; novo gasto vai ao topo e recebe `criadoEm`; persistência; notificação e cancelamento de ouvintes; `somar` |
| `src/store/configStore.js` | `configStore.test.js` | 9 | Cálculo do teto (renda + extras − gastos fixos) por grupo; teto nunca negativo; onboarding; atualização descarta teto manual antigo; mescla com padrões |
| `src/store/categoriasStore.js` | `categoriasStore.test.js` | 11 | Criar/editar/arquivar metas; recusa nome repetido ignorando maiúsculas e acentos; meta arquivada some das telas mas mantém o nome no histórico |
| `src/store/useStore.js` | `useStore.test.js` | 2 | Componente re-renderiza quando o store muda; cancela a inscrição ao desmontar |

**Total até aqui: 42 casos de teste.**

### 4.2 Exemplo de teste executado

Trecho de `categoriasStore.test.js`, que protege uma regra de negócio do app:

```js
it('recusa nome repetido, ignorando maiúsculas e acentos', () => {
  categoriasStore.adicionarMeta('Viagem', 100000);
  expect(categoriasStore.adicionarMeta('viagem', 1)).toBe(false);
  expect(categoriasStore.adicionarMeta('ALIMENTAÇÃO', 1)).toBe(false); // categoria base
  expect(categoriasStore.obterMetas()).toHaveLength(1);
});
```

### 4.3 Resultado da execução dos testes

Comando: `npm run test:coverage`

![resultado dos teste parte 1:](image2.png)

![resultado dos testes parte 2:](image.png)

**Meta de cobertura:** 70% mínimo em instruções, ramos, funções e linhas. O limite está configurado em
`package.json` (`coverageThreshold`): se a cobertura ficar abaixo, o comando falha.

**Escopo medido:** `src/store`, `src/utils`, `src/services` e `src/components`.
As telas em `src/app` (rotas) concentram layout e estilos e não entram no cálculo; a lógica delas foi
mantida nos stores e nas funções utilitárias justamente para poder ser testada.

---

## 5. Mecanismo de lint e análise estática

- **ESLint** com a configuração oficial do Expo (`eslint-config-expo`), que inclui as regras de React e
  de React Hooks.
- **Prettier** (com `eslint-config-prettier`) para padronizar a formatação.
- Regras adicionais definidas em `eslint.config.js`: `eqeqeq` como erro; `no-unused-vars` e `no-console`
  como aviso (permitindo `console.warn` e `console.error`).

## 6. Principais melhorias de organização e separação de responsabilidades

Estrutura do código:

```text
src/
  app/          rotas e telas (Expo Router): apenas apresentação e interação
  components/   componentes reutilizáveis (formulário de configuração, revisão da leitura)
  store/        dados e regras de negócio (gastos, categorias/metas, configuração, missões, backup)
  services/     comunicação com serviços externos (leitura de anotações)
  utils/        funções puras (dinheiro, datas, geração de id)
  test-utils/   auxiliares usados somente pelos testes
```

Melhorias e decisões:

- **Camada de dados separada da interface.** Cada store (`gastosStore`, `categoriasStore`, `configStore`,
  `missoesStore`) cuida de um assunto e expõe operações de criar, ler, atualizar e remover. As telas só chamam
  essas operações.
- **Observação por inscrição.** `useStore` faz a tela se atualizar quando os dados mudam, sem duplicar estado.
- **Valores derivados nunca são salvos.** O teto (`calcularResumo`) e o total acumulado de cada meta são sempre
  calculados a partir dos lançamentos, evitando inconsistências entre dado salvo e dado real.
- **Valores em centavos (inteiros).** Elimina erros de arredondamento com números decimais.
- **Exclusão lógica de metas.** `arquivarMeta` preserva o histórico de gastos já registrados.
- **Persistência centralizada.** Leitura, escrita, versão do esquema e tratamento de erros ficam em `storage.js`.
- **Telas reaproveitadas.** `Onboarding` e `Configurar` usam o mesmo `FormConfiguracao` (modos `inicio` e `editar`).
---

## 7. Instruções para executar os testes e as ferramentas de qualidade

Pré-requisitos: Node.js instalado e dependências do projeto (`npm install`).

```bash
# 1. Instalar as dependências
npm install

# 2. Configurar variáveis de ambiente (apenas se o app usar o serviço de leitura)
cp .env.example .env
# edite o .env com os valores reais (nunca faça commit deste arquivo)

# 3. Rodar os testes
npm test

# 4. Rodar os testes com relatório de cobertura (falha se ficar abaixo de 70%)
npm run test:coverage
#    relatório detalhado em: coverage/lcov-report/index.html

# 5. Rodar o lint
npm run lint

# 6. Corrigir automaticamente o que for possível, e formatar
npm run lint:fix
npm run format
```

Os resultados mostrados neste documento podem ser reproduzidos com os comandos acima.

---
