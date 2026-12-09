// src/app/(tabs)/missoes.js
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { missoesStore } from '../../store/missoesStore';
import { categoriasStore } from '../../store/categoriasStore';
import { IconeModerno } from '../../components/IconeModerno';
import { TEMA } from '../../theme/tema';

const ICONES_DISPONIVEIS = [
  'flag-outline',
  'restaurant-outline',
  'car-outline',
  'bag-handle-outline',
  'wallet-outline',
  'cafe-outline',
  'game-controller-outline',
  'medkit-outline',
  'bulb-outline',
  'card-outline',
];
const OPCOES_XP = [25, 35, 50, 80];

export default function Missoes() {
  const insets = useSafeAreaInsets();
  const [estado, setEstado] = useState(() => missoesStore.obterEstado());
  const [filtro, setFiltro] = useState('todas');

  const [categoriasDisponiveis, setCategoriasDisponiveis] = useState(() =>
    typeof categoriasStore?.obterNomesCategorias === 'function'
      ? categoriasStore.obterNomesCategorias()
      : ['Alimentação', 'Transporte', 'Lazer', 'Contas']
  );

  const [modalCriarVisivel, setModalCriarVisivel] = useState(false);
  const [tituloNova, setTituloNova] = useState('');
  const [iconeNova, setIconeNova] = useState('flag-outline');
  const [categoriaNova, setCategoriaNova] = useState('');
  const [automaticaNova, setAutomaticaNova] = useState(true);
  const [regraTipoNova, setRegraTipoNova] = useState('limite_categoria');
  const [valorLimiteNova, setValorLimiteNova] = useState('');
  const [frequenciaNova, setFrequenciaNova] = useState('diaria');
  const [xpNova, setXpNova] = useState(35);

  useEffect(() => {
    const cancelarMissoes = missoesStore.inscrever((novoEstado) => {
      setEstado({ ...novoEstado });
    });
    missoesStore.inicializar();

    let cancelarCategorias = () => {};
    if (typeof categoriasStore?.inscrever === 'function') {
      cancelarCategorias = categoriasStore.inscrever(() => {
        if (typeof categoriasStore?.obterNomesCategorias === 'function') {
          setCategoriasDisponiveis(categoriasStore.obterNomesCategorias());
        }
      });
    }

    return () => {
      cancelarMissoes();
      cancelarCategorias();
    };
  }, []);

  function abrirModalCriar() {
    const listaAtual =
      typeof categoriasStore?.obterNomesCategorias === 'function'
        ? categoriasStore.obterNomesCategorias()
        : categoriasDisponiveis;

    setCategoriasDisponiveis(listaAtual);
    setTituloNova('');
    setIconeNova('flag-outline');
    setCategoriaNova(listaAtual[0] || 'Alimentação');
    setAutomaticaNova(true);
    setRegraTipoNova('limite_categoria');
    setValorLimiteNova('');
    setFrequenciaNova('diaria');
    setXpNova(35);
    setModalCriarVisivel(true);
  }

  async function salvarMissaoPersonalizada() {
    if (!tituloNova.trim()) {
      Alert.alert('Aviso', 'Digite um título para a sua missão.');
      return;
    }

    if (automaticaNova && !categoriaNova) {
      Alert.alert('Aviso', 'Selecione uma categoria para a verificação automática.');
      return;
    }

    const valorNumerico = parseFloat(String(valorLimiteNova).replace(',', '.')) || 0;

    if (automaticaNova && regraTipoNova === 'limite_categoria' && valorNumerico <= 0) {
      Alert.alert('Aviso', 'Informe um valor máximo (R$) válido para o teto da categoria.');
      return;
    }

    await missoesStore.adicionarMissaoPersonalizada({
      titulo: tituloNova.trim(),
      icone: iconeNova,
      xp: xpNova,
      frequencia: frequenciaNova,
      automatica: automaticaNova,
      categoria: categoriaNova,
      regraTipo: automaticaNova ? regraTipoNova : null,
      valorLimite: valorNumerico,
    });

    setModalCriarVisivel(false);
  }

  function confirmarExclusaoMissao(missao) {
    Alert.alert(
      'Excluir Missão',
      `Deseja remover a missão personalizada "${missao.titulo}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: () => missoesStore.removerMissaoPersonalizada(missao.id),
        },
      ]
    );
  }

  const missoesFiltradas = estado.missoes.filter((m) => {
    if (filtro === 'diarias') return m.frequencia === 'diaria';
    if (filtro === 'semanais') return m.frequencia === 'semanal';
    return true;
  });

  async function handleToqueMissao(missao) {
    if (missao.automatica) {
      Alert.alert(
        'Missão Automática',
        missao.falhou
          ? `Limite ultrapassado: ${missao.subtituloStatus}`
          : missao.concluida
          ? `Missão cumprida! ${missao.subtituloStatus || ''}`
          : `Validação automática: ${missao.subtituloStatus || missao.descricao}`
      );
      return;
    }

    await missoesStore.alternarMissaoManual(missao.id);
  }

  function confirmarResetTestes() {
    Alert.alert(
      'Zerar Progresso',
      'Deseja desmarcar as missões e zerar o XP de hoje?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Zerar',
          style: 'destructive',
          onPress: () => {
            if (typeof missoesStore.resetarMissoesHoje === 'function') {
              missoesStore.resetarMissoesHoje();
            }
          },
        },
      ]
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Cabeçalho */}
        <View style={styles.cabecalhoTela}>
          <View style={{ flex: 1 }}>
            <Text style={styles.tituloTela}>Missões</Text>
            <Text style={styles.subtituloTela}>Consistência diária sem complicação</Text>
          </View>

          <TouchableOpacity
            style={styles.botaoReset}
            onPress={confirmarResetTestes}
            activeOpacity={0.7}
          >
            <Ionicons name="refresh-outline" size={16} color={TEMA.cores.textoSuave} />
          </TouchableOpacity>

          <View style={styles.badgeStreak}>
            <Ionicons name="flame" size={15} color={TEMA.cores.primaria} />
            <Text style={styles.textoStreak}>
              {estado.streak} {estado.streak === 1 ? 'dia' : 'dias'}
            </Text>
          </View>
        </View>

        {/* Card de Nível e XP */}
        <View style={styles.cardProgresso}>
          <View style={styles.linhaTopoProgresso}>
            <View style={styles.perfilRow}>
              <IconeModerno
                nome="ribbon-outline"
                cor={TEMA.cores.primaria}
                fundo={TEMA.cores.primariaSuave}
                tamanho={22}
                caixa={46}
                raio={23}
              />
              <View>
                <Text style={styles.nivelTexto}>Nível {estado.progresso.nivel}</Text>
                <Text style={styles.classeTexto}>{estado.progresso.tituloClasse}</Text>
              </View>
            </View>
            <View style={styles.xpPill}>
              <Text style={styles.xpPillTexto}>{estado.progresso.xpTotal} XP</Text>
            </View>
          </View>

          <View style={styles.barraFundo}>
            <View
              style={[
                styles.barraPreenchimento,
                { width: `${estado.progresso.porcentagemNivel}%` },
              ]}
            />
          </View>

          <View style={styles.rodapeProgresso}>
            <Text style={styles.textoMetaDia}>
              Hoje: {estado.diariasConcluidas} de {estado.totalDiarias} missões diárias
            </Text>
            <Text style={styles.textoXpRestante}>
              {estado.progresso.xpNoNivel}/{estado.progresso.xpProximoNivel} XP
            </Text>
          </View>
        </View>

        {/* Banner de Celebração */}
        {estado.todasDiariasConcluidas && (
          <View style={styles.bannerCompleto}>
            <IconeModerno
              nome="sparkles"
              cor={TEMA.cores.sucesso}
              fundo="#FFFFFF"
              tamanho={20}
              caixa={40}
              raio={12}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.bannerCompletoTitulo}>Dia 100% Concluído</Text>
              <Text style={styles.bannerCompletoSub}>
                Todas as tarefas diárias concluídas. Volte amanhã para manter sua sequência.
              </Text>
            </View>
          </View>
        )}

        {/* Filtros + Botão Nova Missão */}
        <View style={styles.filtrosRow}>
          <View style={styles.filtrosEsquerda}>
            {[
              { id: 'todas', label: 'Todas' },
              { id: 'diarias', label: 'Diárias' },
              { id: 'semanais', label: 'Semanais' },
            ].map((tab) => {
              const ativo = filtro === tab.id;
              return (
                <TouchableOpacity
                  key={tab.id}
                  style={[styles.chipFiltro, ativo && styles.chipFiltroAtivo]}
                  onPress={() => setFiltro(tab.id)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.textoChipFiltro, ativo && styles.textoChipFiltroAtivo]}>
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity
            style={styles.botaoCriarMissao}
            onPress={abrirModalCriar}
            activeOpacity={0.85}
          >
            <Ionicons name="add" size={16} color="#FFFFFF" />
            <Text style={styles.textoBotaoCriar}>Nova</Text>
          </TouchableOpacity>
        </View>

        {/* Lista de Missões */}
        {missoesFiltradas.map((item) => {
          const corIcone = item.falhou
            ? TEMA.cores.perigo
            : item.concluida
            ? TEMA.cores.sucesso
            : TEMA.cores.primaria;

          const fundoIcone = item.falhou
            ? TEMA.cores.perigoSuave
            : item.concluida
            ? TEMA.cores.sucessoSuave
            : TEMA.cores.primariaSuave;

          return (
            <TouchableOpacity
              key={item.id}
              style={[
                styles.cardMissao,
                item.concluida && styles.cardMissaoConcluido,
                item.falhou && styles.cardMissaoFalhou,
              ]}
              onPress={() => handleToqueMissao(item)}
              activeOpacity={0.75}
            >
              <View style={{ marginRight: 12 }}>
                <IconeModerno
                  nome={item.icone || item.id}
                  cor={corIcone}
                  fundo={fundoIcone}
                  tamanho={21}
                  caixa={46}
                  raio={15}
                />
              </View>

              <View style={styles.infoMissao}>
                <View style={styles.tagsRow}>
                  <View
                    style={[
                      styles.tagTipo,
                      item.automatica ? styles.tagAuto : styles.tagHabito,
                    ]}
                  >
                    <Ionicons
                      name={item.automatica ? 'flash' : 'hand-left-outline'}
                      size={10}
                      color={item.automatica ? TEMA.cores.alerta : TEMA.cores.roxo}
                    />
                    <Text
                      style={[
                        styles.textoTagTipo,
                        item.automatica ? styles.textoTagAuto : styles.textoTagHabito,
                      ]}
                    >
                      {item.automatica ? 'Automática' : 'Hábito'}
                    </Text>
                  </View>

                  {Boolean(item.categoria) && (
                    <View style={styles.tagCategoria}>
                      <Text style={styles.textoTagCategoria}>{item.categoria}</Text>
                    </View>
                  )}

                  <Text style={styles.textoXpCard}>+{item.xp} XP</Text>
                </View>

                <Text
                  style={[
                    styles.tituloMissao,
                    item.concluida && styles.tituloMissaoConcluida,
                    item.falhou && styles.tituloMissaoFalhou,
                  ]}
                >
                  {item.titulo}
                </Text>
                <Text style={styles.descMissao}>
                  {item.subtituloStatus || item.descricao}
                </Text>
              </View>

              <View style={styles.colunaDireitaCard}>
                <View
                  style={[
                    styles.botaoCheck,
                    item.concluida && styles.botaoCheckAtivo,
                    item.falhou && styles.botaoCheckFalhou,
                    item.automatica && !item.concluida && !item.falhou && styles.botaoCheckAutoPendente,
                  ]}
                >
                  {item.falhou ? (
                    <Ionicons name="close" size={16} color="#FFFFFF" />
                  ) : item.concluida ? (
                    <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                  ) : item.automatica ? (
                    <Ionicons name="flash" size={14} color={TEMA.cores.alerta} />
                  ) : null}
                </View>

                {item.personalizada && (
                  <TouchableOpacity
                    style={styles.botaoExcluirMissao}
                    onPress={() => confirmarExclusaoMissao(item)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons name="trash-outline" size={14} color={TEMA.cores.textoMutado} />
                  </TouchableOpacity>
                )}
              </View>
            </TouchableOpacity>
          );
        })}

        {/* Seção de Conquistas */}
        <Text style={styles.tituloSecao}>Conquistas</Text>
        <View style={styles.gradeConquistas}>
          {estado.conquistas.map((conquista) => (
            <View
              key={conquista.id}
              style={[
                styles.cardConquista,
                conquista.desbloqueado
                  ? styles.cardConquistaAtiva
                  : styles.cardConquistaBloqueada,
              ]}
            >
              <View style={{ marginBottom: 8 }}>
                <IconeModerno
                  nome={conquista.icone || conquista.id}
                  cor={conquista.desbloqueado ? TEMA.cores.primaria : TEMA.cores.textoMutado}
                  fundo={conquista.desbloqueado ? TEMA.cores.primariaSuave : TEMA.cores.superficieSecundaria}
                  tamanho={22}
                  caixa={46}
                  raio={23}
                />
              </View>
              <Text style={styles.tituloConquista}>{conquista.titulo}</Text>
              <Text style={styles.descConquista}>{conquista.descricao}</Text>
              <View
                style={[
                  styles.seloStatus,
                  conquista.desbloqueado
                    ? styles.seloDesbloqueado
                    : styles.seloBloqueado,
                ]}
              >
                <Text
                  style={[
                    styles.textoSeloStatus,
                    conquista.desbloqueado
                      ? styles.textoSeloDesbloqueado
                      : styles.textoSeloBloqueado,
                  ]}
                >
                  {conquista.desbloqueado ? 'Desbloqueada' : 'Bloqueada'}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* Modal de Criação de Missão */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalCriarVisivel}
        onRequestClose={() => setModalCriarVisivel(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.fundoModal}
        >
          <View style={styles.conteudoModal}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.tituloModal}>Criar Missão Personalizada</Text>

              <Text style={styles.labelModal}>Nome da Missão</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: Limite de Lanche, Aportar na Viagem"
                placeholderTextColor={TEMA.cores.textoMutado}
                value={tituloNova}
                onChangeText={setTituloNova}
              />

              <Text style={styles.labelModal}>Ícone</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.listaHorizontalModal}
              >
                {ICONES_DISPONIVEIS.map((ic) => {
                  const selecionado = iconeNova === ic;
                  return (
                    <TouchableOpacity
                      key={ic}
                      style={[
                        styles.chipIcone,
                        selecionado && styles.chipIconeAtivo,
                      ]}
                      onPress={() => setIconeNova(ic)}
                    >
                      <Ionicons
                        name={ic}
                        size={20}
                        color={selecionado ? TEMA.cores.primaria : TEMA.cores.textoSuave}
                      />
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <Text style={styles.labelModal}>Categoria Vinculada</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.listaHorizontalModal}
              >
                {categoriasDisponiveis.map((cat) => {
                  const selecionada = categoriaNova === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[
                        styles.chipOpcao,
                        selecionada && styles.chipOpcaoAtiva,
                      ]}
                      onPress={() => setCategoriaNova(cat)}
                    >
                      <Text
                        style={[
                          styles.textoChipOpcao,
                          selecionada && styles.textoChipOpcaoAtiva,
                        ]}
                      >
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <Text style={styles.labelModal}>Modo de Conclusão</Text>
              <View style={styles.segmentoRow}>
                <TouchableOpacity
                  style={[
                    styles.botaoSegmento,
                    automaticaNova && styles.botaoSegmentoAtivo,
                  ]}
                  onPress={() => setAutomaticaNova(true)}
                >
                  <Ionicons
                    name="flash"
                    size={14}
                    color={automaticaNova ? TEMA.cores.primaria : TEMA.cores.textoSuave}
                  />
                  <Text
                    style={[
                      styles.textoSegmento,
                      automaticaNova && styles.textoSegmentoAtivo,
                    ]}
                  >
                    Automática
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.botaoSegmento,
                    !automaticaNova && styles.botaoSegmentoAtivo,
                  ]}
                  onPress={() => setAutomaticaNova(false)}
                >
                  <Ionicons
                    name="hand-left-outline"
                    size={14}
                    color={!automaticaNova ? TEMA.cores.primaria : TEMA.cores.textoSuave}
                  />
                  <Text
                    style={[
                      styles.textoSegmento,
                      !automaticaNova && styles.textoSegmentoAtivo,
                    ]}
                  >
                    Hábito (Manual)
                  </Text>
                </TouchableOpacity>
              </View>

              {automaticaNova && (
                <View style={styles.blocoRegraAuto}>
                  <Text style={styles.labelModal}>Regra de Gasto na Categoria</Text>

                  {[
                    {
                      id: 'limite_categoria',
                      icone: 'shield-checkmark-outline',
                      titulo: 'Teto de gasto',
                      desc: 'Não ultrapassar um valor máximo na categoria',
                    },
                    {
                      id: 'zero_categoria',
                      icone: 'ban-outline',
                      titulo: 'Zero gasto',
                      desc: 'Manter R$ 0,00 gastos na categoria no período',
                    },
                    {
                      id: 'registrar_categoria',
                      icone: 'wallet-outline',
                      titulo: 'Registrar / Aportar',
                      desc: 'Concluir ao lançar um gasto ou meta na categoria',
                    },
                  ].map((regra) => {
                    const ativa = regraTipoNova === regra.id;
                    return (
                      <TouchableOpacity
                        key={regra.id}
                        style={[styles.cardRegra, ativa && styles.cardRegraAtiva]}
                        onPress={() => setRegraTipoNova(regra.id)}
                      >
                        <View style={styles.linhaTituloRegra}>
                          <Ionicons
                            name={regra.icone}
                            size={16}
                            color={ativa ? TEMA.cores.primaria : TEMA.cores.textoSecundario}
                          />
                          <Text
                            style={[
                              styles.tituloRegra,
                              ativa && styles.tituloRegraAtiva,
                            ]}
                          >
                            {regra.titulo}
                          </Text>
                        </View>
                        <Text style={styles.descRegra}>{regra.desc}</Text>
                      </TouchableOpacity>
                    );
                  })}

                  {(regraTipoNova === 'limite_categoria' ||
                    regraTipoNova === 'registrar_categoria') && (
                    <View style={{ marginTop: 8 }}>
                      <Text style={styles.labelModal}>
                        {regraTipoNova === 'limite_categoria'
                          ? 'Valor Máximo Permitido (R$)'
                          : 'Valor Mínimo (R$ — opcional)'}
                      </Text>
                      <TextInput
                        style={styles.input}
                        placeholder="Ex: 25,00"
                        placeholderTextColor={TEMA.cores.textoMutado}
                        keyboardType="numeric"
                        value={valorLimiteNova}
                        onChangeText={setValorLimiteNova}
                      />
                    </View>
                  )}
                </View>
              )}

              <Text style={styles.labelModal}>Frequência</Text>
              <View style={styles.segmentoRow}>
                {[
                  { id: 'diaria', label: 'Diária' },
                  { id: 'semanal', label: 'Semanal' },
                ].map((freq) => {
                  const ativa = frequenciaNova === freq.id;
                  return (
                    <TouchableOpacity
                      key={freq.id}
                      style={[styles.botaoSegmento, ativa && styles.botaoSegmentoAtivo]}
                      onPress={() => setFrequenciaNova(freq.id)}
                    >
                      <Text
                        style={[
                          styles.textoSegmento,
                          ativa && styles.textoSegmentoAtivo,
                        ]}
                      >
                        {freq.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.labelModal}>Recompensa (XP)</Text>
              <View style={styles.xpRowModal}>
                {OPCOES_XP.map((valorXp) => {
                  const ativo = xpNova === valorXp;
                  return (
                    <TouchableOpacity
                      key={valorXp}
                      style={[styles.chipXpModal, ativo && styles.chipXpModalAtivo]}
                      onPress={() => setXpNova(valorXp)}
                    >
                      <Text
                        style={[
                          styles.textoChipXpModal,
                          ativo && styles.textoChipXpModalAtivo,
                        ]}
                      >
                        +{valorXp} XP
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.acoesModal}>
                <TouchableOpacity
                  style={[styles.botaoModal, styles.botaoCancelar]}
                  onPress={() => setModalCriarVisivel(false)}
                >
                  <Text style={styles.textoBotaoCancelar}>Cancelar</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.botaoModal, styles.botaoSalvar]}
                  onPress={salvarMissaoPersonalizada}
                >
                  <Text style={styles.textoBotaoSalvar}>Criar Missão</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: TEMA.cores.fundo,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 28,
  },
  cabecalhoTela: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    marginBottom: 14,
    gap: 8,
  },
  tituloTela: {
    fontSize: 24,
    fontWeight: '800',
    color: TEMA.cores.textoPrincipal,
    letterSpacing: -0.5,
  },
  subtituloTela: {
    fontSize: 12,
    color: TEMA.cores.textoSuave,
    marginTop: 2,
  },
  botaoReset: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: TEMA.cores.superficie,
    borderWidth: 1,
    borderColor: TEMA.cores.borda,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeStreak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: TEMA.cores.primariaSuave,
    borderWidth: 1,
    borderColor: TEMA.cores.primariaBorda,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
  },
  textoStreak: {
    fontSize: 13,
    fontWeight: '700',
    color: TEMA.cores.primaria,
  },
  cardProgresso: {
    backgroundColor: TEMA.cores.superficie,
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: TEMA.cores.bordaSutil,
    ...TEMA.sombraSuave,
  },
  linhaTopoProgresso: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  perfilRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  nivelTexto: {
    fontSize: 16,
    fontWeight: '800',
    color: TEMA.cores.textoPrincipal,
  },
  classeTexto: {
    fontSize: 12,
    color: TEMA.cores.textoSuave,
    marginTop: 1,
  },
  xpPill: {
    backgroundColor: TEMA.cores.primaria,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },
  xpPillTexto: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  barraFundo: {
    height: 8,
    backgroundColor: TEMA.cores.superficieSecundaria,
    borderRadius: 4,
    overflow: 'hidden',
  },
  barraPreenchimento: {
    height: '100%',
    backgroundColor: TEMA.cores.primaria,
    borderRadius: 4,
  },
  rodapeProgresso: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  textoMetaDia: {
    fontSize: 12,
    fontWeight: '600',
    color: TEMA.cores.textoSecundario,
  },
  textoXpRestante: {
    fontSize: 12,
    fontWeight: '600',
    color: TEMA.cores.textoSuave,
  },
  bannerCompleto: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: TEMA.cores.sucessoSuave,
    borderWidth: 1,
    borderColor: TEMA.cores.sucessoBorda,
    borderRadius: 18,
    padding: 14,
    marginBottom: 14,
  },
  bannerCompletoTitulo: {
    fontSize: 14,
    fontWeight: '700',
    color: TEMA.cores.sucesso,
  },
  bannerCompletoSub: {
    fontSize: 12,
    color: TEMA.cores.textoSecundario,
    marginTop: 2,
  },
  filtrosRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
    gap: 8,
  },
  filtrosEsquerda: {
    flexDirection: 'row',
    gap: 6,
    flexShrink: 1,
  },
  chipFiltro: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: TEMA.cores.superficie,
    borderWidth: 1,
    borderColor: TEMA.cores.borda,
  },
  chipFiltroAtivo: {
    backgroundColor: TEMA.cores.primaria,
    borderColor: TEMA.cores.primaria,
  },
  textoChipFiltro: {
    fontSize: 12,
    fontWeight: '600',
    color: TEMA.cores.textoSuave,
  },
  textoChipFiltroAtivo: {
    color: '#FFFFFF',
  },
  botaoCriarMissao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: TEMA.cores.primaria,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    ...TEMA.sombraSuave,
  },
  textoBotaoCriar: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  cardMissao: {
    backgroundColor: TEMA.cores.superficie,
    padding: 14,
    borderRadius: 18,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: TEMA.cores.bordaSutil,
    ...TEMA.sombraSuave,
  },
  cardMissaoConcluido: {
    backgroundColor: TEMA.cores.sucessoSuave,
    borderColor: TEMA.cores.sucessoBorda,
  },
  cardMissaoFalhou: {
    backgroundColor: TEMA.cores.perigoSuave,
    borderColor: TEMA.cores.perigoBorda,
  },
  infoMissao: {
    flex: 1,
    paddingRight: 10,
  },
  tagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 5,
  },
  tagTipo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  tagAuto: {
    backgroundColor: TEMA.cores.alertaSuave,
  },
  tagHabito: {
    backgroundColor: TEMA.cores.roxoSuave,
  },
  textoTagTipo: {
    fontSize: 10,
    fontWeight: '700',
  },
  textoTagAuto: {
    color: '#B45309',
  },
  textoTagHabito: {
    color: TEMA.cores.roxo,
  },
  tagCategoria: {
    backgroundColor: TEMA.cores.primariaSuave,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  textoTagCategoria: {
    fontSize: 10,
    fontWeight: '700',
    color: TEMA.cores.primaria,
  },
  textoXpCard: {
    fontSize: 11,
    fontWeight: '700',
    color: TEMA.cores.primaria,
  },
  tituloMissao: {
    fontSize: 14,
    fontWeight: '700',
    color: TEMA.cores.textoPrincipal,
  },
  tituloMissaoConcluida: {
    color: TEMA.cores.sucesso,
  },
  tituloMissaoFalhou: {
    color: TEMA.cores.perigo,
  },
  descMissao: {
    fontSize: 12,
    color: TEMA.cores.textoSuave,
    marginTop: 2,
    lineHeight: 17,
  },
  colunaDireitaCard: {
    alignItems: 'center',
    gap: 8,
  },
  botaoCheck: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: TEMA.cores.borda,
    justifyContent: 'center',
    alignItems: 'center',
  },
  botaoCheckAutoPendente: {
    borderColor: '#FCD34D',
    backgroundColor: TEMA.cores.alertaSuave,
  },
  botaoCheckAtivo: {
    backgroundColor: TEMA.cores.sucesso,
    borderColor: TEMA.cores.sucesso,
  },
  botaoCheckFalhou: {
    backgroundColor: TEMA.cores.perigo,
    borderColor: TEMA.cores.perigo,
  },
  botaoExcluirMissao: {
    padding: 4,
  },
  tituloSecao: {
    fontSize: 18,
    fontWeight: '800',
    color: TEMA.cores.textoPrincipal,
    marginTop: 18,
    marginBottom: 12,
    letterSpacing: -0.3,
  },
  gradeConquistas: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  cardConquista: {
    width: '48%',
    backgroundColor: TEMA.cores.superficie,
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    alignItems: 'center',
    borderWidth: 1,
    ...TEMA.sombraSuave,
  },
  cardConquistaAtiva: {
    borderColor: TEMA.cores.primariaBorda,
  },
  cardConquistaBloqueada: {
    borderColor: TEMA.cores.borda,
    opacity: 0.65,
  },
  tituloConquista: {
    fontSize: 13,
    fontWeight: '700',
    color: TEMA.cores.textoPrincipal,
    textAlign: 'center',
  },
  descConquista: {
    fontSize: 11,
    color: TEMA.cores.textoSuave,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 15,
  },
  seloStatus: {
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  seloDesbloqueado: {
    backgroundColor: TEMA.cores.primariaSuave,
  },
  seloBloqueado: {
    backgroundColor: TEMA.cores.superficieSecundaria,
  },
  textoSeloStatus: {
    fontSize: 10,
    fontWeight: '700',
  },
  textoSeloDesbloqueado: {
    color: TEMA.cores.primaria,
  },
  textoSeloBloqueado: {
    color: TEMA.cores.textoMutado,
  },
  fundoModal: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  conteudoModal: {
    backgroundColor: TEMA.cores.superficie,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '90%',
  },
  tituloModal: {
    fontSize: 18,
    fontWeight: '800',
    color: TEMA.cores.textoPrincipal,
    marginBottom: 14,
  },
  labelModal: {
    fontSize: 12,
    fontWeight: '700',
    color: TEMA.cores.textoSecundario,
    marginBottom: 6,
    marginTop: 8,
  },
  input: {
    height: 46,
    borderWidth: 1,
    borderColor: TEMA.cores.borda,
    borderRadius: 14,
    paddingHorizontal: 14,
    fontSize: 14,
    color: TEMA.cores.textoPrincipal,
    backgroundColor: TEMA.cores.fundo,
  },
  listaHorizontalModal: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 4,
  },
  chipIcone: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: TEMA.cores.fundo,
    borderWidth: 1,
    borderColor: TEMA.cores.borda,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipIconeAtivo: {
    backgroundColor: TEMA.cores.primariaSuave,
    borderColor: TEMA.cores.primaria,
  },
  chipOpcao: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: TEMA.cores.fundo,
    borderWidth: 1,
    borderColor: TEMA.cores.borda,
  },
  chipOpcaoAtiva: {
    backgroundColor: TEMA.cores.primaria,
    borderColor: TEMA.cores.primaria,
  },
  textoChipOpcao: {
    fontSize: 12,
    fontWeight: '600',
    color: TEMA.cores.textoSecundario,
  },
  textoChipOpcaoAtiva: {
    color: '#FFFFFF',
  },
  segmentoRow: {
    flexDirection: 'row',
    gap: 8,
  },
  botaoSegmento: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: TEMA.cores.borda,
    backgroundColor: TEMA.cores.fundo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoSegmentoAtivo: {
    backgroundColor: TEMA.cores.primariaSuave,
    borderColor: TEMA.cores.primaria,
  },
  textoSegmento: {
    fontSize: 12,
    fontWeight: '600',
    color: TEMA.cores.textoSuave,
  },
  textoSegmentoAtivo: {
    color: TEMA.cores.primaria,
    fontWeight: '700',
  },
  blocoRegraAuto: {
    marginTop: 6,
  },
  cardRegra: {
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: TEMA.cores.borda,
    backgroundColor: TEMA.cores.fundo,
    marginBottom: 6,
  },
  cardRegraAtiva: {
    backgroundColor: TEMA.cores.primariaSuave,
    borderColor: TEMA.cores.primaria,
  },
  linhaTituloRegra: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tituloRegra: {
    fontSize: 13,
    fontWeight: '700',
    color: TEMA.cores.textoPrincipal,
  },
  tituloRegraAtiva: {
    color: TEMA.cores.primaria,
  },
  descRegra: {
    fontSize: 11,
    color: TEMA.cores.textoSuave,
    marginTop: 2,
  },
  xpRowModal: {
    flexDirection: 'row',
    gap: 8,
  },
  chipXpModal: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: TEMA.cores.borda,
    backgroundColor: TEMA.cores.fundo,
    alignItems: 'center',
  },
  chipXpModalAtivo: {
    backgroundColor: TEMA.cores.primaria,
    borderColor: TEMA.cores.primaria,
  },
  textoChipXpModal: {
    fontSize: 12,
    fontWeight: '700',
    color: TEMA.cores.textoSecundario,
  },
  textoChipXpModalAtivo: {
    color: '#FFFFFF',
  },
  acoesModal: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
    marginBottom: 8,
  },
  botaoModal: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
  },
  botaoCancelar: {
    backgroundColor: TEMA.cores.superficieSecundaria,
  },
  textoBotaoCancelar: {
    color: TEMA.cores.textoSuave,
    fontWeight: '700',
    fontSize: 14,
  },
  botaoSalvar: {
    backgroundColor: TEMA.cores.primaria,
  },
  textoBotaoSalvar: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
});