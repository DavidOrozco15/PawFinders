import {
  cleanPhone,
  formatPhone,
  getAgeError,
  getEmailError,
  getMicrochipError,
  getPasswordError,
  getPhoneError,
  getPublicTextError,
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
