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
          text: 'Tu correo, tu contraseña cifrada y la fecha en que diste cada permiso. Si los agregas, también tu nombre, tu foto, tu teléfono y las fichas de tus mascotas. Si publicas una mascota perdida, guardamos su foto, el punto del mapa, la fecha y lo que escribas. Si avisas que encontraste una mascota, guardamos la foto, el lugar, la nota y, si lo autorizas, tu teléfono. Si publicas una que encontraste, también guardamos la seña secreta. Si reclamas una mascota, guardamos la seña, la foto y, si lo autorizas, tu teléfono. Si envías una pista de una mascota que viste, guardamos el lugar, la hora, hacia dónde iba y la nota. Si activas las notificaciones, guardamos la dirección de tu teléfono para enviártelas. Si pides avisos de mascotas que se pierden cerca, guardamos tu última ubicación o la zona que elijas, con unos 100 metros de margen, hasta que la borres. A las fotos les quitamos el lugar donde se tomaron.',
        },
        {
          title: 'Para qué lo usamos',
          text: 'Para que entres a tu cuenta, para cuidarla y para avisarte. Las fichas sirven para reportar más rápido a una mascota perdida, y solo tú las ves. Un reporte lo ve cualquier persona con cuenta, con el punto del mapa que marcaste. Cada reporte activo tiene además una página web, que abre sin cuenta quien reciba el enlace o escanee el cartel: muestra la foto, el nombre, la raza, el color, la fecha y la zona, sin el punto del mapa ni la descripción. Cuando cierras el reporte, la página solo dice que ya está en casa. Un aviso solo lo ven quien lo envió y el dueño de la mascota. Una pista también, y al dueño no le mostramos quién la envió. La seña secreta solo la ve quien la guardó. Un reclamo solo lo ven quien lo envió y quien cuida a la mascota, que ve tu teléfono únicamente si acepta el reclamo. Leemos tu ubicación solo con la app abierta. La zona de tus avisos solo la ves tú, y la usamos únicamente para saber qué mascotas se pierden cerca. Las notificaciones llegan a tu teléfono por medio de Google: dicen el nombre de la mascota, quién te escribió y la zona, y nunca llevan teléfonos, notas ni direcciones con número. Cuando buscas un lugar, enviamos lo que escribes, sin tu nombre ni tu ubicación, a un buscador de mapas externo. Tu teléfono nunca sale en una publicación: lo ve únicamente la persona con quien lo compartes, y puedes dejar de compartirlo desde el aviso o el reclamo.',
        },
        {
          title: 'Tus derechos',
          text: 'Puedes conocer, corregir y borrar tus datos, y retirar los permisos que diste, según la Ley 1581 de 2012.',
        },
      ]}
    />
  );
}
