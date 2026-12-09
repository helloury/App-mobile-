import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { categoriasStore } from '../../store/categoriasStore';
import { gastosStore, somar } from '../../store/gastosStore';
import { useStore } from '../../store/useStore';
import { formatar, paraCentavos, paraTexto } from '../../utils/dinheiro';

export default function Metas() {
  const insets = useSafeAreaInsets();
  useStore(categoriasStore, gastosStore);

  const metas = categoriasStore.obterMetas();
  const gastos = gastosStore.obterGastos();

  const [modalVisivel, setModalVisivel] = useState(false);
  const [novoTitulo, setNovoTitulo] = useState('');
  const [novoAlvo, setNovoAlvo] = useState('');
  const [metaEditando, setMetaEditando] = useState(null);

  // O valor acumulado NÃO é salvo: é sempre calculado a partir dos gastos da meta
  function acumuladoDe(metaId) {
    return somar(gastos.filter((g) => g.categoriaId === metaId));
  }

  // Totais consolidados para o resumo superior
  const totalAcumulado = metas.reduce((acc, item) => acc + acumuladoDe(item.id), 0);
  const totalAlvo = metas.reduce((acc, item) => acc + (item.alvoCentavos || 0), 0);
  const percGeral = totalAlvo > 0 ? Math.min((totalAcumulado / totalAlvo) * 100, 100) : 0;

  function fecharModal() {
    setModalVisivel(false);
    setMetaEditando(null);
  }

  function abrirNova() {
    setMetaEditando(null);
    setNovoTitulo('');
    setNovoAlvo('');
    setModalVisivel(true);
  }

  function abrirEdicao(item) {
    setMetaEditando(item);
    setNovoTitulo(item.nome);
    setNovoAlvo(paraTexto(item.alvoCentavos));
    setModalVisivel(true);
  }

  function confirmarExclusaoMeta(item) {
    Alert.alert(
      'Excluir Meta',
      `Deseja remover a meta "${item.nome}"? Os gastos já registrados continuam no histórico.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: () => categoriasStore.arquivarMeta(item.id),
        },
      ]
    );
  }

  function salvarMeta() {
    if (!novoTitulo.trim() || !novoAlvo.trim()) {
      Alert.alert('Aviso', 'Preencha o nome da meta e o valor alvo.');
      return;
    }

    const alvoCentavos = paraCentavos(novoAlvo);
    if (alvoCentavos <= 0) {
      Alert.alert('Aviso', 'Informe um valor alvo válido.');
      return;
    }

    const ok = metaEditando
      ? categoriasStore.atualizarMeta(metaEditando.id, { nome: novoTitulo, alvoCentavos })
      : categoriasStore.adicionarMeta(novoTitulo, alvoCentavos);

    if (!ok) {
      Alert.alert('Aviso', 'Já existe uma meta ou categoria com esse nome.');
      return;
    }

    setNovoTitulo('');
    setNovoAlvo('');
    fecharModal();
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + 6 }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Cabeçalho da Tela */}
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.tituloTela}>Cofres de Metas</Text>
            <Text style={styles.subtituloTela}>
              {metas.length === 0
                ? 'Organize seus objetivos financeiros'
                : `${metas.length} ${metas.length === 1 ? 'cofre ativo' : 'cofres ativos'}`}
            </Text>
          </View>

          {metas.length > 0 && (
            <View style={styles.pillDica}>
              <Ionicons name="information-circle-outline" size={14} color="#64748B" />
              <Text style={styles.textoPillDica}>Toque p/ editar</Text>
            </View>
          )}
        </View>

        {/* Resumo Consolidado (exibido quando há metas) */}
        {metas.length > 0 && (
          <View style={styles.heroResumoCard}>
            <View style={styles.heroTopoRow}>
              <View style={styles.badgeResumoRow}>
                <View style={styles.pontoVerde} />
                <Text style={styles.labelResumo}>TOTAL GUARDADO</Text>
              </View>
              <Text style={styles.percGeralTexto}>{percGeral.toFixed(0)}%</Text>
            </View>

            <Text style={styles.valorTotalAcumulado} numberOfLines={1} adjustsFontSizeToFit>
              {formatar(totalAcumulado)}
            </Text>
            <Text style={styles.valorTotalAlvo}>
              de {formatar(totalAlvo)} em objetivos
            </Text>

            <View style={styles.barraGeralFundo}>
              <View style={[styles.barraGeralPreenchimento, { width: `${percGeral}%` }]} />
            </View>
          </View>
        )}

        {/* Lista de Cofres ou Estado Vazio */}
        {metas.length === 0 ? (
          <View style={styles.cardVazio}>
            <View style={styles.iconeVazioCircle}>
              <Ionicons name="flag-outline" size={28} color="#10B981" />
            </View>
            <Text style={styles.textoVazio}>Nenhuma meta cadastrada</Text>
            <Text style={styles.subtextoVazio}>
              Crie cofres para separar dinheiro para viagens, compras ou reserva de emergência.
            </Text>
            <TouchableOpacity
              style={styles.botaoCriarVazio}
              onPress={abrirNova}
              activeOpacity={0.85}
            >
              <Ionicons name="add-circle" size={18} color="#FFFFFF" />
              <Text style={styles.textoBotaoCriarVazio}>Criar primeira meta</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <Text style={styles.secaoLabel}>SEUS COFRES · SEGURE PARA EXCLUIR</Text>
            {metas.map((item) => {
              const acumulado = acumuladoDe(item.id);
              const perc =
                item.alvoCentavos > 0
                  ? Math.min((acumulado / item.alvoCentavos) * 100, 100)
                  : 0;
              const concluida = perc >= 100;
              const restante = Math.max(item.alvoCentavos - acumulado, 0);

              return (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.cardMeta, concluida && styles.cardMetaConcluida]}
                  activeOpacity={0.75}
                  onPress={() => abrirEdicao(item)}
                  onLongPress={() => confirmarExclusaoMeta(item)}
                  delayLongPress={350}
                >
                  {/* Linha Superior do Card */}
                  <View style={styles.cardTopoRow}>
                    <View style={styles.cardTituloGrupo}>
                      <View
                        style={[
                          styles.iconeMetaBadge,
                          concluida && styles.iconeMetaBadgeConcluida,
                        ]}
                      >
                        <Ionicons
                          name={concluida ? 'trophy' : 'flag'}
                          size={16}
                          color={concluida ? '#E83E8C' : '#10B981'}
                        />
                      </View>
                      <Text style={styles.tituloMeta} numberOfLines={1}>
                        {item.nome}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.pillPorcentagem,
                        concluida && styles.pillPorcentagemConcluida,
                      ]}
                    >
                      <Text
                        style={[
                          styles.textoPillPorcentagem,
                          concluida && styles.textoPillPorcentagemConcluida,
                        ]}
                      >
                        {concluida ? 'Concluída' : `${perc.toFixed(0)}%`}
                      </Text>
                    </View>
                  </View>

                  {/* Valores */}
                  <View style={styles.valoresRow}>
                    <Text style={styles.valorAcumulado}>{formatar(acumulado)}</Text>
                    <Text style={styles.valorAlvo}>de {formatar(item.alvoCentavos)}</Text>
                  </View>

                  {/* Barra de Progresso */}
                  <View style={styles.barraFundo}>
                    <View
                      style={[
                        styles.barraProgresso,
                        {
                          width: `${perc}%`,
                          backgroundColor: concluida ? '#E83E8C' : '#10B981',
                        },
                      ]}
                    />
                  </View>

                  {/* Rodapé Sutil */}
                  <View style={styles.cardRodapeRow}>
                    <Text style={styles.textoRestante}>
                      {concluida
                        ? 'Objetivo alcançado!'
                        : `Faltam ${formatar(restante)}`}
                    </Text>
                    <Ionicons name="pencil-outline" size={13} color="#94A3B8" />
                  </View>
                </TouchableOpacity>
              );
            })}
          </>
        )}
      </ScrollView>

      {/* Botão Flutuante (FAB) */}
      <TouchableOpacity
        style={styles.botaoFlutuante}
        onPress={abrirNova}
        activeOpacity={0.85}
      >
        <Ionicons name="add" size={28} color="#FFFFFF" />
      </TouchableOpacity>

      {/* Modal Nova Meta / Editar Meta */}
      <Modal
        animationType="fade"
        transparent
        visible={modalVisivel}
        onRequestClose={fecharModal}
      >
        <View style={styles.fundoModal}>
          <View style={styles.conteudoModal}>
            <View style={styles.modalHeaderRow}>
              <View style={styles.modalTituloGrupo}>
                <View style={styles.modalIconeBadge}>
                  <Ionicons name="flag" size={18} color="#10B981" />
                </View>
                <Text style={styles.tituloModal}>
                  {metaEditando ? 'Editar Meta' : 'Nova Meta'}
                </Text>
              </View>

              <TouchableOpacity onPress={fecharModal} hitSlop={8}>
                <Ionicons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>

            <Text style={styles.labelInput}>NOME DO COFRE</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex: Notebook, Viagem, Reserva"
              placeholderTextColor="#94A3B8"
              value={novoTitulo}
              onChangeText={setNovoTitulo}
              maxLength={35}
            />

            <Text style={styles.labelInput}>VALOR ALVO (R$)</Text>
            <TextInput
              style={styles.input}
              placeholder="0,00"
              placeholderTextColor="#94A3B8"
              keyboardType="numeric"
              value={novoAlvo}
              onChangeText={setNovoAlvo}
            />

            <View style={styles.acoesModal}>
              <TouchableOpacity
                activeOpacity={0.75}
                style={[styles.botaoModal, styles.botaoCancelar]}
                onPress={fecharModal}
              >
                <Text style={styles.textoBotaoCancelar}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                style={[styles.botaoModal, styles.botaoSalvar]}
                onPress={salvarMeta}
              >
                <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
                <Text style={styles.textoBotaoSalvar}>Salvar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 100,
  },

  /* Cabeçalho */
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    marginBottom: 14,
  },
  tituloTela: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.4,
  },
  subtituloTela: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  pillDica: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 4,
  },
  textoPillDica: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },

  /* Hero Card Resumo Geral */
  heroResumoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 18,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
  },
  heroTopoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  badgeResumoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pontoVerde: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  labelResumo: {
    fontSize: 10,
    fontWeight: '800',
    color: '#059669',
    letterSpacing: 1,
  },
  percGeralTexto: {
    fontSize: 12,
    fontWeight: '800',
    color: '#059669',
    fontVariant: ['tabular-nums'],
  },
  valorTotalAcumulado: {
    fontSize: 30,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums'],
  },
  valorTotalAlvo: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    marginBottom: 12,
    fontVariant: ['tabular-nums'],
  },
  barraGeralFundo: {
    height: 8,
    backgroundColor: '#ECFDF5',
    borderRadius: 999,
    overflow: 'hidden',
  },
  barraGeralPreenchimento: {
    height: '100%',
    backgroundColor: '#10B981',
    borderRadius: 999,
  },

  /* Rótulo Seção */
  secaoLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.8,
    marginLeft: 4,
    marginBottom: 10,
  },

  /* Estado Vazio */
  cardVazio: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 32,
    paddingHorizontal: 24,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  iconeVazioCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  textoVazio: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 6,
  },
  subtextoVazio: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 18,
  },
  botaoCriarVazio: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E83E8C',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 999,
    gap: 6,
    shadowColor: '#E83E8C',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  textoBotaoCriarVazio: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },

  /* Card de Meta */
  cardMeta: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 22,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  cardMetaConcluida: {
    borderColor: '#FCE7F3',
  },
  cardTopoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardTituloGrupo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  iconeMetaBadge: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconeMetaBadgeConcluida: {
    backgroundColor: '#FFF0F5',
  },
  tituloMeta: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
  },
  pillPorcentagem: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  pillPorcentagemConcluida: {
    backgroundColor: '#FFF0F5',
  },
  textoPillPorcentagem: {
    fontSize: 11,
    fontWeight: '800',
    color: '#059669',
    fontVariant: ['tabular-nums'],
  },
  textoPillPorcentagemConcluida: {
    color: '#E83E8C',
  },
  valoresRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginTop: 12,
    marginBottom: 8,
  },
  valorAcumulado: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    fontVariant: ['tabular-nums'],
  },
  valorAlvo: {
    fontSize: 12,
    color: '#64748B',
    fontVariant: ['tabular-nums'],
  },
  barraFundo: {
    height: 10,
    backgroundColor: '#F1F5F9',
    borderRadius: 999,
    overflow: 'hidden',
  },
  barraProgresso: {
    height: '100%',
    borderRadius: 999,
  },
  cardRodapeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  textoRestante: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    fontVariant: ['tabular-nums'],
  },

  /* Botão Flutuante (FAB) */
  botaoFlutuante: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#E83E8C',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#E83E8C',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },

  /* Modal */
  fundoModal: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  conteudoModal: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 22,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 6,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  modalTituloGrupo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  modalIconeBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tituloModal: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  labelInput: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.8,
    marginBottom: 6,
    marginLeft: 2,
  },
  input: {
    height: 50,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 14,
    marginBottom: 14,
    fontSize: 14,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  acoesModal: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  botaoModal: {
    height: 48,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  botaoCancelar: {
    flex: 1,
    backgroundColor: '#E2E8F0',
  },
  textoBotaoCancelar: {
    color: '#475569',
    fontSize: 14,
    fontWeight: '700',
  },
  botaoSalvar: {
    flex: 1.4,
    backgroundColor: '#E83E8C',
    shadowColor: '#E83E8C',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  textoBotaoSalvar: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});