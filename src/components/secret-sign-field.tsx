import { TextField } from '@/components/text-field';

type SecretSignFieldProps = {
  value: string;
  onChange: (value: string) => void;
  error: string | null;
};

/** PUB-08: seña para comprobar quién es la familia de una mascota encontrada. */
export function SecretSignField({ value, onChange, error }: SecretSignFieldProps) {
  return (
    <TextField
      label="Seña secreta"
      value={value}
      onChangeText={onChange}
      maxLength={300}
      multiline
      autoCapitalize="sentences"
      placeholder="Una mancha blanca en la pata de atrás"
      hint="Solo tú la ves. Algo que no se note en la foto, para comprobar quién es su familia."
      error={error}
    />
  );
}
