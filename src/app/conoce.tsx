import { useRouter } from 'expo-router';

import { IntroSlides } from '@/components/intro-slides';

/** Las diapositivas de bienvenida, para verlas otra vez desde Ayuda. */
export default function ConoceScreen() {
  const router = useRouter();
  return (
    <IntroSlides
      lastLabel="Listo"
      onDone={() => (router.canGoBack() ? router.back() : router.replace('/'))}
    />
  );
}
