// Os stores gravam no AsyncStorage sem esperar (persistir é "fire and forget").
// Nos testes, esperamos um ciclo do event loop para a gravação terminar.
export const esperarGravacao = () => new Promise((resolve) => setTimeout(resolve, 0));
