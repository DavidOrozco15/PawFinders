import { LegalScreen } from '@/components/legal-screen';

/** Provisional hasta que un abogado revise los términos. */
export default function TerminosScreen() {
  return (
    <LegalScreen
      draft="Este texto es un borrador. Los términos completos se publicarán antes de que la app salga a la tienda."
      sections={[
        {
          icon: 'huella',
          title: 'Mascotas reales',
          summary: 'Usa PawFinders solo para reportar y encontrar mascotas que existen.',
        },
        {
          icon: 'telefono',
          title: 'Sin teléfonos a la vista',
          summary:
            'No los escribas en las publicaciones. Compártelos solo desde un aviso o un reclamo.',
        },
        {
          icon: 'prohibido',
          title: 'Sin cobrar por devolverlas',
          summary: 'Nunca pidas dinero para devolver una mascota.',
        },
      ]}
    />
  );
}
