import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

export async function initializeNativeRuntime(): Promise<() => void> {
  if (!Capacitor.isNativePlatform()) return () => undefined;

  try {
    await Promise.all([
      StatusBar.setStyle({ style: Style.Light }),
      StatusBar.setBackgroundColor({ color: '#ffffff' }),
    ]);
  } catch (error) {
    console.warn('Native status bar configuration unavailable:', error);
  }
  await SplashScreen.hide();

  try {
    const backListener = await App.addListener('backButton', ({ canGoBack }) => {
      if (canGoBack) window.history.back();
      else void App.minimizeApp();
    });
    return () => backListener.remove();
  } catch (error) {
    console.warn('Native back-button integration unavailable:', error);
    return () => undefined;
  }
}
