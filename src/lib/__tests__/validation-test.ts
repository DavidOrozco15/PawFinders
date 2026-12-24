import { getEmailError, getPasswordError } from '../validation';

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
