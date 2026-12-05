import { useEffect, useState } from 'react';
import { Image, Platform, StyleSheet, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';

export function LaunchSplash({ ready, onFinish }: { ready: boolean; onFinish: () => void }) {
  const [imageReady, setImageReady] = useState(false);
  const [minimumElapsed, setMinimumElapsed] = useState(false);

  useEffect(() => {
    if (!imageReady) return;
    // Android's native splash supports a centered logo, not full-screen art.
    // Reveal the supplied full-screen design only after the image is loaded.
    if (Platform.OS !== 'web') SplashScreen.hide();
    const timer = setTimeout(() => setMinimumElapsed(true), 700);
    return () => clearTimeout(timer);
  }, [imageReady]);

  useEffect(() => {
    if (ready && minimumElapsed) onFinish();
  }, [ready, minimumElapsed, onFinish]);

  return <View style={s.container} accessibilityLabel="Iniciando Laixia" accessibilityRole="image">
    <Image source={require('../../assets/splash.png')} style={s.image} resizeMode="cover" onLoadEnd={() => setImageReady(true)} accessible={false} />
  </View>;
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#03051E' },
  image: { width: '100%', height: '100%' },
});
