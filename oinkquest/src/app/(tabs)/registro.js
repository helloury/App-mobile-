import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import LottieView from 'lottie-react-native';
import * as ImagePicker from 'expo-image-picker';

import { gastosStore } from '../../store/gastosStore';
import { categoriasStore } from '../../store/categoriasStore';
import { useStore } from '../../store/useStore';
import { paraCentavos } from '../../utils/dinheiro';
import { gerarId } from '../../utils/id';
import { hojeISO, ontemISO } from '../../utils/datas';
import { lerAnotacao, ErroLeitura } from '../../services/leituraAnotacao';
import RevisaoLeitura from '../../components/RevisaoLeitura';

const CHAVE_TUTORIAL_CAMERA = '@oinkquest:tutorial_camera_visto';

export default function Registro() {
  const insets = useSafeAreaInsets();
  useStore(categoriasStore);

  const [valor, setValor] = useState('0');
  const [categoriaId, setCategoriaId] = useState('cat-alimentacao');
  const [descricao, setDescricao] = useState('');
  const [quando, setQuando] = useState('hoje');
  const [animacaoVisivel, setAnimacaoVisivel] = useState(false);
  const finalizadoRef = useRef(false);
  const timerAnimacaoRef = useRef(null);
  const [lendo, setLendo] = useState(false);
  const [itensLidos, setItensLidos] = useState(null);

  // Estados das instruções da câmera
  const [jaUsouCamera, setJaUsouCamera] = useState(false);
  const [tutorialVisivel, setTutorialVisivel] = useState(false);
  const [abrirCameraAposTutorial, setAbrirCameraAposTutorial] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(CHAVE_TUTORIAL_CAMERA).then((visto) => {
      if (visto === '1') setJaUsouCamera(true);
    });

    return () => {
      if (timerAnimacaoRef.current) {
        clearTimeout(timerAnimacaoRef.current);
      }
    };
  }, []);

  const categorias = categoriasStore.obterCategorias();
  const categoriaAtiva = categorias.some((c) => c.id === categoriaId)
    ? categoriaId
    : categorias[0]?.id || 'cat-alimentacao';

  const categoriasGastos = categorias.filter((c) => c.tipo === 'base');
  const categoriasMetas = categorias.filter((c) => c.tipo === 'meta');
  const guardandoNaMeta = categoriasStore.ehMeta(categoriaAtiva);

  const corDestaque = guardandoNaMeta ? '#10B981' : '#E83E8C';
  const valorExibido = valor.replace('.', ',');

  function digitar(tecla) {
    setValor((prev) => {
      if (tecla === '.') {
        if (prev.includes('.')) return prev;
        return prev + '.';
      }

      if (prev.includes('.')) {
        const partes = prev.split('.');
        if (partes[1] && partes[1].length >= 2) return prev;
      } else if (prev.length >= 9) {
        return prev;
      }

      if (prev === '0') return String(tecla);
      return prev + tecla;
    });
  }

  function apagarUmCaractere() {
    setValor((prev) => (prev.length <= 1 ? '0' : prev.slice(0, -1)));
  }

  function limparTudo() {
    setValor('0');
    setDescricao('');
    setQuando('hoje');
  }

  function finalizar(irParaPainel = true) {
    if (finalizadoRef.current) return;
    finalizadoRef.current = true;
    if (timerAnimacaoRef.current) {
      clearTimeout(timerAnimacaoRef.current);
      timerAnimacaoRef.current = null;
    }
    setAnimacaoVisivel(false);
    limparTudo();
    if (irParaPainel) {
      router.replace('/');
    }
  }

  function salvar() {
    const valorCentavos = paraCentavos(valor);

    if (valorCentavos <= 0) {
      Alert.alert('Aviso', 'Digite um valor maior que zero.');
      return;
    }

    const prefixoPadrao = guardandoNaMeta ? 'Aporte em' : 'Gasto em';
    const tituloFinal =
      descricao.trim().length > 0
        ? descricao.trim()
        : `${prefixoPadrao} ${categoriasStore.nomeDe(categoriaAtiva)}`;

    gastosStore.adicionarGasto({
      id: gerarId(),
      titulo: tituloFinal,
      categoriaId: categoriaAtiva,
      valorCentavos,
      dataGasto: quando === 'ontem' ? ontemISO() : hojeISO(),
    });

    finalizadoRef.current = false;

    if (guardandoNaMeta) {
      setAnimacaoVisivel(true);
      timerAnimacaoRef.current = setTimeout(() => {
        finalizar(false);
      }, 2200);
    } else {
      finalizar(true);
    }
  }

  function mostrarOpcoesOrigemFoto() {
    Alert.alert('Ler anotação', 'De onde vem a foto?', [
      { text: 'Tirar foto', onPress: () => escolherFoto('camera') },
      { text: 'Galeria', onPress: () => escolherFoto('galeria') },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  }

  async function abrirCameraOCR() {
    if (!jaUsouCamera) {
      setAbrirCameraAposTutorial(true);
      setTutorialVisivel(true);
      return;
    }
    mostrarOpcoesOrigemFoto();
  }

  async function concluirTutorial() {
    setTutorialVisivel(false);
    if (!jaUsouCamera) {
      setJaUsouCamera(true);
      await AsyncStorage.setItem(CHAVE_TUTORIAL_CAMERA, '1');
    }
    if (abrirCameraAposTutorial) {
      setAbrirCameraAposTutorial(false);
      mostrarOpcoesOrigemFoto();
    }
  }

  async function escolherFoto(origem) {
    try {
      const opcoes = { mediaTypes: ['images'], quality: 0.5, base64: true };
      let resultado;
      if (origem === 'camera') {
        const permissao = await ImagePicker.requestCameraPermissionsAsync();
        if (!permissao.granted) {
          Alert.alert(
            'Permissão necessária',
            'Para fotografar a anotação, permita o uso da câmera nas configurações do celular. Você ainda pode escolher uma foto da galeria ou digitar o valor.'
          );
          return;
        }
        resultado = await ImagePicker.launchCameraAsync(opcoes);
      } else {
        resultado = await ImagePicker.launchImageLibraryAsync(opcoes);
      }
      if (resultado.canceled) return;

      const foto = resultado.assets?.[0];
      if (!foto?.base64) {
        Alert.alert('Foto inválida', 'Não foi possível ler essa imagem. Tente outra.');
        return;
      }

      setLendo(true);
      const itens = await lerAnotacao({
        base64: foto.base64,
        mimeType: foto.mimeType || 'image/jpeg',
      });
      setLendo(false);

      if (itens.length === 0) {
        Alert.alert(
          'Nada encontrado',
          'Não consegui achar gastos nessa foto. Tente uma foto mais nítida, com boa luz, ou digite o valor.'
        );
        return;
      }

      setItensLidos(itens);
    } catch (e) {
      setLendo(false);
      Alert.alert(
        'Não foi possível ler',
        e instanceof ErroLeitura ? e.message : 'Algo deu errado ao abrir a foto. Tente novamente.'
      );
    }
  }

  function salvarLidos(itens) {
    const hoje = hojeISO();
    const formatoISO = /^\d{4}-\d{2}-\d{2}$/;
    itens.forEach((it) =>
      gastosStore.adicionarGasto({
        id: gerarId(),
        titulo: it.descricao,
        categoriaId: it.categoriaId,
        valorCentavos: it.valorCentavos,
        dataGasto:
          it.dataGasto && formatoISO.test(it.dataGasto) && it.dataGasto <= hoje
            ? it.dataGasto
            : hoje,
      })
    );

    const algumEhMeta = itens.some((it) => categoriasStore.ehMeta(it.categoriaId));
    setItensLidos(null);

    if (algumEhMeta) {
      finalizadoRef.current = false;
      setAnimacaoVisivel(true);
      timerAnimacaoRef.current = setTimeout(() => {
        finalizar(false);
      }, 2200);
    } else {
      Alert.alert(
        'Gastos salvos! 🐷',
        `${itens.length} ${itens.length === 1 ? 'gasto foi registrado' : 'gastos foram registrados'}. Veja no Painel.`,
        [{ text: 'Ver no Painel', onPress: () => router.replace('/') }]
      );
    }
  }

  function renderChip(item) {
    const ativo = categoriaAtiva === item.id;
    const meta = item.tipo === 'meta';
    return (
      <TouchableOpacity
        key={item.id}
        activeOpacity={0.75}
        style={[
          styles.chipCategoria,
          meta && styles.chipMeta,
          ativo && (meta ? styles.chipMetaAtivo : styles.chipCategoriaAtivo),
        ]}
        onPress={() => setCategoriaId(item.id)}
      >
        {meta && (
          <Ionicons
            name="flag"
            size={12}
            color={ativo ? '#FFFFFF' : '#059669'}
            style={{ marginRight: 5 }}
          />
        )}
        <Text
          style={[
            styles.textoChip,
            meta && styles.textoChipMeta,
            ativo && styles.textoChipAtivo,
          ]}
        >
          {item.nome}
        </Text>
      </TouchableOpacity>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + 6 }]}>
      {/* Barra Superior: Seletor de Data + Atalho OCR */}
      <View style={styles.topoRow}>
        <View style={styles.segmentedData}>
          {[
            ['hoje', 'Hoje'],
            ['ontem', 'Ontem'],
          ].map(([chave, rotulo]) => {
            const ativo = quando === chave;
            return (
              <TouchableOpacity
                key={chave}
                activeOpacity={0.8}
                style={[styles.segmentoItem, ativo && styles.segmentoItemAtivo]}
                onPress={() => setQuando(chave)}
              >
                <Text style={[styles.textoSegmento, ativo && styles.textoSegmentoAtivo]}>
                  {rotulo}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.acoesCameraRow}>
          {jaUsouCamera && (
            <TouchableOpacity
              style={styles.cardzinhoDicaCamera}
              activeOpacity={0.75}
              onPress={() => {
                setAbrirCameraAposTutorial(false);
                setTutorialVisivel(true);
              }}
            >
              <Ionicons name="help-circle" size={15} color="#E83E8C" />
              <Text style={styles.textoCardzinhoDica}>Como anotar</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.botaoCameraPill}
            onPress={abrirCameraOCR}
            activeOpacity={0.75}
          >
            <View style={styles.iconeCameraCircle}>
              <Ionicons name="scan-outline" size={16} color="#E83E8C" />
            </View>
            <Text style={styles.textoBotaoCamera}>Ler nota</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Cartão Principal: Visor Numérico + Descrição Integrada */}
      <View style={styles.heroCard}>
        <View style={styles.badgeTipoRow}>
          <View style={[styles.indicadorPonto, { backgroundColor: corDestaque }]} />
          <Text style={[styles.labelTipo, { color: corDestaque }]}>
            {guardandoNaMeta ? 'GUARDAR NA META' : 'NOVO GASTO'}
          </Text>
        </View>

        <View style={styles.displayValorRow}>
          <Text style={[styles.moeda, { color: corDestaque }]}>R$</Text>
          <Text style={styles.valorDisplay} numberOfLines={1} adjustsFontSizeToFit>
            {valorExibido}
          </Text>
        </View>

        <View style={styles.divisorSutil} />

        <View style={styles.inputDescricaoRow}>
          <Ionicons name="create-outline" size={16} color="#94A3B8" />
          <TextInput
            style={styles.inputDescricao}
            placeholder="Adicionar descrição (opcional)"
            placeholderTextColor="#94A3B8"
            value={descricao}
            onChangeText={setDescricao}
            maxLength={35}
          />
          {descricao.length > 0 && (
            <TouchableOpacity onPress={() => setDescricao('')} hitSlop={8}>
              <Ionicons name="close-circle" size={16} color="#CBD5E1" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Seletor de Categorias (Gastos x Metas) */}
      <View style={styles.secaoCategorias}>
        <Text style={styles.rotuloGrupo}>GASTOS</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.listaChips}
        >
          {categoriasGastos.map(renderChip)}
        </ScrollView>

        <Text style={[styles.rotuloGrupo, styles.rotuloGrupoMeta]}>
          METAS · GUARDAR DINHEIRO
        </Text>
        {categoriasMetas.length === 0 ? (
          <Text style={styles.dicaSemMetas}>
            Nenhuma meta ainda. Crie uma na aba Metas.
          </Text>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.listaChips}
          >
            {categoriasMetas.map(renderChip)}
          </ScrollView>
        )}
      </View>

      {/* Teclado Numérico Estilo Fintech */}
      <View style={styles.tecladoContainer}>
        {[
          [1, 2, 3],
          [4, 5, 6],
          [7, 8, 9],
          ['.', 0, '⌫'],
        ].map((linha, indexLinha) => (
          <View key={indexLinha} style={styles.linhaTeclado}>
            {linha.map((tecla) => {
              const ehApagar = tecla === '⌫';
              const rotuloTecla = tecla === '.' ? ',' : tecla;
              return (
                <TouchableOpacity
                  key={tecla}
                  activeOpacity={0.65}
                  style={[styles.tecla, ehApagar && styles.teclaApagar]}
                  onPress={() => {
                    if (ehApagar) apagarUmCaractere();
                    else digitar(tecla);
                  }}
                >
                  {ehApagar ? (
                    <Ionicons name="backspace-outline" size={23} color="#E11D48" />
                  ) : (
                    <Text style={styles.textoTecla}>{rotuloTecla}</Text>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        ))}

        {/* Ações Inferiores */}
        <View style={styles.linhaAcoesInferiores}>
          <TouchableOpacity
            activeOpacity={0.75}
            style={styles.botaoLimparTudo}
            onPress={limparTudo}
          >
            <Text style={styles.textoBotaoLimparTudo}>Limpar</Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            style={[
              styles.botaoConfirmarRegistro,
              { backgroundColor: corDestaque, shadowColor: corDestaque },
            ]}
            onPress={salvar}
          >
            <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
            <Text style={styles.textoBotaoConfirmarRegistro}>
              {guardandoNaMeta ? 'Guardar na Meta' : 'Confirmar Registro'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Modal de Instruções da Câmera (1ª vez + cardzinho) */}
      <Modal
        visible={tutorialVisivel}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setTutorialVisivel(false);
          setAbrirCameraAposTutorial(false);
        }}
      >
        <View style={styles.overlayModal}>
          <View style={styles.cardTutorialModal}>
            <View style={styles.headerTutorialRow}>
              <View style={styles.iconeTutorialBadge}>
                <Ionicons name="scan" size={20} color="#E83E8C" />
              </View>
              <Text style={styles.tituloTutorial}>Como anotar para a câmera</Text>
            </View>

            <Text style={styles.descTutorial}>
              Escreva um item por linha com o nome e o valor. O Oinkquest identifica os gastos e separa as categorias sozinho:
            </Text>

            <View style={styles.boxExemploLista}>
              <Text style={styles.linhaExemplo}>• Almoço 28,50</Text>
              <Text style={styles.linhaExemplo}>• Uber 16,00</Text>
              <Text style={styles.linhaExemplo}>• Cinema 45,00</Text>
            </View>

            <View style={styles.dicaExtraRow}>
              <Ionicons name="sunny-outline" size={16} color="#E83E8C" />
              <Text style={styles.textoDicaExtra}>
                Prefira locais iluminados e evite sombras sobre o papel. Na revisão você pode editar qualquer item ou enviar para uma Meta.
              </Text>
            </View>

            <TouchableOpacity
              style={styles.botaoEntendiTutorial}
              activeOpacity={0.85}
              onPress={concluirTutorial}
            >
              <Text style={styles.textoBotaoEntendi}>
                {abrirCameraAposTutorial ? 'Entendi, abrir câmera' : 'Entendi'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal de Carregamento OCR */}
      <Modal visible={lendo} transparent animationType="fade">
        <View style={styles.overlayModal}>
          <View style={styles.cardLoadingModal}>
            <ActivityIndicator size="large" color="#E83E8C" />
            <Text style={styles.textoLendo}>Lendo a anotação...</Text>
            <Text style={styles.subtextoLendo}>Identificando valores e itens</Text>
          </View>
        </View>
      </Modal>

      {/* Revisão dos gastos lidos */}
      <RevisaoLeitura
        visivel={itensLidos !== null}
        itensIniciais={itensLidos}
        categorias={categorias}
        onConfirmar={salvarLidos}
        onCancelar={() => setItensLidos(null)}
      />

      {/* Modal da Animação Lottie */}
      <Modal visible={animacaoVisivel} transparent animationType="fade">
        <View style={styles.overlayModal}>
          <LottieView
            source={require('../../../assets/animacao-meta.json')}
            autoPlay
            loop={false}
            onAnimationFinish={() => finalizar(false)}
            style={styles.lottieAnimacao}
          />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 16,
    justifyContent: 'space-between',
    paddingBottom: 14,
  },
  topoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  segmentedData: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 999,
    padding: 3,
  },
  segmentoItem: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  segmentoItemAtivo: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  textoSegmento: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  textoSegmentoAtivo: {
    color: '#0F172A',
    fontWeight: '700',
  },
  acoesCameraRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardzinhoDicaCamera: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF0F5',
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#FBCFE8',
    gap: 4,
  },
  textoCardzinhoDica: {
    fontSize: 11,
    fontWeight: '700',
    color: '#E83E8C',
  },
  botaoCameraPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingVertical: 5,
    paddingLeft: 6,
    paddingRight: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#FCE7F3',
    shadowColor: '#E83E8C',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
    gap: 6,
  },
  iconeCameraCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFF0F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoBotaoCamera: {
    fontSize: 12,
    fontWeight: '700',
    color: '#E83E8C',
  },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  badgeTipoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 4,
  },
  indicadorPonto: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  labelTipo: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  displayValorRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    paddingVertical: 2,
    gap: 6,
  },
  moeda: {
    fontSize: 20,
    fontWeight: '700',
  },
  valorDisplay: {
    fontSize: 44,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  divisorSutil: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginTop: 8,
    marginBottom: 4,
  },
  inputDescricaoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 36,
  },
  inputDescricao: {
    flex: 1,
    fontSize: 13,
    color: '#1E293B',
    paddingVertical: 0,
  },
  secaoCategorias: {
    marginVertical: 4,
  },
  rotuloGrupo: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.8,
    marginLeft: 4,
    marginBottom: 6,
  },
  rotuloGrupoMeta: {
    color: '#059669',
    marginTop: 8,
  },
  listaChips: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 2,
    paddingVertical: 2,
  },
  chipCategoria: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  chipCategoriaAtivo: {
    backgroundColor: '#E83E8C',
    borderColor: '#E83E8C',
    shadowColor: '#E83E8C',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 2,
  },
  textoChip: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  textoChipAtivo: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  chipMeta: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  chipMetaAtivo: {
    backgroundColor: '#10B981',
    borderColor: '#10B981',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 2,
  },
  textoChipMeta: {
    color: '#059669',
  },
  dicaSemMetas: {
    fontSize: 12,
    color: '#94A3B8',
    marginLeft: 4,
    paddingVertical: 6,
  },
  tecladoContainer: {
    width: '100%',
  },
  linhaTeclado: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  tecla: {
    flex: 1,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  teclaApagar: {
    backgroundColor: '#FFF1F2',
  },
  textoTecla: {
    fontSize: 21,
    fontWeight: '600',
    color: '#0F172A',
    fontVariant: ['tabular-nums'],
  },
  linhaAcoesInferiores: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
  botaoLimparTudo: {
    width: '28%',
    height: 52,
    backgroundColor: '#E2E8F0',
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textoBotaoLimparTudo: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  botaoConfirmarRegistro: {
    flex: 1,
    height: 52,
    borderRadius: 16,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  textoBotaoConfirmarRegistro: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  overlayModal: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  cardTutorialModal: {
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
  headerTutorialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  iconeTutorialBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FFF0F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tituloTutorial: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
    flex: 1,
  },
  descTutorial: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 19,
    marginBottom: 14,
  },
  boxExemploLista: {
    backgroundColor: '#FFF0F5',
    borderWidth: 1,
    borderColor: '#FBCFE8',
    borderRadius: 16,
    padding: 14,
    gap: 6,
    marginBottom: 12,
  },
  linhaExemplo: {
    fontSize: 13,
    fontWeight: '700',
    color: '#BE185D',
    fontVariant: ['tabular-nums'],
  },
  dicaExtraRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 18,
    paddingHorizontal: 2,
  },
  textoDicaExtra: {
    flex: 1,
    fontSize: 12,
    color: '#64748B',
    lineHeight: 17,
  },
  botaoEntendiTutorial: {
    height: 48,
    backgroundColor: '#E83E8C',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoBotaoEntendi: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  cardLoadingModal: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingVertical: 28,
    paddingHorizontal: 32,
    alignItems: 'center',
  },
  textoLendo: {
    color: '#0F172A',
    marginTop: 14,
    fontSize: 16,
    fontWeight: '700',
  },
  subtextoLendo: {
    color: '#64748B',
    marginTop: 4,
    fontSize: 12,
  },
  lottieAnimacao: {
    width: 280,
    height: 280,
  },
});