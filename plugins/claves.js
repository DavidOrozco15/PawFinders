// Pone en la app instalable las claves de la carpeta `claves`, que no se sube a GitHub. Sin ellas la
// app también compila, pero no recibe notificaciones ni muestra el mapa.
const { existsSync, readFileSync } = require('node:fs');
const path = require('node:path');

const withGoogleMaps = require('react-native-maps/app.plugin.js').default;

const FOLDER = path.join(__dirname, '..', 'claves');

module.exports = function withClaves(config) {
  if (existsSync(path.join(FOLDER, 'google-services.json'))) {
    config.android = { ...config.android, googleServicesFile: './claves/google-services.json' };
  }
  const mapsFile = path.join(FOLDER, 'google-maps.txt');
  // Sin ningún texto, la app se cerraría al abrir un mapa.
  const androidGoogleMapsApiKey = existsSync(mapsFile)
    ? readFileSync(mapsFile, 'utf8').trim()
    : 'sin-clave';
  return withGoogleMaps(config, { androidGoogleMapsApiKey });
};
