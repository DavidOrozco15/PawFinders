# PawFinders

App para reportar y encontrar mascotas perdidas en Bucaramanga y su área metropolitana. Está hecha con React Native, Expo y Firebase, primero para Android.

Esta es la base: las 4 pestañas, el panel de inicio, los colores y la letra aprobados, los emuladores de Firebase y las pruebas. Las demás pantallas dicen qué irá en ellas.

## Qué necesitas

- [Node.js 24](https://nodejs.org/) (24.12 o más nuevo)
- [Java 25](https://adoptium.net/) para los emuladores de Firebase
- [Expo Go](https://expo.dev/go) en tu teléfono Android, compatible con el SDK 58

No necesitas una cuenta de Firebase ni una tarjeta.

## Abrir la app

```bash
npm install
npm start
```

Escanea el código QR con Expo Go. El teléfono y el computador deben estar en la misma red wifi.

En otra terminal puedes prender los emuladores y ver sus datos en http://localhost:4000:

```bash
npm run emulators
```

Los emuladores aceptan conexiones de tu red para que el teléfono pueda usarlos. Préndelos solo en redes de confianza.

## Pruebas

| Comando                | Qué revisa                                                 |
| ---------------------- | ---------------------------------------------------------- |
| `npm test`             | Componentes, navegación y funciones                        |
| `npm run test:rules`   | Reglas de seguridad de Firestore y Storage (necesita Java) |
| `npm run typecheck`    | Tipos de TypeScript                                        |
| `npm run lint`         | Errores comunes en el código                               |
| `npm run format:check` | Formato; `npm run format` lo corrige                       |

GitHub las corre todas en cada pull request.

## Carpetas

- `src/app`: pantallas. Cada archivo es una ruta de Expo Router.
- `src/components`: piezas compartidas, como los bloques del inicio.
- `src/constants/theme.ts`: colores, letras y medidas.
- `src/lib/firebase.ts`: conexión con Firebase. Al programar usa siempre los emuladores.
- `firebase`: reglas de seguridad y sus pruebas. Todo está cerrado hasta que un módulo abra lo que necesita.

## Ramas

`main` es la única rama permanente. Cada cambio entra por una rama corta, `tipo/codigo-descripcion`, y un pull request que se une cuando pasan las pruebas. Por ejemplo: `feat/map-04-filtro-distancia`.
