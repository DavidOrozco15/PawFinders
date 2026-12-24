import { Linking } from 'react-native';

import { UserError } from './saving';
import { formatPhone } from './validation';

/** PER-05: abre el teléfono con un número de emergencia, que no lleva indicativo. */
export async function callShortNumber(number: string) {
  try {
    await Linking.openURL(`tel:${number}`);
  } catch {
    throw new UserError(`No pudimos abrir el teléfono. Marca el ${number}.`);
  }
}

/** Abre el teléfono con el número listo para llamar. */
export async function callPhone(phone: string) {
  try {
    await Linking.openURL(`tel:+57${phone}`);
  } catch {
    throw new UserError(`No pudimos abrir el teléfono. Marca el ${formatPhone(phone)}.`);
  }
}
