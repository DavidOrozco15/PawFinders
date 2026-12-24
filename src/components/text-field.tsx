import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { FieldError } from '@/components/field-error';
import { Icon } from '@/components/icon';
import { colors, fonts, radius } from '@/constants/theme';

type TextFieldProps = Omit<TextInputProps, 'style' | 'secureTextEntry'> & {
  label: string;
  error?: string | null;
  hint?: string;
  /** Oculta el texto y agrega el botón para mostrarlo. */
  password?: boolean;
};

export function TextField({ label, error, hint, password = false, ...props }: TextFieldProps) {
  const [visible, setVisible] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View>
        <TextInput
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          autoCapitalize="none"
          autoCorrect={false}
          {...props}
          placeholderTextColor={colors.textoGuia}
          secureTextEntry={password && !visible}
          style={[
            styles.input,
            props.multiline && styles.inputMultiline,
            props.editable === false && styles.inputLocked,
            password && styles.inputPassword,
            error ? styles.inputError : null,
          ]}
        />
        {password ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            onPress={() => setVisible(!visible)}
            style={styles.toggle}>
            <Icon name="ojo" color={visible ? colors.verde : colors.tinta} />
          </Pressable>
        ) : null}
      </View>
      {error ? <FieldError>{error}</FieldError> : null}
      {hint && !error ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export function EmailField(props: Omit<TextFieldProps, 'label' | 'password'>) {
  return (
    <TextField
      {...props}
      label="Correo electrónico"
      placeholder="nombre@correo.com"
      keyboardType="email-address"
      autoComplete="email"
      textContentType="emailAddress"
    />
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontFamily: fonts.textoFuerte, fontSize: 15, color: colors.tinta },
  input: {
    minHeight: 56,
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderColor: colors.bordeCampo,
    borderRadius: radius.boton,
    backgroundColor: colors.blanco,
    fontFamily: fonts.textoSemi,
    fontSize: 16,
    color: colors.tinta,
  },
  inputMultiline: { minHeight: 92, paddingVertical: 14, textAlignVertical: 'top' },
  inputLocked: { backgroundColor: colors.hueso, color: colors.tintaSuave },
  inputPassword: { paddingRight: 56 },
  inputError: { borderWidth: 2, borderColor: colors.error },
  toggle: {
    position: 'absolute',
    right: 4,
    top: 4,
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hint: { fontFamily: fonts.texto, fontSize: 14, lineHeight: 19, color: colors.tintaSuave },
});
