import { TextField } from '@/components/text-field';
import type { PersonalData } from '@/lib/personal-data';
import {
  cleanPhone,
  formatBirthDate,
  formatBirthInput,
  formatPhone,
  getBirthDateError,
  getNameError,
  getPhoneError,
  parseBirthDate,
} from '@/lib/validation';

/** Los datos como se escriben. La fecha va como `DD/MM/AAAA`. */
export type PersonalDraft = PersonalData;

export const emptyPersonal: PersonalDraft = { name: '', birthDate: '', phone: '' };

export const toPersonalDraft = ({ name, birthDate, phone }: PersonalData): PersonalDraft => ({
  name,
  birthDate: formatBirthDate(birthDate),
  phone: formatPhone(phone),
});

const getErrors = ({ name, birthDate, phone }: PersonalDraft) => ({
  name: getNameError(name),
  birthDate: getBirthDateError(birthDate),
  phone: phone.trim() ? getPhoneError(phone) : 'Escribe tu teléfono',
});

/** Datos listos para guardar, o `null` si hay algo por corregir. */
export function readPersonal(draft: PersonalDraft): PersonalData | null {
  const birthDate = parseBirthDate(draft.birthDate);
  if (!birthDate || Object.values(getErrors(draft)).some(Boolean)) return null;
  return { name: draft.name.trim(), birthDate, phone: cleanPhone(draft.phone) };
}

type PersonalFieldsProps = {
  value: PersonalDraft;
  onChange: (value: PersonalDraft) => void;
  showErrors: boolean;
};

/** CTA-02 y PER-01: nombre, fecha de nacimiento y teléfono. Los tres son obligatorios. */
export function PersonalFields({ value, onChange, showErrors }: PersonalFieldsProps) {
  const errors = showErrors ? getErrors(value) : null;
  return (
    <>
      <TextField
        label="Nombre"
        value={value.name}
        onChangeText={(name) => onChange({ ...value, name })}
        maxLength={60}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        placeholder="Ana Ruiz"
        error={errors?.name}
      />
      <TextField
        label="Fecha de nacimiento"
        value={value.birthDate}
        onChangeText={(birthDate) => onChange({ ...value, birthDate: formatBirthInput(birthDate) })}
        keyboardType="number-pad"
        autoComplete="birthdate-full"
        placeholder="Día/mes/año"
        error={errors?.birthDate}
        hint="Debes tener 18 años o más. Nadie más la ve."
      />
      <TextField
        label="Teléfono"
        value={value.phone}
        onChangeText={(phone) => onChange({ ...value, phone })}
        maxLength={20}
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
        placeholder="300 555 0142"
        error={errors?.phone}
        hint="No sale en tus publicaciones. Solo lo recibe la persona con quien tú lo compartas."
      />
    </>
  );
}
