import { LegalScreen } from '@/components/legal-screen';
import { DATA_CONTROLLER, PRIVACY_EMAIL } from '@/lib/help';

/** PRI-04: borrador. Falta el responsable de los datos y la revisión de un abogado. */
export default function PoliticaScreen() {
  return (
    <LegalScreen
      draft="Este texto es un borrador. Un abogado debe revisarlo antes de que la app salga a la tienda."
      sections={[
        {
          icon: 'perfil',
          title: 'Qué guardamos',
          summary: 'Tus datos de registro y lo que tú decidas agregar o enviar.',
          items: [
            {
              title: 'Tu cuenta',
              text: 'Tu nombre, tu fecha de nacimiento, tu teléfono, tu correo, tu contraseña cifrada y la fecha en que diste cada permiso. Si las agregas, también tu foto y las fichas de tus mascotas.',
            },
            {
              title: 'Si entras con Google',
              text: 'Google nos da tu nombre, tu correo y el enlace de tu foto. No nos da tu contraseña ni nos deja ver tus correos.',
            },
            {
              title: 'Si publicas una mascota perdida',
              text: 'Sus fotos, 4 como máximo, el punto del mapa, la fecha y lo que escribas.',
            },
            {
              title: 'Si encontraste una mascota',
              text: 'Las fotos, el lugar, la nota y, si lo autorizas, tu teléfono. Si la publicas, también la seña secreta.',
            },
            {
              title: 'Si reclamas una mascota',
              text: 'La seña, la foto y, si lo autorizas, tu teléfono.',
            },
            {
              title: 'Si envías una pista',
              text: 'El lugar, la hora, hacia dónde iba la mascota, la nota y, si la agregas, una foto. Solo las ven tú y el dueño.',
            },
            {
              title: 'Si activas las notificaciones',
              text: 'La dirección de tu teléfono para enviártelas. Si pides avisos por zona, también tu última ubicación o la zona que elijas, con unos 100 metros de margen, hasta que la borres.',
            },
            {
              title: 'Si compruebas que tienen a tu mascota',
              text: 'La pregunta, la respuesta y la foto del momento. Solo las ven quien avisó y el dueño, y se borran con el aviso.',
            },
            {
              title: 'Si reportas o bloqueas a alguien',
              text: 'Qué reportaste, el motivo, lo que nos cuentes y quién lo hizo. Si bloqueas a alguien, guardamos a quién.',
            },
            {
              title: 'Si nos escribes',
              text: 'Tu mensaje y nuestra respuesta.',
            },
            { title: 'En todas las fotos', text: 'Les quitamos el lugar donde se tomaron.' },
          ],
        },
        {
          icon: 'huella',
          title: 'Para qué lo usamos',
          summary: 'Para tu cuenta, para reunir mascotas con su familia y para avisarte.',
          items: [
            { title: 'Tu cuenta', text: 'Para que entres y para cuidarla.' },
            {
              title: 'Tu fecha de nacimiento',
              text: 'Solo para saber que tienes 18 años o más, la edad para usar PawFinders.',
            },
            {
              title: 'Tu teléfono',
              text: 'Para que lo compartas con quien tú elijas cuando aparezca una mascota.',
            },
            {
              title: 'Las fichas de tus mascotas',
              text: 'Para reportar más rápido a una mascota perdida.',
            },
            {
              title: 'Tus publicaciones',
              text: 'Comparamos las mascotas perdidas con las encontradas por especie, color, sexo, lugar y fecha, para avisarle a la familia si alguna se parece.',
            },
            {
              title: 'Tu ubicación',
              text: 'La leemos solo con la app abierta. La zona de tus avisos la usamos únicamente para saber qué mascotas se pierden cerca.',
            },
            {
              title: 'Los lugares que buscas',
              text: 'Enviamos lo que escribes a un buscador de mapas externo, sin tu nombre ni tu ubicación.',
            },
          ],
        },
        {
          icon: 'ojo',
          title: 'Quién ve cada cosa',
          summary: 'Lo que publicas lo ven otras personas. Tu teléfono, solo quien tú elijas.',
          items: [
            {
              title: 'Tu teléfono',
              text: 'Nunca sale en una publicación. Lo ve únicamente la persona con quien lo compartes, y puedes dejar de compartirlo desde el aviso o el reclamo.',
            },
            {
              title: 'Tus reportes',
              text: 'Los ve cualquier persona con cuenta, con el punto del mapa que marcaste.',
            },
            {
              title: 'La página web de un reporte',
              text: 'La abre sin cuenta quien reciba el enlace o escanee el cartel. Muestra la foto principal, el nombre, la raza, el color, la fecha y la zona, sin el punto del mapa ni la descripción. Cuando cierras el reporte, solo dice que ya está en casa.',
            },
            {
              title: 'Los avisos y las pistas',
              text: 'Solo los ven quien los envió, el dueño de la mascota y quien administra la app. Al dueño no le mostramos quién envió una pista.',
            },
            {
              title: 'Los reclamos',
              text: 'Solo los ven quien lo envió, quien administra la app y quien cuida a la mascota, que ve tu teléfono únicamente si acepta el reclamo.',
            },
            {
              title: 'Lo que nadie más ve en la app',
              text: 'Tu fecha de nacimiento, las fichas de tus mascotas, la seña secreta y la zona de tus avisos.',
            },
            {
              title: 'Quien administra la app',
              text: 'Para atender quejas y cuidar la app, ve en su panel las cuentas con su nombre, foto, correo y fechas de uso, las publicaciones, los avisos, las pistas, los reclamos, los reportes y los mensajes que nos envías. No ve teléfonos, fechas de nacimiento, señas secretas ni contraseñas. Puede retirar una publicación o suspender una cuenta, y siempre te decimos por qué.',
            },
            {
              title: 'Las notificaciones',
              text: 'Llegan a tu teléfono por medio de Google. Dicen el nombre de la mascota, quién te escribió y la zona, y nunca llevan teléfonos, notas ni direcciones con número.',
            },
          ],
        },
        {
          icon: 'reloj',
          title: 'Cuánto tiempo lo guardamos',
          summary: 'Hasta que lo borres. Lo de un caso cerrado se borra a los 30 días.',
          items: [
            {
              title: 'Tu cuenta, tus fichas y tus publicaciones',
              text: 'Hasta que las borres.',
            },
            {
              title: 'Cuando cierras un caso',
              text: 'Se borran enseguida el lugar, la descripción, el comportamiento y las fotos de la mascota, menos la principal. Solo queda el municipio, para saber cuántas vuelven a casa. A los 30 días se borran los avisos, las pistas y los reclamos de ese caso, con sus teléfonos, lugares y fotos.',
            },
            {
              title: 'Cuando borras tu cuenta',
              text: 'Se borra todo lo tuyo. También tus mensajes de Escríbenos. Quedan la prueba de los permisos que diste, con una huella de tu correo que no permite leerlo, y los reportes de abuso, sin nombres, correos ni teléfonos. Falta definir cuánto tiempo se guardan esas pruebas y esos reportes.',
            },
          ],
        },
        {
          icon: 'candado',
          title: 'Dónde se guardan',
          summary: 'En los servidores de Firebase, de Google, que pueden estar fuera de Colombia.',
        },
        {
          icon: 'escudo',
          title: 'Tus derechos',
          summary: 'Puedes ver, corregir y borrar tus datos, y retirar tus permisos.',
          items: [
            {
              title: 'Lo que dice la ley',
              text: 'Según la Ley 1581 de 2012 puedes conocer, corregir y borrar tus datos, saber cómo los usamos, pedir prueba del permiso que diste y retirarlo.',
            },
            {
              title: 'Cómo hacerlo',
              text: 'En Perfil, Mis datos, puedes verlos, corregirlos, retirar permisos y borrar tu cuenta. También puedes borrarla desde una página web, sin la app.',
            },
            {
              title: 'Cuánto tardamos en responder',
              text: 'Las consultas, 10 días hábiles. Los reclamos, 15 días hábiles.',
            },
            {
              title: 'Si no quedas conforme',
              text: 'Puedes presentar una queja ante la Superintendencia de Industria y Comercio.',
            },
          ],
        },
        {
          icon: 'correo',
          title: 'Quién responde por tus datos',
          summary: `Responsable: ${DATA_CONTROLLER ?? 'por definir'}. Correo para consultas y reclamos: ${PRIVACY_EMAIL ?? 'por definir'}.`,
        },
      ]}
    />
  );
}
