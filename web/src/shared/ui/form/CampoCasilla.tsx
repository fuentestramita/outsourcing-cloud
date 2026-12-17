import { Checkbox } from 'antd';
import { useId } from 'react';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import { Campo } from './Campo';

interface CampoCasillaProps<T extends FieldValues> {
  control: Control<T>;
  name: Path<T>;
  label: string;
  /** Text next to the box (e.g. "Entrega efectuada"); the label stays on the left. */
  texto?: string;
  help?: string;
  /** A checkbox cannot be readOnly: it keeps its value and announces aria-readonly. */
  readOnly?: boolean;
}

/** Yes/no field connected to React Hook Form, with the label on the left like every field. */
export function CampoCasilla<T extends FieldValues>({
  control,
  name,
  label,
  texto,
  help,
  readOnly = false,
}: CampoCasillaProps<T>) {
  const id = `${useId()}-${name}`;

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Campo id={id} label={label} error={fieldState.error?.message} {...(help ? { help } : {})}>
          {(aria) => (
            <Checkbox
              {...aria}
              ref={field.ref}
              name={field.name}
              checked={field.value === true}
              onChange={(event) => {
                if (!readOnly) field.onChange(event.target.checked);
              }}
              onBlur={field.onBlur}
              aria-readonly={readOnly || undefined}
              style={{ minHeight: 30, alignItems: 'center' }}
            >
              {texto}
            </Checkbox>
          )}
        </Campo>
      )}
    />
  );
}
