import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'br.com.tripsol.sol',
  appName: 'Sol',
  webDir: 'dist',
  android: {
    // Android 15 em diante desenha o app por baixo da barra do relógio e dos botões:
    // com isto o conteúdo fica entre as barras (o alvo Android 16 não deixa mais desligar esse modo)
    adjustMarginsForEdgeToEdge: 'auto',
  },
  ios: {
    // Cor de areia do app por trás da página (aparece no "puxar" da rolagem e enquanto carrega)
    backgroundColor: '#FFFFFF',
  },
  plugins: {
    // Tela de abertura com a marca da Sol (imagens geradas em assets/ pelo @capacitor/assets)
    SplashScreen: {
      launchShowDuration: 1200,
      launchAutoHide: true,
      backgroundColor: '#FFFFFF',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
    },
    // Lembretes da viagem (notificações agendadas no próprio celular): ícone e cor da Sol no Android
    LocalNotifications: {
      smallIcon: 'ic_stat_sol',
      iconColor: '#0B5F8A',
    },
  },
};

export default config;
