import { Checkbox } from 'antd';
import { useId } from 'react';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import type { Opcion } from './CampoSelect';
import styles from './form.module.css';

interface CampoCasillasProps<T extends FieldValues> {
  control: Control<T>;
  name: Path<T>;
  label: string;
  options: Opcion<string>[];
  help?: string;
}

/**
 * Several yes/no options under one label on the left (e.g. the days of a week). The value is the
 * list of checked option values. The label names the group (role="group"), and each box keeps
 * its own text.
 */
export function CampoCasillas<T extends FieldValues>({
  control,
  name,
  label,
  options,
  help,
}: CampoCasillasProps<T>) {
  const id = `${useId()}-${name}`;
  const labelId = `${id}-label`;
  const errorId = `${id}-error`;
  const helpId = `${id}-ayuda`;

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const error = fieldState.error?.message;
        const describedBy = [error ? errorId : undefined, help ? helpId : undefined]
          .filter(Boolean)
          .join(' ');
        return (
          <div className={styles.campo}>
            <span id={labelId} className={styles.label}>
              {label}
            </span>
            <div className={styles.control}>
              <Checkbox.Group<string>
                name={field.name}
                value={field.value}
                onChange={field.onChange}
              >
                <div
                  id={id}
                  role="group"
                  aria-labelledby={labelId}
                  aria-describedby={describedBy || undefined}
                  aria-invalid={error ? true : undefined}
                  className={styles.casillas}
                >
                  {options.map((opcion) => (
                    <Checkbox key={opcion.value} value={opcion.value}>
                      {opcion.label}
                    </Checkbox>
                  ))}
                </div>
              </Checkbox.Group>
              {error && (
                <div id={errorId} className={styles.error}>
                  {error}
                </div>
              )}
              {help && (
                <div id={helpId} className={styles.help}>
                  {help}
                </div>
              )}
            </div>
          </div>
        );
      }}
    />
  );
}
