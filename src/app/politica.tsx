import { LegalScreen } from '@/components/legal-screen';
import { PRIVACY_EMAIL } from '@/lib/help';

/** PRI-04: borrador. Falta el responsable de los datos y la revisión de un abogado. */
export default function PoliticaScreen() {
  return (
    <LegalScreen
      sections={[
        {
          title: 'Este texto es un borrador',
          text: 'Un abogado debe revisarlo antes de que la app salga a la tienda.',
        },
        {
          title: 'Quién responde por tus datos',
          text: `Responsable: por definir. Correo para consultas y reclamos: ${PRIVACY_EMAIL ?? 'por definir'}.`,
        },
        {
          title: 'Qué guardamos hoy',
          text: 'Tu correo, tu contraseña cifrada y la fecha en que diste cada permiso. Si los agregas, también tu nombre, tu foto, tu teléfono y las fichas de tus mascotas. Si publicas una mascota perdida, guardamos su foto, el punto del mapa, la fecha y lo que escribas. Si avisas que encontraste una mascota, guardamos la foto, el lugar, la nota y, si lo autorizas, tu teléfono. Si publicas una que encontraste, también guardamos la seña secreta. Si reclamas una mascota, guardamos la seña, la foto y, si lo autorizas, tu teléfono. Si envías una pista de una mascota que viste, guardamos el lugar, la hora, hacia dónde iba y la nota. Si activas las notificaciones, guardamos la dirección de tu teléfono para enviártelas. Si pides avisos de mascotas que se pierden cerca, guardamos tu última ubicación o la zona que elijas, con unos 100 metros de margen, hasta que la borres. Si reportas un abuso, guardamos qué reportaste, el motivo y quién lo hizo. Si bloqueas a alguien, guardamos a quién. A las fotos les quitamos el lugar donde se tomaron.',
        },
        {
          title: 'Para qué lo usamos',
          text: 'Para que entres a tu cuenta, para cuidarla y para avisarte. Las fichas sirven para reportar más rápido a una mascota perdida, y solo tú las ves. Un reporte lo ve cualquier persona con cuenta, con el punto del mapa que marcaste. Cada reporte activo tiene además una página web, que abre sin cuenta quien reciba el enlace o escanee el cartel: muestra la foto, el nombre, la raza, el color, la fecha y la zona, sin el punto del mapa ni la descripción. Cuando cierras el reporte, la página solo dice que ya está en casa. Un aviso solo lo ven quien lo envió y el dueño de la mascota. Una pista también, y al dueño no le mostramos quién la envió. La seña secreta solo la ve quien la guardó. Un reclamo solo lo ven quien lo envió y quien cuida a la mascota, que ve tu teléfono únicamente si acepta el reclamo. Leemos tu ubicación solo con la app abierta. La zona de tus avisos solo la ves tú, y la usamos únicamente para saber qué mascotas se pierden cerca. Las notificaciones llegan a tu teléfono por medio de Google: dicen el nombre de la mascota, quién te escribió y la zona, y nunca llevan teléfonos, notas ni direcciones con número. Cuando buscas un lugar, enviamos lo que escribes, sin tu nombre ni tu ubicación, a un buscador de mapas externo. Tu teléfono nunca sale en una publicación: lo ve únicamente la persona con quien lo compartes, y puedes dejar de compartirlo desde el aviso o el reclamo.',
        },
        {
          title: 'Cuánto tiempo lo guardamos',
          text: 'Tu cuenta, tus fichas y tus publicaciones, hasta que las borres. Al cerrar un caso se borran enseguida el lugar, la descripción y el comportamiento de la mascota. A los 30 días se borran los avisos, las pistas y los reclamos de ese caso, con sus teléfonos, lugares y fotos. Al borrar tu cuenta se borra todo lo tuyo. Queda la prueba de los permisos que diste, con una huella de tu correo que no permite leerlo, y los reportes de abuso, sin nombres, correos ni teléfonos. Falta definir cuánto tiempo se guardan esas pruebas y esos reportes.',
        },
        {
          title: 'Quién nos ayuda a guardarlos',
          text: 'Los datos se guardan en los servidores de Firebase, de Google, que pueden estar fuera de Colombia.',
        },
        {
          title: 'Tus derechos',
          text: 'Según la Ley 1581 de 2012 puedes conocer, corregir y borrar tus datos, pedir prueba del permiso que diste, retirarlo, y presentar una queja ante la Superintendencia de Industria y Comercio. En Perfil, Mis datos puedes verlos, corregirlos, retirar permisos y borrar tu cuenta. También puedes borrarla desde una página web, sin la app. Respondemos las consultas en 10 días hábiles y los reclamos en 15.',
        },
      ]}
    />
  );
}
