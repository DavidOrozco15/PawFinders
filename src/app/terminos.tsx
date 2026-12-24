import { LegalScreen } from '@/components/legal-screen';

/** Provisional hasta que un abogado revise los términos. */
export default function TerminosScreen() {
  return (
    <LegalScreen
      sections={[
        {
          title: 'Este texto es un borrador',
          text: 'Los términos completos se publicarán antes de que la app salga a la tienda.',
        },
        {
          title: 'Mientras tanto',
          text: 'Usa PawFinders solo para reportar y encontrar mascotas reales, sin publicar teléfonos ni pedir dinero por devolverlas.',
        },
      ]}
    />
  );
}
