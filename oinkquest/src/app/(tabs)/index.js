import React, { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { gastosStore, somar } from '../../store/gastosStore';
import { categoriasStore } from '../../store/categoriasStore';
import { configStore, calcularResumo } from '../../store/configStore';
import { useStore } from '../../store/useStore';
import { formatar, paraCentavos, paraTexto } from '../../utils/dinheiro';
import {
  hojeISO,
  cicloContendo,
  cicloAnterior,
  dentroDoCiclo,
  rotuloCiclo,
  rotuloData,
  paraBR,
  deBR,
} from '../../utils/datas';

// Dias que faltam até o fim do ciclo, contando hoje (mínimo 1).
// Usa UTC para o horário de verão não bagunçar a diferença entre as datas.
function diasRestantesNoCiclo(ciclo) {
  const [a, m, d] = ciclo.fim.split('-').map(Number);
  const hoje = new Date();
  const fim = Date.UTC(a, m - 1, d);
  const inicioHoje = Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  return Math.max(1, Math.round((fim - inicioHoje) / 86400000) + 1);
}

export default function Dashboard() {
  const insets = useSafeAreaInsets();
  useStore(gastosStore, configStore, categoriasStore);

  const config = configStore.obter();
  const resumo = calcularResumo(config);
  const limiteMensal = resumo.teto;
  const diaCiclo = config.diaVirada;
  const hoje = hojeISO();
  const ciclo = cicloContendo(hoje, diaCiclo);

  const [categoriaSelecionada, setCategoriaSelecionada] = useState(null);

  const [gastoEditando, setGastoEditando] = useState(null);
  const [editTitulo, setEditTitulo] = useState('');
  const [editValor, setEditValor] = useState('');
  const [editData, setEditData] = useState('');

  // Só entram nos cálculos os gastos do ciclo atual
  const todosGastos = gastosStore.obterGastos();
  const gastosCiclo = todosGastos.filter((g) => dentroDoCiclo(g.dataGasto, ciclo));
  const totalGasto = somar(gastosCiclo);
  const dinheiroDisponivel = Math.max(0, limiteMensal - totalGasto);

  // Quanto dá para gastar por dia até o fim do ciclo
  const diasRestantes = diasRestantesNoCiclo(ciclo);
  const valorDiarioDisponivel =
    limiteMensal > 0 ? Math.floor(dinheiroDisponivel / diasRestantes) : 0;

  const porcentagemDisponivel =
    limiteMensal > 0
      ? Math.max(0, Math.min(100, (dinheiroDisponivel / limiteMensal) * 100))
      : 0;

  const corBarra =
    limiteMensal === 0
      ? '#CED4DA'
      : porcentagemDisponivel > 40
      ? '#20C997'
      : porcentagemDisponivel > 15
      ? '#FFC107'
      : '#DC3545';

  const categoriasCalculadas = categoriasStore
    .obterCategorias()
    .filter((c) => c.tipo === 'base')
    .map((cat) => ({
      id: cat.id,
      nome: cat.nome,
      gastoTotal: somar(gastosCiclo.filter((g) => g.categoriaId === cat.id)),
    }));

  const gastosExibidos = (categoriaSelecionada
    ? gastosCiclo.filter((g) => g.categoriaId === categoriaSelecionada)
    : gastosCiclo
  )
    .slice()
    .sort(
      (a, b) =>
        String(b.dataGasto || '').localeCompare(String(a.dataGasto || '')) ||
        (b.criadoEm || 0) - (a.criadoEm || 0)
    );

  const nomeFiltro = categoriaSelecionada ? categoriasStore.nomeDe(categoriaSelecionada) : null;

  function abrirEdicaoGasto(item) {
    setGastoEditando(item);
    setEditTitulo(item.titulo);
    setEditValor(paraTexto(item.valorCentavos));
    setEditData(paraBR(item.dataGasto));
  }

  function salvarEdicaoGasto() {
    const valorCentavos = paraCentavos(editValor);
    if (valorCentavos <= 0) {
      Alert.alert('Aviso', 'Digite um valor maior que zero.');
      return;
    }
    const dataGasto = deBR(editData);
    if (!dataGasto) {
      Alert.alert('Aviso', 'Data inválida. Use o formato dd/mm/aaaa.');
      return;
    }
    if (dataGasto > hojeISO()) {
      Alert.alert('Aviso', 'A data do gasto não pode ser futura.');
      return;
    }
    gastosStore.atualizarGasto(gastoEditando.id, {
      titulo: editTitulo.trim() || gastoEditando.titulo,
      valorCentavos,
      dataGasto,
    });
    setGastoEditando(null);
  }

  function confirmarExclusao(item) {
    Alert.alert(
      'Excluir Registro',
      `Deseja remover "${item.titulo}" de ${formatar(item.valorCentavos)}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: () => gastosStore.removerGasto(item.id),
        },
      ]
    );
  }

  // Compara os 3 últimos ciclos (incluindo o atual) com o teto
  function abrirAnaliseMeses() {
    let c = ciclo;
    const linhas = [];
    for (let i = 0; i < 3; i += 1) {
      const total = somar(todosGastos.filter((g) => dentroDoCiclo(g.dataGasto, c)));
      const dif = limiteMensal - total;
      linhas.push(
        `${rotuloCiclo(c)}${i === 0 ? ' (atual)' : ''}\nGasto: ${formatar(total)} · ${
          dif >= 0 ? 'sobraram' : 'estourou'
        } ${formatar(Math.abs(dif))}`
      );
      c = cicloAnterior(c, diaCiclo);
    }
    Alert.alert('Análise dos Ciclos', `Teto: ${formatar(limiteMensal)}\n\n${linhas.join('\n\n')}`);
  }

  return (
    
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Card do Orçamento Livre + Valor Diário */}
         {/* Resumo do Ciclo */}
        <TouchableOpacity
          style={styles.cardParametros}
          onPress={() => router.push('/configurar')}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Editar configuração de renda, gastos fixos e dia de virada"
        >
          <View style={styles.cabecalhoParametros}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={styles.tituloParametros}>
                Ciclo atual: {rotuloCiclo(ciclo)}
              </Text>
              <Text style={styles.subtituloParametros}>
                Toque para editar
              </Text>
            </View>

            <View style={styles.badgeEditarCiclo}>
              <Ionicons name="create-outline" size={16} color="#E83E8C" />
            </View>
          </View>

          <View style={styles.gradeParametros}>
          
          </View>
        </TouchableOpacity>
        <View style={styles.cardUnificado}>
          <View style={styles.cabecalhoValores}>
            <View>
              <Text style={styles.labelSaldo}>Dinheiro Disponível</Text>
              <Text style={[styles.valorDisponivel, { color: corBarra }]}>
                {formatar(dinheiroDisponivel)}
              </Text>
            </View>

            <View style={styles.blocoLimite}>
              <View style={styles.linhaRotuloEditar}>
                <Text style={styles.labelLimite}>Teto Mensal</Text>
              </View>
              <Text style={styles.valorLimite}>{formatar(limiteMensal)}</Text>
            </View>
          </View>
          <View style={styles.trilhoBarra}>
            <View
              style={[
                styles.preenchimentoBarra,
                { width: `${porcentagemDisponivel}%`, backgroundColor: corBarra },
              ]}
            />
          </View>

          <View style={styles.infoBarra}>
            <Text style={styles.textoPorcentagem}>
              {limiteMensal > 0
                ? `${porcentagemDisponivel.toFixed(0)}% restante do orçamento`
                : 'Configure sua renda para calcular o teto'}
            </Text>
            <Text style={styles.textoGastoTotal}>Total Gasto: {formatar(totalGasto)}</Text>
          </View>

          {/* Faixa do Valor Diário */}
          <View style={styles.blocoDiarioPainel}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={styles.labelDiario}>Disponível por dia</Text>
              <Text style={styles.subDiario}>
                {limiteMensal === 0
                  ? 'Configure sua renda para calcular'
                  : `Restam ${diasRestantes} ${diasRestantes === 1 ? 'dia' : 'dias'} no ciclo`}
              </Text>
            </View>
            <Text
              style={[
                styles.valorDiario,
                {
                  color:
                    limiteMensal === 0
                      ? '#ADB5BD'
                      : dinheiroDisponivel === 0
                      ? '#DC3545'
                      : '#212529',
                },
              ]}
            >
              {formatar(valorDiarioDisponivel)}
              <Text style={styles.sufixoDiario}>/dia</Text>
            </Text>
          </View>

          {limiteMensal > 0 && (
           <TouchableOpacity
  style={styles.botaoAnalise}
  onPress={abrirAnaliseMeses}
  activeOpacity={0.75}
>
  <View style={styles.esquerdaBotaoAnalise}>
    <View style={styles.badgeIconeAnalise}>
      <Ionicons name="stats-chart" size={16} color="#E83E8C" />
    </View>
    <View>
      <Text style={styles.textoBotaoAnalise}>Análise Mensal</Text>
      <Text style={styles.subtextoBotaoAnalise}>Comparar histórico e evolução</Text>
    </View>
  </View>

  <Ionicons name="chevron-forward" size={18} color="#E83E8C" />
</TouchableOpacity>
          )}
        </View>

        {/* Categorias de Gastos */}
        <View style={styles.secaoTituloLinha}>
          <Text style={styles.tituloSecao}>Categorias de Gastos</Text>
          {categoriaSelecionada && (
            <TouchableOpacity onPress={() => setCategoriaSelecionada(null)}>
              <Text style={styles.btnLimparFiltro}>Ver Todos</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.gradeCategorias}>
          {categoriasCalculadas.map((cat) => {
            const estaAtiva = categoriaSelecionada === cat.id;
            return (
              <TouchableOpacity
                key={cat.id}
                style={[styles.cardCategoria, estaAtiva && styles.cardCategoriaAtivo]}
                onPress={() => setCategoriaSelecionada(estaAtiva ? null : cat.id)}
                activeOpacity={0.7}
              >
                <Text style={[styles.nomeCategoria, estaAtiva && styles.textoBranco]}>
                  {cat.nome}
                </Text>
                <Text style={[styles.valorCategoria, estaAtiva && styles.textoBranco]}>
                  {formatar(cat.gastoTotal)}
                </Text>
                <Text style={[styles.dicaCategoria, estaAtiva && styles.textoBrancoTransparente]}>
                  {estaAtiva ? 'Filtrado ✓' : 'Toque p/ ver'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Histórico do ciclo */}
        <View style={styles.secaoTituloLinha}>
          <Text style={styles.tituloSecao}>
            {nomeFiltro ? `Registros em "${nomeFiltro}"` : 'Registros do Ciclo'}
          </Text>
          {gastosExibidos.length > 0 && (
            <Text style={styles.dicaExcluir}>Toque para editar · Segure para excluir</Text>
          )}
        </View>

        {gastosExibidos.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.textoVazio}>Nenhum registro encontrado.</Text>
            <Text style={styles.subtextoVazio}>
              Use a aba "Registrar" para adicionar gastos reais.
            </Text>
          </View>
        ) : (
          gastosExibidos.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={styles.linhaGasto}
              activeOpacity={0.7}
              onPress={() => abrirEdicaoGasto(item)}
              onLongPress={() => confirmarExclusao(item)}
              delayLongPress={350}
            >
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={styles.tituloGasto} numberOfLines={1}>
                  {item.titulo}
                </Text>
                <View style={styles.badgeCategoria}>
                  <Text style={styles.textoBadge}>{categoriasStore.nomeDe(item.categoriaId)}</Text>
                </View>
              </View>
              <View style={styles.colunaPreco}>
                <Text style={styles.valorGasto}>- {formatar(item.valorCentavos)}</Text>
                <Text style={styles.dataGasto}>{rotuloData(item.dataGasto)}</Text>
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* Modal para Editar Registro */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={gastoEditando !== null}
        onRequestClose={() => setGastoEditando(null)}
      >
        <View style={styles.fundoModal}>
          <View style={styles.conteudoModal}>
            <Text style={styles.tituloModal}>Editar Registro</Text>
            <Text style={styles.subtituloModal}>Altere a descrição, o valor ou a data do gasto.</Text>
            <TextInput
              style={styles.inputModal}
              placeholder="Descrição"
              placeholderTextColor="#ADB5BD"
              value={editTitulo}
              onChangeText={setEditTitulo}
              maxLength={35}
            />
            <TextInput
              style={styles.inputModal}
              placeholder="R$ 0,00"
              placeholderTextColor="#ADB5BD"
              keyboardType="numeric"
              value={editValor}
              onChangeText={setEditValor}
            />
            <TextInput
              style={styles.inputModal}
              placeholder="dd/mm/aaaa"
              placeholderTextColor="#ADB5BD"
              value={editData}
              onChangeText={setEditData}
              maxLength={10}
            />
            <View style={styles.acoesModal}>
              <TouchableOpacity
                style={[styles.botaoModal, styles.botaoCancelarModal]}
                onPress={() => setGastoEditando(null)}
              >
                <Text style={styles.textoBotaoCancelarModal}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.botaoModal, styles.botaoSalvarModal]}
                onPress={salvarEdicaoGasto}
              >
                <Text style={styles.textoBotaoSalvarModal}>Salvar</Text>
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
    backgroundColor: '#FAFAFA',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  cardUnificado: {
    backgroundColor: '#FFFFFF',
    padding: 18,
    borderRadius: 14,
    marginTop: 8,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
  },
  cabecalhoValores: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  labelSaldo: {
    fontSize: 12,
    color: '#6C757D',
    fontWeight: '600',
  },
  valorDisponivel: {
    fontSize: 30,
    fontWeight: 'bold',
    marginTop: 2,
  },
  blocoLimite: {
    alignItems: 'flex-end',
    backgroundColor: '#F8F9FA',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E9ECEF',
  },
  linhaRotuloEditar: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  labelLimite: {
    fontSize: 11,
    color: '#ADB5BD',
  },
  valorLimite: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#495057',
    marginTop: 2,
  },
  trilhoBarra: {
    height: 12,
    backgroundColor: '#E9ECEF',
    borderRadius: 6,
    overflow: 'hidden',
    marginTop: 14,
  },
  preenchimentoBarra: {
    height: '100%',
    borderRadius: 6,
  },
  infoBarra: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
    marginBottom: 12,
  },
  textoPorcentagem: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#6C757D',
  },
  textoGastoTotal: {
    fontSize: 11,
    color: '#ADB5BD',
  },
  blocoDiarioPainel: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#E9ECEF',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  labelDiario: {
    fontSize: 12,
    fontWeight: '700',
    color: '#495057',
  },
  subDiario: {
    fontSize: 11,
    color: '#6C757D',
    marginTop: 2,
  },
  valorDiario: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  sufixoDiario: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6C757D',
  },
  botaoAnalise: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFF5F8',
    borderWidth: 1,
    borderColor: '#FFD6E5',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: 4,
  },
  esquerdaBotaoAnalise: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  badgeIconeAnalise: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#FFE3EC',
    justifyContent: 'center',
    alignItems: 'center',
  },
  textoBotaoAnalise: {
    fontSize: 13,
    fontWeight: '700',
    color: '#212529',
  },
  subtextoBotaoAnalise: {
    fontSize: 11,
    color: '#6C757D',
    marginTop: 1,
  },
  cardParametros: {
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 12,
    marginTop: 8,
    marginBottom: 12,
    elevation: 1,
  },
  cardUnificado: {
    backgroundColor: '#FFFFFF',
    padding: 18,
    borderRadius: 14,
    marginTop: 0,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
  },
 cabecalhoParametros: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  tituloParametros: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6C757D',
    textTransform: 'uppercase',
  },
  subtituloParametros: {
    fontSize: 11,
    color: '#6C757D',
    marginTop: 2,
  },
  badgeEditarCiclo: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: '#FFF0F5',
    borderWidth: 1,
    borderColor: '#FFD6E5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  secaoTituloLinha: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  tituloSecao: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#343A40',
  },
  dicaExcluir: {
    fontSize: 10,
    color: '#ADB5BD',
  },
  btnLimparFiltro: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#E83E8C',
  },
  gradeCategorias: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  cardCategoria: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 10,
    elevation: 1,
  },
  cardCategoriaAtivo: {
    backgroundColor: '#E83E8C',
  },
  nomeCategoria: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#495057',
  },
  valorCategoria: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#212529',
    marginVertical: 4,
  },
  dicaCategoria: {
    fontSize: 10,
    color: '#ADB5BD',
  },
  textoBranco: {
    color: '#FFFFFF',
  },
  textoBrancoTransparente: {
    color: 'rgba(255, 255, 255, 0.8)',
  },
  linhaGasto: {
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    elevation: 1,
  },
  tituloGasto: {
    fontSize: 14,
    fontWeight: '600',
    color: '#212529',
  },
  badgeCategoria: {
    backgroundColor: '#FFF0F5',
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 4,
  },
  textoBadge: {
    fontSize: 11,
    color: '#E83E8C',
    fontWeight: 'bold',
  },
  colunaPreco: {
    alignItems: 'flex-end',
  },
  valorGasto: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#DC3545',
  },
  dataGasto: {
    fontSize: 11,
    color: '#ADB5BD',
    marginTop: 2,
  },
  emptyContainer: {
    padding: 24,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    marginVertical: 6,
  },
  textoVazio: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6C757D',
  },
  subtextoVazio: {
    fontSize: 11,
    color: '#ADB5BD',
    marginTop: 4,
  },
  fundoModal: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  conteudoModal: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    elevation: 6,
  },
  tituloModal: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#212529',
  },
  subtituloModal: {
    fontSize: 12,
    color: '#6C757D',
    marginTop: 4,
    marginBottom: 16,
  },
  inputModal: {
    height: 48,
    backgroundColor: '#F8F9FA',
    borderWidth: 1.5,
    borderColor: '#E83E8C',
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 18,
    fontWeight: 'bold',
    color: '#212529',
    marginBottom: 16,
  },
  acoesModal: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  botaoModal: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  botaoCancelarModal: {
    backgroundColor: '#F1F3F5',
  },
  textoBotaoCancelarModal: {
    color: '#6C757D',
    fontWeight: '600',
  },
  botaoSalvarModal: {
    backgroundColor: '#E83E8C',
  },
  textoBotaoSalvarModal: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
});