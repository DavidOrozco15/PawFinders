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
          text: 'Tu correo, tu contraseña cifrada y la fecha en que diste cada permiso. Si los agregas, también tu nombre, tu foto, tu teléfono y las fichas de tus mascotas. A las fotos les quitamos el lugar donde se tomaron.',
        },
        {
          title: 'Para qué lo usamos',
          text: 'Para que entres a tu cuenta, para cuidarla y para avisarte. Las fichas sirven para reportar más rápido a una mascota perdida, y solo tú las ves. Tu teléfono nunca sale en una publicación.',
        },
        {
          title: 'Tus derechos',
          text: 'Puedes conocer, corregir y borrar tus datos, y retirar los permisos que diste, según la Ley 1581 de 2012.',
        },
      ]}
    />
  );
}
