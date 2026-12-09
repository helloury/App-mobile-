// src/components/IconeModerno.js
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { TEMA } from '../theme/tema';

const MAPA_ICONES = {
  // Missões e Conquistas (por ID ou emoji legado)
  auto_dentro_teto: 'shield-checkmark-outline',
  '🛡️': 'shield-checkmark-outline',
  auto_checkin: 'checkmark-done-circle-outline',
  '📝': 'checkmark-done-circle-outline',
  habito_sem_delivery: 'restaurant-outline',
  '🥗': 'restaurant-outline',
  auto_foco_meta: 'wallet-outline',
  '🐷': 'wallet-outline',
  habito_cafe_caseiro: 'cafe-outline',
  '☕': 'cafe-outline',
  semanal_assinaturas: 'card-outline',
  '🧹': 'card-outline',
  primeiro_passo: 'flag-outline',
  '🎯': 'flag-outline',
  primeiro_cofre: 'cash-outline',
  '💰': 'cash-outline',
  streak_7: 'flame-outline',
  '🔥': 'flame-outline',
  mes_verde: 'trophy-outline',
  '🏆': 'trophy-outline',

  // Categorias comuns
  alimentacao: 'restaurant-outline',
  transporte: 'car-outline',
  lazer: 'game-controller-outline',
  contas: 'receipt-outline',

  // Emojis extras para compatibilidade
  '🍔': 'fast-food-outline',
  '🚗': 'car-outline',
  '🛍️': 'bag-handle-outline',
  '🎮': 'game-controller-outline',
  '💊': 'medkit-outline',
  '💡': 'bulb-outline',
};

export function resolverNomeIcone(chave, fallback = 'sparkles-outline') {
  if (!chave) return fallback;
  const limpo = String(chave).trim();
  if (MAPA_ICONES[limpo]) return MAPA_ICONES[limpo];

  const semAcento = limpo
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (MAPA_ICONES[semAcento]) return MAPA_ICONES[semAcento];
  if (/^[a-z0-9-]+$/.test(limpo)) return limpo;
  return fallback;
}

export function IconeModerno({
  nome,
  cor = TEMA.cores.primaria,
  fundo = TEMA.cores.primariaSuave,
  tamanho = 20,
  caixa = 44,
  raio = 14,
}) {
  const iconeFinal = resolverNomeIcone(nome);

  return (
    <View
      style={[
        styles.container,
        {
          width: caixa,
          height: caixa,
          borderRadius: raio,
          backgroundColor: fundo,
        },
      ]}
    >
      <Ionicons name={iconeFinal} size={tamanho} color={cor} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
  },
});