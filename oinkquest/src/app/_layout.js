import React, { useEffect, useRef, useState } from 'react';
import { Stack, router, useSegments } from 'expo-router';
import { View, Text, Image, Animated, Easing, StyleSheet } from 'react-native';

import { prepararStorage } from '../store/storage';
import { gastosStore } from '../store/gastosStore';
import { categoriasStore } from '../store/categoriasStore';
import { configStore } from '../store/configStore';
import { missoesStore } from '../store/missoesStore';

function TelaLoadingOinkquest() {
  const pulsoAnim = useRef(new Animated.Value(1)).current;
  const entradaAnim = useRef(new Animated.Value(0)).current;
  const barraAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(entradaAnim, {
      toValue: 1,
      duration: 450,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(pulsoAnim, {
          toValue: 1.07,
          duration: 650,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulsoAnim, {
          toValue: 1,
          duration: 650,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(barraAnim, {
          toValue: 1,
          duration: 1100,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(barraAnim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  const translateY = entradaAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [14, 0],
  });

  const barraTranslateX = barraAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-130, 130],
  });

  return (
    <View style={styles.loadingContainer}>
      <Animated.View
        style={[
          styles.conteudoCentral,
          {
            opacity: entradaAnim,
            transform: [{ translateY }],
          },
        ]}
      >
        {/* Ícone do Porquinho Pulsando */}
        <Animated.View style={[styles.logoCirculo, { transform: [{ scale: pulsoAnim }] }]}>
          <Image
            source={require('../../assets/icon.png')}
            style={styles.logoImagem}
            resizeMode="contain"
          />
        </Animated.View>

        {/* Imagem Personalizada com o Nome do App */}
        <Image
          source={require('../../assets/logo-nome.png')}
          style={styles.imagemNomeApp}
          resizeMode="contain"
        />

        {/* Barra de Carregamento Animada */}
        <View style={styles.trilhoBarra}>
          <Animated.View
            style={[
              styles.preenchimentoBarra,
              { transform: [{ translateX: barraTranslateX }] },
            ]}
          />
        </View>

        <Text style={styles.subtituloLoading}>Preparando seu cofre...</Text>
      </Animated.View>
    </View>
  );
}

export default function RootLayout() {
  const [pronto, setPronto] = useState(false);
  const segmentos = useSegments();
  const redirecionouRef = useRef(false);

  useEffect(() => {
    const tempoMinimo = new Promise((resolve) => setTimeout(resolve, 1100));

    const carregarDados = prepararStorage()
      .then(() =>
        Promise.all([
          configStore.carregar(),
          gastosStore.carregar(),
          categoriasStore.carregar(),
          missoesStore.inicializar(),
        ])
      )
      .catch((e) => console.warn('Erro ao inicializar dados:', e));

    Promise.all([carregarDados, tempoMinimo]).finally(() => setPronto(true));
  }, []);

  useEffect(() => {
    if (!pronto || redirecionouRef.current) return;
    if (!configStore.obter().onboardingConcluido && segmentos[0] !== 'onboarding') {
      redirecionouRef.current = true;
      router.replace('/onboarding');
    }
  }, [pronto, segmentos]);

  if (!pronto) {
    return <TelaLoadingOinkquest />;
  }

  return (
    <View style={styles.root}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="configurar" options={{ presentation: 'modal' }} />
      </Stack>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FAFAFA',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#FAFAFA',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  conteudoCentral: {
    alignItems: 'center',
  },
  logoCirculo: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: '#FFF0F5',
    borderWidth: 2,
    borderColor: '#FCE7F3',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
    elevation: 4,
    shadowColor: '#E83E8C',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
  },
  logoImagem: {
    width: 78,
    height: 78,
    borderRadius: 39,
  },
  imagemNomeApp: {
    width: 230,
    height: 64,
    marginBottom: 18,
  },
  trilhoBarra: {
    width: 140,
    height: 5,
    backgroundColor: '#FCE7F3',
    borderRadius: 999,
    overflow: 'hidden',
    marginBottom: 12,
  },
  preenchimentoBarra: {
    width: 75,
    height: '100%',
    backgroundColor: '#E83E8C',
    borderRadius: 999,
  },
  subtituloLoading: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
});