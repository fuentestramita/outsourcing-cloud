import { useId } from 'react';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import { Campo } from './Campo';
import styles from './form.module.css';

interface CampoArchivoProps<T extends FieldValues> {
  control: Control<T>;
  name: Path<T>;
  label: string;
  required?: boolean;
  help?: string;
  /** File types the browser offers, e.g. ".xls,.xlsx". */
  accept?: string;
}

/** File field connected to React Hook Form; its value is the chosen File or null. */
export function CampoArchivo<T extends FieldValues>({
  control,
  name,
  label,
  required,
  help,
  accept,
}: CampoArchivoProps<T>) {
  const id = `${useId()}-${name}`;

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Campo
          id={id}
          label={label}
          required={required ?? false}
          error={fieldState.error?.message}
          {...(help ? { help } : {})}
        >
          {(aria) => (
            <input
              {...aria}
              ref={field.ref}
              name={field.name}
              type="file"
              className={styles.archivo}
              {...(accept ? { accept } : {})}
              onBlur={field.onBlur}
              onChange={(event) => {
                field.onChange(event.target.files?.[0] ?? null);
              }}
            />
          )}
        </Campo>
      )}
    />
  );
}
