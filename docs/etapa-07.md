# Etapa 07: Estado global e recurso nativo

## 1. Mecanismo de gerenciamento de estado

O OinkQuest usa stores globais próprios, sem biblioteca externa. Cada store é um módulo JavaScript (singleton) que guarda seus dados em memória, avisa quem está interessado quando eles mudam e grava tudo no AsyncStorage.

| Peça | Arquivo | Papel |
|---|---|---|
| Stores | `src/store/gastosStore.js`, `configStore.js`, `categoriasStore.js`, `missoesStore.js` | Guardam o estado e expõem as operações (criar, ler, atualizar, remover) |
| Padrão observador | `inscrever(fn)` em cada store | A tela se inscreve e é avisada a cada mudança |
| Hook | `src/store/useStore.js` | `useStore(gastosStore, configStore)` inscreve o componente nos stores e o re-renderiza quando algum muda |
| Persistência | `src/store/storage.js` | Única porta de acesso ao AsyncStorage |
| Carga inicial | `src/app/_layout.js` | Carrega todos os stores **antes** de mostrar qualquer tela |

Fluxo de uma mudança de estado:

```
Tela (ação do usuário) ──▶ store.operação() ──▶ atualiza memória ──▶ grava no AsyncStorage
                                                      │
                                                      └─▶ avisa os inscritos ──▶ todas as telas que usam o store se atualizam
```

Exemplo de uso em uma tela:

```js
useStore(gastosStore, configStore, categoriasStore);   // inscreve a tela
const gastos = gastosStore.obterGastos();              // lê o estado atual
gastosStore.atualizarGasto(id, { valorCentavos: 1500 }); // altera: todas as telas inscritas atualizam
```

**Observação:** o `package.json` ainda lista a biblioteca `zustand`, mas ela **não é usada** no código. O gerenciamento de estado é inteiramente o descrito acima.

## 2. Estados tratados globalmente

| Estado global | Store | Quem grava | Quem lê |
|---|---|---|---|
| **Gastos** (lista de gastos com valor, data e categoria) | `gastosStore` | Registrar (manual e por foto), Painel (editar e excluir), restauração de backup | Painel, Metas (valor acumulado das metas), exportação de backup |
| **Configuração** (salário, rendas extras, gastos fixos, dia de virada, onboarding concluído) | `configStore` | Onboarding e tela "Editar configuração" | Painel (teto, ciclo e resumo), `_layout.js` (decide se mostra o onboarding), formulário de configuração |
| **Categorias e metas** (cofres criados pelo usuário) | `categoriasStore` | Metas | Registrar (lista de categorias), Painel (nomes e totais por categoria), Metas, tela de conferência da leitura por foto |
| **Progresso das missões** | `missoesStore` | Missões | Missões, backup |

**Valores derivados nunca são guardados:** o teto mensal, o total gasto no ciclo, o acumulado de cada meta e a sequência de dias das missões são sempre calculados a partir dos estados acima. Assim, não existe cópia desatualizada.

**Estados deliberadamente locais** (não são globais): o valor que está sendo digitado no teclado, o indicador "Lendo a anotação...", a lista de itens lidos da foto e os campos dos formulários. Eles só importam para uma tela e são descartados quando ela fecha.

## 3. Justificativa para o tratamento global

1. **Várias telas dependem dos mesmos dados.** Um gasto registrado na aba Registrar precisa aparecer no Painel (lista, saldo e barra de progresso) e nas Metas (valor acumulado). Com estado local, cada tela teria sua própria cópia.
2. **Fonte única de verdade.** Há um só lugar onde o gasto existe. Editar ou excluir no Painel atualiza as Metas na hora, sem sincronizar nada manualmente.
3. **Evita passar dados por parâmetros de navegação.** Em uma versão anterior do app, voltar da tela Registrar perdia parâmetros do Painel. Com stores, a tela lê o estado direto, sem depender de como o usuário chegou nela.
4. **Alterações de configuração se propagam.** Ao editar renda ou gastos fixos, o teto muda no Painel imediatamente. Isso funciona porque a configuração é global e o teto é calculado.
5. **Persistência consistente.** Cada store grava no AsyncStorage a cada mudança, então os dados sobrevivem a fechar e reabrir o app, e o `_layout.js` carrega tudo antes de qualquer tela aparecer.
6. **Estado local seria insuficiente** porque as telas das abas são desmontadas e remontadas na navegação, o que perderia dados não persistidos.

**Por que não usar Redux, Context API ou Zustand:** o volume de dados é pequeno e o app é simples. Stores próprios têm poucas linhas, não adicionam dependência e são fáceis de explicar e de testar. A limitação assumida é que, a cada mudança, os componentes inscritos são re-renderizados por inteiro, sem seletores finos. Para este volume de dados, isso não causa lentidão.

## 4. Recurso nativo utilizado

**Câmera e galeria**, pela biblioteca `expo-image-picker`, integradas à leitura de anotações de gastos.

**Recurso complementar:** **compartilhamento**, pela API `Share` do React Native, usada para exportar o backup dos dados (Painel → Backup dos dados → Exportar).

## 5. Justificativa da escolha

- O app existe para **registrar gastos**, e muita gente anota gastos em papel (caderno, recibos, listas). A câmera transforma essa anotação em registros sem digitação, o que reforça a proposta de ser simples e rápido.
- É uma **integração real**, e não decorativa: a foto tirada é enviada ao backend, lida pelo Gemini, conferida pelo usuário e gravada nos stores globais, aparecendo no Painel e nas Metas.
- A galeria complementa a câmera: o usuário pode usar uma foto que já tirou antes ou quando a câmera não está disponível.
- O compartilhamento atende a um problema real de um app que guarda tudo localmente: permitir levar uma cópia dos dados para fora do aparelho.
- A biblioteca é compatível com Expo, funciona no Expo Go e dispensa código nativo próprio.

## 6. Permissões necessárias

| Recurso | Permissão | Como é pedida |
|---|---|---|
| Câmera | Android: `CAMERA`. iOS: `NSCameraUsageDescription` | O app pede em tempo de execução, na primeira vez que o usuário escolhe "Tirar foto" |
| Galeria | Nenhuma em tempo de execução. O app usa o seletor de fotos do sistema, que só entrega a foto que o usuário escolher | Não há pedido. O texto `photosPermission` fica declarado no plugin por exigência da plataforma |
| Compartilhamento | Nenhuma | Abre a folha de compartilhamento do sistema |
| Internet | Necessária só para a leitura por foto (backend) | Permissão comum, sem pedido ao usuário |

Os textos mostrados ao usuário estão em `app.json`, no plugin `expo-image-picker`:

```json
["expo-image-picker", {
  "photosPermission": "O OinkQuest usa suas fotos para ler anotações de gastos.",
  "cameraPermission": "O OinkQuest usa a câmera para fotografar anotações de gastos e registrá-los."
}]
```

No Expo Go, as permissões declaradas são as do próprio Expo Go. Em um build do app, valem as declaradas no `app.json`.

## 7. Fluxo de utilização do recurso

1. O usuário abre a aba **Registrar** e toca em **📷 Fotografar Anotação**.
2. Aparece a escolha **Tirar foto**, **Galeria** ou **Cancelar**.
3. Se escolher **Tirar foto**, o app pede a permissão da câmera (`requestCameraPermissionsAsync`). Se for negada, o fluxo para com uma mensagem.
4. O app abre a câmera ou o seletor de fotos (`launchCameraAsync` ou `launchImageLibraryAsync`), com qualidade de 50% e a imagem em Base64.
5. O app envia a foto ao backend e mostra "Lendo a anotação...".
6. Os gastos lidos aparecem na tela **"Confira os gastos lidos"**, onde o usuário corrige, remove ou adiciona itens.
7. Ao confirmar, cada gasto é gravado no **`gastosStore`** (estado global), e o alerta "Gastos salvos!" leva ao Painel.
8. O Painel e as Metas já mostram os novos gastos, porque estão inscritos no mesmo store.

**Exportar backup (compartilhamento):** Painel → "Backup dos dados" → **Exportar** → o sistema abre a folha de compartilhamento com o JSON de todos os dados.

## 8. Tratamento de falhas ou indisponibilidade

| Situação | Comportamento do app |
|---|---|
| Permissão da câmera negada | Alerta "Permissão necessária", que explica como permitir nas configurações do celular e lembra que ainda dá para escolher uma foto da galeria ou digitar o valor. Nenhum dado é alterado |
| Usuário cancela a câmera ou a galeria | Nada acontece e a tela continua como estava |
| Foto sem dados utilizáveis (imagem sem Base64) | Alerta "Foto inválida", pedindo outra imagem |
| Câmera indisponível (emulador sem câmera, aparelho sem câmera ou erro ao abrir) | A exceção é capturada e aparece "Não foi possível ler: algo deu errado ao abrir a foto. Tente novamente." O app não fecha, e o usuário pode usar a galeria ou o registro manual |
| Sem internet, servidor desligado ou erro na leitura | Mensagem específica em português. O registro manual continua funcionando offline |
| Foto sem gastos reconhecíveis | Alerta "Nada encontrado", com dica de foto mais nítida |
| Falha ao exportar o backup | Alerta "Não foi possível exportar o backup." |

Princípio adotado: **o recurso nativo nunca é obrigatório**. Todo o app funciona pelo teclado numérico, e a câmera só acelera o registro.

**Limitação conhecida:** quando a permissão da câmera é negada de forma permanente, o app orienta o usuário a ir às configurações, mas não abre essa tela automaticamente.

## 9. Instruções para execução e teste

### Executar

Pré-requisitos: Node.js 20.6 ou superior, chave do Gemini e celular com Expo Go na mesma rede Wi-Fi do computador.

**Terminal 1: backend**
```powershell
cd oinkquest\backend
Copy-Item .env.example .env     # edite o .env e preencha GEMINI_API_KEY
npm start
```

**Terminal 2: app**
```powershell
cd oinkquest
npm install
npx expo install @react-native-async-storage/async-storage expo-image-picker
Copy-Item .env.example .env     # edite EXPO_PUBLIC_API_URL com o IP do computador
npx expo start
```

Escaneie o QR code com o Expo Go. Testes automatizados do backend: `cd oinkquest\backend` e `npm test`.

### Testar o estado global

| # | Ação | Resultado esperado |
|---|---|---|
| 1 | Em **Registrar**, registre um gasto de R$ 10,00 e vá ao **Painel** | O gasto aparece na lista, e o saldo e a barra de progresso já refletem o valor |
| 2 | Crie uma meta em **Metas**, registre um gasto nessa meta e volte às **Metas** | O valor acumulado da meta aumentou, sem recarregar nada |
| 3 | No **Painel**, toque no gasto, mude o valor e salve; depois abra as **Metas** | O acumulado da meta acompanha a alteração |
| 4 | Toque no card **Ciclo atual**, altere o salário e salve | O teto mensal do Painel muda na hora |
| 5 | No **Painel**, segure um gasto e confirme a exclusão | O gasto some do Painel e o acumulado da meta diminui |
| 6 | Feche o Expo Go, abra de novo | Todos os dados continuam, e o onboarding não reaparece |

### Testar o recurso nativo

| # | Ação | Resultado esperado |
|---|---|---|
| 1 | **Registrar** → 📷 → **Tirar foto** → permitir a câmera → fotografar uma anotação com 2 ou 3 gastos | "Lendo a anotação...", depois a tela de conferência |
| 2 | Corrigir um item e tocar em **Salvar** → **Ver no Painel** | Os gastos aparecem no Painel (estado global atualizado) |
| 3 | 📷 → **Galeria** → escolher uma foto | Mesmo fluxo da câmera |
| 4 | Negar a permissão: Android → Configurações → Apps → Expo Go → Permissões → Câmera → Negar. Depois 📷 → **Tirar foto** | Alerta "Permissão necessária" |
| 5 | 📷 → **Tirar foto** e cancelar na câmera | Volta à tela sem nenhuma mudança |
| 6 | Fotografar uma parede | "Nada encontrado" |
| 7 | **Painel** → Backup dos dados → **Exportar** | Abre a folha de compartilhamento com o JSON |
| 8 | Desligar o backend e tentar ler uma foto | Mensagem de falta de conexão, e o registro manual segue funcionando |