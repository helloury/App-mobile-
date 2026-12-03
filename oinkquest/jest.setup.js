// AsyncStorage em memória para os testes (nenhum dado real é tocado)
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// Lottie não renderiza no Jest: troca por um componente vazio
jest.mock('lottie-react-native', () => 'LottieView');
