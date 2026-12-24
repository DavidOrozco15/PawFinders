import {
  cleanPhone,
  formatBirthDate,
  formatBirthInput,
  formatPhone,
  getAgeError,
  getBirthDateError,
  getEmailError,
  getMicrochipError,
  getPasswordError,
  getPhoneError,
  getPublicTextError,
  parseBirthDate,
} from '../validation';

describe('getEmailError', () => {
  it.each(['ana@correo.com', ' ana.rueda+app@correo.com.co '])('acepta "%s"', (email) => {
    expect(getEmailError(email)).toBeNull();
  });

  it.each(['', 'ana', 'ana@', '@correo.com', 'a@b@c.com', 'an a@correo.com', 'ana@correo..com'])(
    'rechaza "%s"',
    (email) => {
      expect(getEmailError(email)).not.toBeNull();
    },
  );
});

describe('getPasswordError', () => {
  it.each(['Bucara25', 'Ñandú2025'])('acepta "%s"', (password) => {
    expect(getPasswordError(password)).toBeNull();
  });

  it.each([
    ['Bucar25', 'A tu contraseña le faltan caracteres'],
    ['bucara25', 'A tu contraseña le falta una mayúscula'],
    ['Bucaramanga', 'A tu contraseña le falta un número'],
  ])('explica qué le falta a "%s"', (password, message) => {
    expect(getPasswordError(password)).toBe(message);
  });
});

describe('teléfono', () => {
  it.each(['', '3005550142', '300 555 0142', '+57 300-555-0142', '573005550142', '607 634 5678'])(
    'acepta "%s"',
    (phone) => expect(getPhoneError(phone)).toBeNull(),
  );

  it.each(['300 555', '1005550142', '30055501421', 'trescientos'])('rechaza "%s"', (phone) =>
    expect(getPhoneError(phone)).not.toBeNull(),
  );

  it('se guarda sin espacios ni indicativo y se muestra en grupos', () => {
    expect(cleanPhone('+57 (300) 555-0142')).toBe('3005550142');
    expect(formatPhone('3005550142')).toBe('300 555 0142');
  });
});

describe('fecha de nacimiento', () => {
  const now = new Date(2026, 11, 24);

  it('pone las barras al escribir y deja borrarlas', () => {
    const typed = ['2', '25', '250', '25/08', '25/081', '25081990', '25/08/19901'];
    expect(typed.map(formatBirthInput)).toEqual([
      '2',
      '25',
      '25/0',
      '25/08',
      '25/08/1',
      '25/08/1990',
      '25/08/1990',
    ]);
    expect(formatBirthInput('25/')).toBe('25');
  });

  it('se guarda con el año primero', () => {
    expect(parseBirthDate('25/08/1990')).toBe('1990-08-25');
    expect(formatBirthDate('1990-08-25')).toBe('25/08/1990');
    expect(formatBirthDate('')).toBe('');
  });

  it.each(['25/08/1990', '24/12/2008', '29/02/2008'])('acepta "%s"', (date) =>
    expect(getBirthDateError(date, now)).toBeNull(),
  );

  it.each([
    ['', 'Escribe tu fecha de nacimiento'],
    ['25/08/90', 'Escribe el día, el mes y el año completos, como 25/08/1990'],
    ['31/02/1990', 'Esa fecha no existe. Revisa el día y el mes'],
    ['08/25/1990', 'Esa fecha no existe. Revisa el día y el mes'],
    ['25/08/1890', 'Revisa el año'],
    ['25/08/2090', 'Revisa el año'],
    ['25/12/2008', 'Para usar PawFinders debes tener 18 años o más'],
  ])('explica qué pasa con "%s"', (date, message) =>
    expect(getBirthDateError(date, now)).toBe(message),
  );
});

describe('edad y microchip', () => {
  it('son opcionales y solo aceptan números', () => {
    for (const age of ['', '0', '12']) expect(getAgeError(age)).toBeNull();
    for (const age of ['dos', '1.5', '-1', '101']) expect(getAgeError(age)).not.toBeNull();
    for (const code of ['', '985 112 003 456 789']) expect(getMicrochipError(code)).toBeNull();
    for (const code of ['123', 'ABC123456789']) expect(getMicrochipError(code)).not.toBeNull();
  });
});

describe('getPublicTextError', () => {
  it.each(['Collar verde', 'Calle 105 # 23-45, Provenza', 'Se perdió el 23/12/2026 a las 4:30'])(
    'acepta "%s"',
    (text) => expect(getPublicTextError(text)).toBeNull(),
  );

  it.each(['3005550142', 'Llamar al\n300 555 01-42', 'WhatsApp +57 (300) 555.0142'])(
    'rechaza "%s"',
    (text) => expect(getPublicTextError(text)).not.toBeNull(),
  );
});
