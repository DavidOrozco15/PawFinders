import type { IconName } from '@/components/icon';

export type PermissionPoint = { icon: IconName; title: string; text: string };

/** PRI-02: lo que la persona lee y acepta. `label` es la frase con la que autoriza. */
export type Permission = { label: string; points: readonly PermissionPoint[] };

/** Texto que se guarda como prueba: todo lo que la pantalla mostró. Las reglas aceptan 1000 letras. */
export const getPermissionText = ({ label, points }: Permission) =>
  [label, ...points.map(({ title, text }) => `${title}: ${text}`)].join('\n');
