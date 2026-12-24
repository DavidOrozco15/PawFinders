import { Fredoka_600SemiBold } from '@expo-google-fonts/fredoka/600SemiBold';
import { Nunito_500Medium } from '@expo-google-fonts/nunito/500Medium';
import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { colors, fonts } from '@/constants/theme';
import { ActivePostsProvider } from '@/lib/active-posts';
import { AnnouncementsProvider } from '@/lib/announcement-list';
import { BlocksProvider } from '@/lib/blocks';
import { ClaimsProvider } from '@/lib/claim-list';
import { MatchesProvider } from '@/lib/match-list';
import { NoticesProvider } from '@/lib/notice-list';
import { NearAlertsProvider } from '@/lib/near-alert-list';
import { useOutbox } from '@/lib/outbox';
import { SessionProvider, useSession, type SessionStatus } from '@/lib/session';
import { SightingsProvider } from '@/lib/sighting-list';
import { usePush, useZoneSync } from '@/lib/use-push';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Fredoka_600SemiBold,
    Nunito_500Medium,
    Nunito_600SemiBold,
    Nunito_800ExtraBold,
  });
  return (
    <SessionProvider>
      <StatusBar style="dark" />
      {/* Si las fuentes fallan, la app abre igual con la letra del sistema. */}
      <RootNavigator fontsReady={loaded || error !== null} />
    </SessionProvider>
  );
}

/** Pantalla que abre cada estado de la sesión cuando la ruta pedida no está disponible. */
const entries = {
  'sin-sesion': 'bienvenida',
  'sin-confirmar': 'confirma-correo',
  suspendida: 'suspendida',
  'sin-permisos': 'normas',
  'sin-datos': 'completar-datos',
  'sin-conexion': 'sin-conexion',
  lista: '(tabs)',
} as const satisfies Record<Exclude<SessionStatus, 'cargando'>, string>;

/** Cada estado de la sesión abre solo sus pantallas. */
function RootNavigator({ fontsReady }: { fontsReady: boolean }) {
  const { status, user } = useSession();
  const uid = status === 'lista' ? (user?.uid ?? null) : null;
  useOutbox(uid);
  usePush(uid);
  useZoneSync(uid);
  const ready = fontsReady && status !== 'cargando';
  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  if (!ready) return null;

  const entry = entries[status];
  return (
    <BlocksProvider uid={uid}>
      <ActivePostsProvider uid={uid}>
        <NoticesProvider uid={uid}>
          <SightingsProvider uid={uid}>
            <ClaimsProvider uid={uid}>
              <NearAlertsProvider uid={uid}>
                <MatchesProvider uid={uid}>
                  <AnnouncementsProvider uid={uid}>
                    <Stack
                      screenOptions={{
                        contentStyle: { backgroundColor: colors.hueso },
                        headerStyle: { backgroundColor: colors.hueso },
                        headerShadowVisible: false,
                        headerTintColor: colors.tinta,
                        headerTitleStyle: { fontFamily: fonts.titulo },
                        headerBackButtonDisplayMode: 'minimal',
                      }}>
                      <Stack.Protected guard={status === 'lista'} redirectTo={entry}>
                        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                        <Stack.Screen name="buscar" options={{ headerShown: false }} />
                        <Stack.Screen name="publicar/index" options={{ headerShown: false }} />
                        <Stack.Screen name="publicar/mascota" options={{ headerShown: false }} />
                        <Stack.Screen name="publicar/datos" options={{ headerShown: false }} />
                        <Stack.Screen name="publicar/lugar" options={{ headerShown: false }} />
                        <Stack.Screen name="publicar/detalles" options={{ headerShown: false }} />
                        <Stack.Screen name="publicar/encontrada" options={{ headerShown: false }} />
                        <Stack.Screen name="publicar/parecidas" options={{ headerShown: false }} />
                        <Stack.Screen name="publicar/listo" options={{ headerShown: false }} />
                        <Stack.Screen name="publicar/limite" options={{ headerShown: false }} />
                        <Stack.Screen name="publicar/pendiente" options={{ headerShown: false }} />
                        <Stack.Screen
                          name="publicacion/[id]/index"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="publicacion/[id]/editar"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="publicacion/[id]/cerrar"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="publicacion/[id]/reencuentro"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="publicacion/[id]/encontre"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="publicacion/[id]/avisos"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="publicacion/[id]/reclamar"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="publicacion/[id]/reclamos"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen name="publicacion/[id]/vi" options={{ headerShown: false }} />
                        <Stack.Screen
                          name="publicacion/[id]/busqueda"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="publicacion/[id]/recorrido"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="publicacion/[id]/coincidencias"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="publicacion/[id]/cartel"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="publicacion/[id]/pasos"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="publicacion/[id]/radio"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen name="activar-avisos" options={{ headerShown: false }} />
                        <Stack.Screen name="ajustar-avisos" options={{ headerShown: false }} />
                        <Stack.Screen name="zona-avisos" options={{ headerShown: false }} />
                        <Stack.Screen name="aviso/[id]" options={{ headerShown: false }} />
                        <Stack.Screen name="pista/[id]" options={{ headerShown: false }} />
                        <Stack.Screen name="reclamo/[id]" options={{ headerShown: false }} />
                        <Stack.Screen name="editar-perfil" options={{ headerShown: false }} />
                        <Stack.Screen name="mis-mascotas" options={{ headerShown: false }} />
                        <Stack.Screen name="mascota/nueva" options={{ headerShown: false }} />
                        <Stack.Screen name="mascota/[id]/index" options={{ headerShown: false }} />
                        <Stack.Screen name="mascota/[id]/editar" options={{ headerShown: false }} />
                        <Stack.Screen name="mis-publicaciones" options={{ headerShown: false }} />
                        <Stack.Screen name="mis-datos" options={{ headerShown: false }} />
                        <Stack.Screen name="ajustes" options={{ headerShown: false }} />
                        <Stack.Screen name="bloqueadas" options={{ headerShown: false }} />
                        <Stack.Screen name="reportar" options={{ headerShown: false }} />
                        <Stack.Screen name="me-pidio-dinero" options={{ headerShown: false }} />
                        <Stack.Screen name="reporte-enviado" options={{ headerShown: false }} />
                        <Stack.Screen name="anuncios" options={{ headerShown: false }} />
                        <Stack.Screen name="anuncio/[id]" options={{ headerShown: false }} />
                        <Stack.Screen name="ayuda" options={{ headerShown: false }} />
                        <Stack.Screen name="conoce" options={{ headerShown: false }} />
                      </Stack.Protected>
                      {/* Una cuenta suspendida (SEG-09) o sin sus datos todavía puede escribir y borrarse. */}
                      <Stack.Protected
                        guard={
                          status === 'lista' || status === 'suspendida' || status === 'sin-datos'
                        }
                        redirectTo={entry}>
                        <Stack.Screen name="escribenos" options={{ headerShown: false }} />
                        <Stack.Screen name="borrar-cuenta" options={{ headerShown: false }} />
                      </Stack.Protected>
                      <Stack.Protected guard={status === 'suspendida'} redirectTo={entry}>
                        <Stack.Screen name="suspendida" options={{ headerShown: false }} />
                      </Stack.Protected>
                      <Stack.Protected guard={status === 'sin-sesion'} redirectTo={entry}>
                        <Stack.Screen name="bienvenida" options={{ headerShown: false }} />
                        <Stack.Screen name="registro" options={{ headerShown: false }} />
                        <Stack.Screen name="iniciar-sesion" options={{ headerShown: false }} />
                        <Stack.Screen name="olvide-clave" options={{ headerShown: false }} />
                        <Stack.Screen name="clave-enviada" options={{ headerShown: false }} />
                      </Stack.Protected>
                      <Stack.Protected guard={status === 'sin-confirmar'} redirectTo={entry}>
                        <Stack.Screen name="confirma-correo" options={{ headerShown: false }} />
                      </Stack.Protected>
                      <Stack.Protected guard={status === 'sin-permisos'} redirectTo={entry}>
                        <Stack.Screen name="normas" options={{ headerShown: false }} />
                      </Stack.Protected>
                      <Stack.Protected guard={status === 'sin-datos'} redirectTo={entry}>
                        <Stack.Screen name="completar-datos" options={{ headerShown: false }} />
                      </Stack.Protected>
                      <Stack.Protected guard={status === 'sin-conexion'} redirectTo={entry}>
                        <Stack.Screen name="sin-conexion" options={{ headerShown: false }} />
                      </Stack.Protected>
                      {/* Se leen antes y después de crear la cuenta. */}
                      <Stack.Screen name="politica" options={{ title: 'Política de datos' }} />
                      <Stack.Screen name="terminos" options={{ title: 'Términos de uso' }} />
                    </Stack>
                  </AnnouncementsProvider>
                </MatchesProvider>
              </NearAlertsProvider>
            </ClaimsProvider>
          </SightingsProvider>
        </NoticesProvider>
      </ActivePostsProvider>
    </BlocksProvider>
  );
}
