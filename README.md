# PawFinders

App para reportar y encontrar mascotas perdidas en Bucaramanga y su área metropolitana. Está hecha con React Native, Expo y Firebase, primero para Android.

Ya funcionan las cuentas (registro, inicio de sesión, contraseña y permisos de datos), el perfil, las fichas de las mascotas con hasta 4 fotos, el reporte de una mascota perdida, “Mis publicaciones”, el panel de inicio, el mapa en vivo con filtros y su lista, los avisos de quien encuentra una mascota, las pistas de quien la vio, el panel de búsqueda, las mascotas encontradas sin reporte, los reclamos de su familia, las coincidencias entre perdidas y encontradas, la pregunta semanal para mantener los reportes al día, compartir una publicación con su página web y su cartel, las notificaciones por zona, los eventos, noticias y consejos que publica el dueño de la app, reportar y bloquear, “Mis datos”, borrar la cuenta, la ayuda y los ajustes.

## Qué necesitas

- [Node.js 24](https://nodejs.org/) (24.12 o más nuevo)
- [Java 25](https://adoptium.net/) para los emuladores de Firebase
- La app de prueba instalada en tu teléfono Android (ver [Notificaciones](#notificaciones-y-app-instalada)) o [Expo Go](https://expo.dev/go), compatible con el SDK 58, que sirve para todo menos las notificaciones

Con Expo Go no necesitas ninguna cuenta. Las notificaciones piden una de Expo y un proyecto gratis de Firebase, los dos sin tarjeta.

## Abrir la app

Necesitas dos terminales abiertas en la carpeta del proyecto. En PowerShell escribe `npm.cmd` en lugar de `npm`.

En la primera, prende los emuladores de Firebase y espera a que diga `All emulators ready!`:

```bash
npm install
npm run emulators
```

En la segunda, abre la app:

```bash
npm start
```

Escanea el código QR con la cámara para abrirla en la app instalada. Para usar Expo Go, corre `npm run start:go`. El teléfono y el computador deben estar en la misma red wifi. Si Windows pregunta si Node.js o Java pueden usar la red, permite las redes privadas.

Los emuladores aceptan conexiones de tu red para que el teléfono pueda usarlos. Préndelos solo en redes de confianza.

## Probar las cuentas

Los emuladores no envían correos: cada enlace aparece en la terminal donde corren.

- **Confirmar el correo:** corre `npm run confirmar` en otra terminal y toca "Ya lo confirmé" en la app. También puedes copiar el enlace que sigue a `To verify the email address` y abrirlo en el navegador del computador.
- **Cambiar la contraseña:** copia el enlace que sigue a `To reset the password`, pégalo en el navegador y, antes de abrirlo, cambia `NEW_PASSWORD_HERE` del final por la contraseña nueva.
- **Entrar con Google:** "Continuar con Google" abre una lista de cuentas inventadas, y "Usar otro correo" deja escribir cualquiera. No se conecta con Google. El Google real no funciona en Expo Go: falta conectarlo en la app instalada, y hasta entonces una versión publicada no muestra el botón (`src/lib/google.ts`).

Usa un correo y una contraseña inventados: los emuladores guardan la contraseña sin cifrar. Las cuentas, publicaciones y fotos se guardan solas unos segundos después de cada cambio en la carpeta `.emuladores`, que no se sube a GitHub, y vuelven al prender los emuladores otra vez. Para empezar de cero, apágalos y borra esa carpeta. También puedes verlas en http://localhost:4000.

## Datos del registro

Al crear la cuenta se piden el nombre, la fecha de nacimiento, el teléfono, el correo y la contraseña. La edad mínima es 18 años: la revisan la app (`MIN_AGE` en `src/lib/validation.ts`) y las reglas de Firestore. La fecha va en `users/{uid}/private/birth`, que solo lee su dueño, y las reglas la aceptan únicamente si ya están el nombre y el teléfono.

Una cuenta con el correo confirmado y sin esa fecha pasa por la pantalla "Completa tus datos" antes de Inicio, sin importar cuándo ni cómo se creó.

## Fotos

Cada ficha y cada publicación tiene hasta 4 fotos (`MAX_PHOTOS` en `src/lib/photo-list.ts`, y el mismo límite en las reglas de Firestore). La primera es la principal: sale en el mapa, las listas, las notificaciones, el cartel y la página web. Las demás se ven al abrir la publicación, y se borran al cerrar el caso.

La app convierte cada foto en un JPG de 1600 px como máximo, sin el lugar donde se tomó, y la guarda en Storage: las de las fichas en `users/{uid}`, las de las publicaciones en `posts/{uid}` y las de las pistas en `sightings`. Las reglas solo aceptan JPG o PNG de menos de 5 MB. Con los emuladores prendidos puedes verlas en http://localhost:4000/storage.

En Expo Go, el permiso de la cámara es de Expo Go: para volver a activarlo, abre los ajustes de esa app en el teléfono.

## Publicaciones

El mapa usa Google Maps. Expo Go ya trae la clave; la app instalada usa la de `claves/google-maps.txt`. La clave de prueba gratuita de Google no sirve en apps Android: con ella el mapa sale en negro. Mientras se cambia por uno de OpenStreetMap, míralo con `npm run start:go`. En el navegador solo se ve una cuadrícula que se arrastra, porque ese mapa no existe para la web.

Cada persona puede publicar 2 reportes al día, y el día cambia a la medianoche de Colombia. El límite lo aplican las reglas de Firestore con `users/{uid}/limits/posts`, que guarda la hora de las dos últimas publicaciones. Para probarlo otra vez el mismo día, corre `npm run demo:cupo`.

Un reporte propio se edita, se elimina o se cierra desde "Mis publicaciones". Al cerrarlo pasa de `perdida` a `en-casa`, y ya no se edita ni se reabre. El servidor borra enseguida su lugar y sus detalles. Eliminarlo no devuelve el cupo del día.

Sin internet, el reporte queda guardado en el teléfono y se envía solo cuando vuelve la red, con la app abierta. Para probarlo, activa el modo avión justo antes de tocar "Publicar ahora". No recargues la app mientras tanto: Expo Go la trae del computador por wifi.

## Mapa y reportes de prueba

El mapa muestra en vivo los reportes activos de todas las cuentas. Con una sola cuenta casi no hay nada que ver, así que estos comandos ponen reportes de mascotas inventadas en los emuladores. Córrelos en otra terminal, con los emuladores prendidos:

| Comando                | Qué hace                                                                                              |
| ---------------------- | ----------------------------------------------------------------------------------------------------- |
| `npm run demo`         | Pone 14 reportes, 8 de ellos cerca del centro y el resto en el área metropolitana. Toby tiene 3 fotos |
| `npm run demo:nuevo`   | Agrega uno más, como si otra persona acabara de publicarlo                                            |
| `npm run demo:en-casa` | Cierra el más reciente                                                                                |
| `npm run demo:borrar`  | Borra los de prueba y deja los tuyos                                                                  |

El centro es donde está tu teléfono, si abriste la app en Inicio o Mapa con la ubicación encendida. Si no, es tu último reporte o el centro de Bucaramanga. `npm run demo` también desbloquea a las personas de prueba. Para usar otro punto, escríbelo: `npm run demo "7.0622, -73.0864"`.

La ubicación se lee solo con la app abierta en Inicio, Mapa o la lista, y no se guarda en Firebase, salvo que la persona la elija como zona de sus avisos. Al programar, la app también la anota en los emuladores del computador, para poner cerca las mascotas de prueba.

## Buscar un lugar

Al marcar un lugar se puede escribir y elegir de una lista, usar la ubicación del teléfono o mover el mapa. Las sugerencias vienen de [Photon](https://photon.komoot.io), que usa datos de OpenStreetMap y no pide clave ni tarjeta. Las direcciones con número también se buscan con el buscador del teléfono.

El servidor público de Photon es solo para pruebas y poco uso. Antes del lanzamiento hay que instalar uno propio o cambiar de proveedor en `src/lib/place-search.ts`.

## Avisos de quien encuentra una mascota

"Está conmigo", en el detalle de un reporte ajeno, le envía al dueño una foto, el lugar, una nota y, si la persona lo autoriza, su teléfono. El dueño llama o comparte su número solo con esa persona, y cualquiera de los dos puede dejar de compartirlo.

Estos comandos hacen de la otra persona, para probar con una sola cuenta:

| Comando                 | Qué hace                                                                                     |
| ----------------------- | -------------------------------------------------------------------------------------------- |
| `npm run demo:aviso`    | Laura avisa que tiene a tu mascota y deja su teléfono. La segunda vez avisa Andrés, sin él   |
| `npm run demo:mira`     | Dice si Laura, Andrés y una persona ajena ven tu número, con las reglas de seguridad puestas |
| `npm run demo:responde` | El dueño inventado abre tu último aviso sobre una mascota de prueba y comparte su número     |

**Escudo contra estafas.** En cada aviso, el dueño puede hacer una pregunta que solo sepa quien tiene a la mascota, o pedir una foto de ese momento. La foto debe mostrar a la mascota junto a un número de tres cifras escrito en un papel, y la app solo abre la cámara. Baja el riesgo, pero no lo elimina: una app modificada o una imagen muy bien hecha pueden engañar. Son 3 preguntas y 3 fotos como máximo por aviso. Quien avisó responde cada una una sola vez, y ningún texto acepta teléfonos.

"Me pidió dinero", en los avisos y en los reclamos, dice qué hacer, permite llamar al 165 (la [línea de la Policía contra la extorsión](https://www.policia.gov.co/denunciar-extorsion)) y envía el caso al panel, en "Quejas y reportes", filtro "Pidieron dinero".

| Comando                 | Qué hace                                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------------------------- |
| `npm run demo:contesta` | Laura o Andrés responde tu pregunta y envía la foto que pediste, sin el número, como haría un estafador |
| `npm run demo:prueba`   | El dueño inventado de tu último aviso te hace una pregunta. La segunda vez te pide una foto             |

Cada persona puede enviar 5 avisos al día. El límite lo aplican las reglas con `users/{uid}/limits/notices`. `npm run demo` y `npm run demo:borrar` lo reinician y borran los avisos con personas inventadas. Con las pistas y los reclamos hacen lo mismo.

Cada autorización para compartir un teléfono queda en `users/{uid}/phoneShares`, con el texto aceptado, la fecha y la hora en que se retiró. Nadie puede borrarla.

## Pistas y panel de búsqueda

"La vi", en el detalle y en el mapa, le envía al dueño un lugar, una hora, hacia dónde iba la mascota y, si la persona quiere, una foto. La pista no muestra quién la envió y solo la ven esa persona y el dueño. El panel de búsqueda junta los avisos, el recorrido de pistas y los primeros pasos.

| Comando                 | Qué hace                                                                                      |
| ----------------------- | --------------------------------------------------------------------------------------------- |
| `npm run demo:pista`    | Alguien vio a tu mascota. Cada vez agrega una pista más nueva, hasta 4. La primera lleva foto |
| `npm run demo:ve-pista` | Muestra tu última pista como la ve el dueño inventado, y si una persona ajena la puede abrir  |

Cada persona puede enviar 10 pistas al día. El límite lo aplican las reglas con `users/{uid}/limits/sightings`.

**Primeros pasos.** La guía cambia con la especie y con "Si alguien la ve": hay una para perros, otra para gatos y otra para las demás mascotas, y cada una tiene su versión para las asustadizas o que no se deben perseguir. Al dueño de un gato le pregunta además si vive adentro o sale, porque de eso depende hasta dónde buscar. Esa respuesta y los pasos marcados se guardan solo en el teléfono. Los textos y sus fuentes están en `src/lib/guide.ts` y necesitan la revisión de un veterinario antes del lanzamiento.

## Mascotas encontradas y reclamos

"Está conmigo", en el botón de publicar, sirve para una mascota que no tiene reporte. Antes de publicarla, la app muestra las perdidas de la misma especie a menos de 5 km y de los últimos 30 días. El color solo cambia el orden, porque es un texto libre. La publicación sale en verde en el mapa y cuenta para las 2 del día.

Quien la publica guarda una seña secreta en `users/{uid}/secretSigns`, que nadie más puede leer. Otra persona la reclama con "Es mi mascota" y cuenta su seña. Quien la cuida ve las dos juntas y responde. El teléfono de quien reclama va en `claims/{id}/private/contact` y solo se puede leer si se acepta el reclamo.

| Comando                | Qué hace                                                                                                         |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `npm run demo:reclamo` | Andrés reclama la mascota que encontraste con una seña equivocada. La segunda vez reclama Laura, con la correcta |
| `npm run demo:secreto` | Dice quién puede leer tu seña secreta y el teléfono de Laura, con las reglas de seguridad puestas                |
| `npm run demo:acepta`  | La persona inventada acepta tu último reclamo de una mascota de prueba y comparte su número                      |
| `npm run demo:rechaza` | Responde que tu seña no coincide                                                                                 |
| `npm run demo:cupo`    | Reinicia el límite de publicaciones y reclamos del día                                                           |

Cada persona puede enviar 5 reclamos al día y uno por publicación. Uno rechazado no se puede retirar, para que nadie pruebe una seña tras otra. El límite lo aplican las reglas con `users/{uid}/limits/claims`.

## Coincidencias automáticas

Cada publicación nueva se compara con las contrarias, en los dos sentidos: una encontrada con las perdidas y una perdida con las encontradas. El dueño de la perdida recibe "¿Será Luna?" y mira la foto. Es una sugerencia con reglas simples, sin inteligencia artificial, y quien encontró a la mascota no se entera.

Se avisa si son de la misma especie, están a menos de 5 km, apareció entre un día antes y 30 días después de perderse y el color se parece. Los colores se agrupan ("café" y "marrón" son el mismo) en `functions/match.js`. Con el mismo color se perdona que el sexo sea distinto. Si a alguna le falta el color, basta con que el sexo no sea contrario.

Las coincidencias están en `users/{uid}/matches`, que escribe la función `cruzarPublicacion`. Se corrigen solas al editar y desaparecen al cerrar, retirar o borrar cualquiera de las dos publicaciones. "No es ella" se puede deshacer. Las publicaciones anteriores a esta función solo se cruzan cuando se publica o edita otra.

| Comando                 | Qué hace                                                                                       |
| ----------------------- | ---------------------------------------------------------------------------------------------- |
| `npm run demo:parecida` | Alguien publica una encontrada como tu mascota perdida, a unos 860 m: llega "¿Será ...?"       |
| `npm run demo:distinta` | Alguien publica una de la misma especie y de otro color: no llega nada, si la tuya tiene color |

## Reportes al día

Cada 7 días la app le pregunta al dueño si sigue buscando a su mascota, o si todavía cuida a la que encontró. Si en 30 días no responde ni edita el reporte, sale del mapa y de las listas, y él lo devuelve con un toque. Una semana después de salir, Inicio y Avisos dejan de insistirle. No se borra: el enlace, el cartel, los avisos y las pistas siguen funcionando, porque algunas mascotas aparecen meses después.

Las cuentas de días están en `functions/freshness.js`, que usan la app, el servidor y el panel. Salir del mapa no necesita que corra nada. La función `preguntarSiSigue` solo envía las notificaciones, cada mañana a las 10. Los emuladores no tienen reloj, así que el paso del tiempo se prueba con estos comandos, que corren hacia atrás las fechas de tus reportes activos:

| Comando               | Qué hace                                                                    |
| --------------------- | --------------------------------------------------------------------------- |
| `npm run demo:semana` | Pasa una semana. A la primera llega la pregunta y a la quinta sale del mapa |
| `npm run demo:mes`    | Pasan 30 días de una vez: el reporte sale del mapa                          |

## Compartir, página pública y cartel

Cada publicación activa tiene una página web que abre sin cuenta, en `/p/{id}`. Muestra la foto principal, el nombre, la raza, el color, la fecha y la zona. No lleva teléfonos, el punto del mapa, la descripción, la seña secreta ni quién la publicó. Al cerrar el caso, la página solo dice que ya está en casa.

La arma una función del servidor, en `functions`, y sale por Firebase Hosting. Las reglas de Firestore y Storage siguen cerradas para quien no tiene cuenta. A la zona se le quita el número de la casa: "Calle 105 # 23-45, Provenza" queda en "Calle 105, Provenza".

Con los emuladores prendidos, la página sale del computador por el puerto 5000: el enlace y el código QR solo abren en la misma red wifi. El botón "Abrir en la app" abre la app instalada. Para probar la app publicada hará falta la dirección de Google Play en `functions/.env`.

| Comando               | Qué hace                                                                                                 |
| --------------------- | -------------------------------------------------------------------------------------------------------- |
| `npm run demo:enlace` | Da el enlace de tu última publicación para abrirlo en el computador y revisa que no lleve datos privados |

"Enviar por WhatsApp", en el cartel, abre la lista de apps del teléfono, porque Android no deja mandarle una imagen a una sola app desde Expo Go. "Guardar PDF para imprimir" abre la pantalla de impresión, donde se elige "Guardar como PDF" o una impresora.

## Notificaciones y app instalada

Una función del servidor avisa cuando se pierde una mascota en la zona que la persona eligió, y cuando alguien le escribe, responde o deja una pista. Los avisos de cercanía no suenan de 10 p. m. a 6 a. m.; los de la propia mascota suenan siempre. Los textos están en `functions/messages.js` y no llevan teléfonos, notas ni direcciones con número.

Expo Go no recibe notificaciones en Android, así que hace falta instalar una app de prueba. Primero guarda en la carpeta `claves`, que no se sube a GitHub:

| Archivo                | De dónde sale                                                                                           |
| ---------------------- | ------------------------------------------------------------------------------------------------------- |
| `google-services.json` | Consola de Firebase, al agregar una app Android con el paquete `co.pawfinders.app`                      |
| `notificaciones.json`  | Consola de Firebase, Configuración del proyecto, Cuentas de servicio, "Generar nueva clave privada"     |
| `google-maps.txt`      | Opcional: una clave de Google Maps. Sin ella todo funciona, pero el mapa de la app instalada sale vacío |

`notificaciones.json` permite enviar notificaciones a nombre del proyecto: no la compartas. Se queda en el computador, y los emuladores la usan para enviar notificaciones de verdad. Sin ella, cada notificación solo se escribe en la terminal.

| Comando               | Qué hace                                                                |
| --------------------- | ----------------------------------------------------------------------- |
| `npm run app:revisar` | Dice si los archivos de `claves` están bien, sin mostrar su contenido   |
| `npm run app:crear`   | Crea la app en los servidores de Expo y da un código QR para instalarla |

La app se crea una sola vez: los cambios de código le llegan por `npm start`. Solo hay que crearla de nuevo si cambian `app.json`, las claves o una librería con código nativo.

Al abrirla por primera vez, acepta el permiso de red local. Si dice `failed to connect` aunque la dirección abra en el navegador del teléfono, falta ese permiso: en Ajustes, Aplicaciones, PawFinders, Permisos, permite "Dispositivos cercanos" o "Red local", toca "Forzar detención" y abre la app otra vez. Android 17 lo exige para llegar al computador.

Con los avisos activados y una zona elegida en la app, estos comandos hacen de otra persona:

| Comando                    | Qué hace                                                         |
| -------------------------- | ---------------------------------------------------------------- |
| `npm run demo:cerca`       | Una mascota se pierde dentro de tu zona, de día: suena           |
| `npm run demo:cerca-noche` | Lo mismo de noche: llega sin sonido si tienes activo el silencio |
| `npm run demo:lejos`       | Una mascota se pierde fuera de tu zona: no llega nada            |

`demo:aviso`, `demo:pista`, `demo:parecida`, `demo:responde`, `demo:reclamo` y `demo:acepta` también envían su notificación.

La zona va en `alertSettings/{uid}`, redondeada a unos 100 metros, y su autorización en `users/{uid}/zoneConsents`, que nadie puede borrar. Al dejar de avisar, la zona se borra.

## Seguridad, privacidad y ayuda

**Reportar y bloquear.** Se puede reportar una publicación, un aviso, una pista o un reclamo. El reporte queda en `reports`, que nadie puede leer desde la app: los atiende el dueño en el panel web. El bloqueo queda en `users/{uid}/blocks`. Quien bloquea deja de ver las publicaciones, los avisos, las pistas, los reclamos y las notificaciones de esa persona, y le retira su teléfono. A la persona bloqueada no se le avisa.

**Borrar la cuenta.** Se pide en Mis datos o, sin la app, en la página `/borrar-cuenta`. Con los emuladores está en http://localhost:5000/borrar-cuenta. Las dos piden la contraseña y llaman a la función `borrarCuenta`, que borra la cuenta, los datos, las publicaciones, las fotos y lo que la persona envió o recibió. En `deletedAccounts/{uid}` queda solo la prueba de los permisos, con una huella del correo. Los reportes de abuso también se conservan.

**Casos cerrados.** A los 30 días, la función `limpiarCasosCerrados` borra los avisos, las pistas y los reclamos del caso, con sus teléfonos, lugares y fotos. Corre cada madrugada en Firebase. Los emuladores no tienen reloj: allí se prueba con `npm run demo:limpieza`.

**Ayuda.** Los teléfonos están en `src/lib/help.ts`. Uno en `null` sale como "Teléfono por confirmar" y no se puede marcar. Hay que llamar a cada uno antes de escribirlo. En ese archivo también va el correo para consultas y reclamos.

| Comando                 | Qué hace                                                                                 |
| ----------------------- | ---------------------------------------------------------------------------------------- |
| `npm run demo:reportes` | Muestra los reportes de abuso y los bloqueos, y si la persona reportada se puede enterar |
| `npm run demo:limpieza` | Limpia tus casos cerrados como si ya hubieran pasado 30 días, y cuenta qué queda         |
| `npm run demo:rastro`   | Después de borrar una cuenta, busca si quedó algún dato o foto suya                      |

Antes del lanzamiento faltan el responsable de los datos, su correo, los teléfonos del directorio, cuánto tiempo se guardan las pruebas y los reportes, y la revisión de un abogado y de un veterinario.

## Eventos, noticias y consejos

El dueño de la app los publica desde el panel, en "Anuncios", para todas las cuentas. No son publicidad. Inicio muestra el más reciente, "Eventos y noticias" los muestra todos y en Avisos tienen su filtro. Cada uno se deja de ver solo en la fecha que se elija: un evento, al terminar su día, y lo demás, a los 30 días si no se cambia.

Al publicar se puede enviar una notificación, que solo llega a la app instalada. De 10 p. m. a 6 a. m. llega sin sonido, y cada persona la puede apagar en "Ajustar avisos". Corregir un anuncio no notifica otra vez. "Usar el texto de la temporada de pólvora" llena el formulario con los consejos para diciembre; hay que publicarlo a mano.

Van en `announcements`, que solo escribe el servidor. Cuáles ya abrió cada persona se guarda en su teléfono.

Cuando el dueño responde un mensaje de "Escríbenos", la persona recibe una notificación y lo ve en Avisos.

## Panel administrativo

Es una página web aparte, para el dueño de la app y pensada para computador: `/panel`. Con los emuladores está en http://localhost:5000/panel.

| Sección           | Qué permite                                                                                                                      |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Resumen           | Cifras y gráficas por fechas y por zona, lo que falta por atender y lo más reciente                                              |
| Mapa              | Todas las mascotas activas, con filtros                                                                                          |
| Mascotas          | Buscar, ver el caso completo, retirar, restaurar, cerrar y borrar publicaciones, y borrar mensajes abusivos                      |
| Usuarios          | Buscar, ver la actividad, dejar notas internas, enviar el cambio de contraseña, suspender, reactivar y borrar                    |
| Quejas y reportes | Tablero por estado con los reportes de abuso y los mensajes de "Escríbenos". Si alguien reporta algo resuelto, el caso se reabre |
| Anuncios          | Publicar, corregir y borrar eventos, noticias y consejos para todas las cuentas, con vista previa                                |
| Historial         | Todo lo que se ha hecho desde el panel. No se puede borrar desde ahí                                                             |

**Quién entra.** Una cuenta de la app con el permiso `admin`, que solo se da desde el computador con `npm run panel:permiso`. La función `panel` comprueba en cada petición la sesión, el permiso y que la contraseña se haya escrito en las últimas 12 horas. Las reglas de Firestore no abren nada para esa cuenta. El panel nunca muestra teléfonos, señas secretas ni contraseñas, y no deja suspender ni borrar una cuenta que lo maneja.

**Qué ve la persona afectada.** Una publicación retirada (`retirada`) solo la ve su dueño, con el motivo. Una cuenta suspendida solo ve el motivo, "Escríbenos" para reclamar y borrar su cuenta. Las suspensiones con fecha se quitan solas.

**Dónde queda.** Los mensajes están en `complaints`; el estado y la nota de cada caso, en `cases`; las suspensiones, en `suspensions`; las notas sobre personas, en `userNotes`, y cada cambio, en `adminActions`.

**Límites.** Las cifras y las listas usan las 2.000 publicaciones y 5.000 cuentas más recientes. El mapa del panel usa OpenStreetMap y necesita internet.

| Comando                                      | Qué hace                                                        |
| -------------------------------------------- | --------------------------------------------------------------- |
| `npm run panel:permiso tu@correo.com`        | Deja entrar al panel a esa cuenta, con su contraseña de siempre |
| `npm run panel:permiso tu@correo.com quitar` | Le quita el permiso                                             |
| `npm run demo:panel`                         | Pone cuentas, reencuentros, reportes y mensajes inventados      |

Estos comandos solo sirven con los emuladores. Con Firebase real el permiso se dará una sola vez, con las claves del proyecto.

## Pruebas

| Comando                | Qué revisa                                                      |
| ---------------------- | --------------------------------------------------------------- |
| `npm test`             | Componentes, navegación y funciones                             |
| `npm run test:rules`   | Reglas de seguridad, funciones y página pública (necesita Java) |
| `npm run typecheck`    | Tipos de TypeScript                                             |
| `npm run lint`         | Errores comunes en el código                                    |
| `npm run format:check` | Formato; `npm run format` lo corrige                            |

GitHub las corre todas en cada pull request.

## Carpetas

- `src/app`: pantallas. Cada archivo es una ruta de Expo Router.
- `src/components`: piezas compartidas, como los bloques del inicio.
- `src/constants/theme.ts`: colores, letras y medidas.
- `src/lib/motion.ts`: tiempos y curvas de las animaciones, y la vibración. `src/components/press.tsx` es lo que se puede tocar y `src/components/sheet.tsx`, la hoja que sube desde abajo: úsalos en vez de `Pressable` y `Modal`.
- `src/lib/firebase.ts`: conexión con Firebase. Al programar usa siempre los emuladores.
- `src/lib/session.tsx`: estado de la cuenta. Decide qué pantallas se pueden abrir.
- `src/lib/consents.ts`: textos que cada persona acepta. Si uno cambia, sube su versión para volver a pedirlo.
- `src/lib/personal-data.ts`: nombre, fecha de nacimiento y teléfono, obligatorios en toda cuenta. El teléfono y la fecha van en documentos aparte que solo lee su dueño.
- `src/lib/profile.ts` y `src/lib/pets.ts`: perfil y fichas de mascotas.
- `src/lib/posts.ts`: publicaciones, que ve cualquier cuenta confirmada. Nunca llevan teléfonos.
- `src/lib/active-posts.tsx`: conexión en vivo que comparten Inicio, Mapa y la lista.
- `src/lib/notices.ts`: avisos, que solo ven quien los envía y el dueño. `src/lib/notice-list.tsx` es su conexión en vivo.
- `src/lib/sightings.ts`: pistas. `src/lib/sighting-list.tsx` es su conexión en vivo y `src/lib/trail.ts` las ordena en el recorrido.
- `src/lib/claims.ts`: reclamos de mascotas encontradas. `src/lib/claim-list.tsx` es su conexión en vivo.
- `functions/match.js`: cuándo una encontrada se parece a una perdida. Lo usan la app y `functions/matches.js`, que cruza las publicaciones.
- `src/lib/matches.ts`: encontradas parecidas a una mascota de la persona. `src/lib/match-list.tsx` es su conexión en vivo.
- `functions/freshness.js`: cuándo se pregunta si un reporte sigue vigente y cuándo sale del mapa. `functions/reminders.js` envía las notificaciones, `src/lib/freshness.ts` arma los textos y `src/components/still-searching.tsx` es la pregunta.
- `src/lib/phone-share.ts`: autorización para compartir un teléfono, en avisos y reclamos.
- `src/lib/alert-settings.ts`: zona, distancia, especies y silencio de cada persona. `src/lib/near-alerts.ts` son sus avisos de cercanía.
- `src/lib/announcements.ts`: eventos, noticias y consejos. `src/lib/announcement-list.tsx` es su conexión en vivo. `functions/announcements.js` los guarda y los notifica, y `web/panel/anuncios.js` es el formulario del panel.
- `src/lib/push.ts` y `src/lib/use-push.ts`: permiso, registro del teléfono y qué pantalla abre cada notificación.
- `plugins/claves.js` y `scripts/app.mjs`: claves y creación de la app instalada.
- `src/lib/reports.ts`: reportes de abuso. `src/lib/blocked-people.ts` guarda los bloqueos y `src/lib/blocks.tsx` los aplica a todas las listas.
- `src/lib/complaints.ts`: mensajes de "Escríbenos".
- `src/lib/account.ts`: borrar la cuenta desde la app. `src/lib/shared-phones.ts` junta con quién se comparte el teléfono.
- `src/lib/help.ts`: directorio, preguntas frecuentes y correo de privacidad.
- `functions`: página pública, notificaciones y borrado de datos. `account.js` borra una cuenta y `cleanup.js`, los casos cerrados. `panel.js` es lo que puede hacer el panel web. `alerts.js` decide a quién avisar, `messages.js` escribe los textos, `push.js` los envía y `zone.js` calcula distancias y horario. `public-post.js` arma los textos que salen de la app, y también lo usan el cartel y los mensajes.
- `web`: archivos fijos del sitio, como las letras la página para borrar la cuenta y el panel administrativo.
- `src/lib/share.ts`: compartir por WhatsApp, otras apps o enlace.
- `src/lib/print-poster.ts` y `src/lib/poster-html.ts`: cartel para imprimir. `src/components/poster.tsx` es el que se envía como imagen.
- `src/lib/guide.ts`: primeros pasos según la mascota. `src/lib/first-steps.ts` guarda los que ya se marcaron.
- `src/lib/nearby.ts`: filtros, búsqueda y grupos de marcadores.
- `src/lib/user-position.ts`: ubicación de la persona, solo con la app abierta.
- `src/lib/post-draft.ts`: reporte sin publicar, guardado en el teléfono.
- `src/lib/outbox.ts`: reportes por enviar. `src/lib/network.ts` avisa cuando vuelve la red.
- `src/lib/location.ts`: ubicación y nombre del barrio.
- `src/lib/photos.ts`: elegir, comprimir, subir y borrar fotos. `src/lib/photo-list.ts`: varias fotos por mascota.
- `scripts/emulators.mjs`: prende los emuladores y guarda sus datos.
- `scripts/confirmar.mjs`: confirma los correos de las cuentas de prueba.
- `scripts/panel.mjs`: da el permiso para entrar al panel.
- `scripts/demo.mjs`: reportes, avisos, pistas y reclamos de prueba.
- `firebase`: reglas de seguridad y sus pruebas. Todo está cerrado hasta que un módulo abra lo que necesita.

## Ramas

`main` es la única rama permanente. Cada cambio entra por una rama corta, `tipo/codigo-descripcion`, y un pull request que se une cuando pasan las pruebas. Por ejemplo: `feat/map-04-filtro-distancia`.
