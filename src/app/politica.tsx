import { LegalScreen } from '@/components/legal-screen';

/** Resumen provisional: la política completa llega con el módulo 11 y la revisa un abogado. */
export default function PoliticaScreen() {
  return (
    <LegalScreen
      sections={[
        {
          title: 'Este texto es un borrador',
          text: 'La política completa se publicará antes de que la app salga a la tienda. Falta definir quién responde por los datos.',
        },
        {
          title: 'Qué guardamos hoy',
          text: 'Tu correo, tu contraseña cifrada y la fecha en que diste cada permiso.',
        },
        {
          title: 'Para qué lo usamos',
          text: 'Para que entres a tu cuenta, para cuidarla y para avisarte. Tu teléfono nunca sale en una publicación.',
        },
        {
          title: 'Tus derechos',
          text: 'Puedes conocer, corregir y borrar tus datos, y retirar los permisos que diste, según la Ley 1581 de 2012.',
        },
      ]}
    />
  );
}
