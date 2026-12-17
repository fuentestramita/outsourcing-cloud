import { CalendarOutlined } from '@ant-design/icons';
import { Button, Calendar, Input, Popover, type InputRef } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import { esFechaValida, formatearFecha } from '../../lib/fecha';
import { Campo } from './Campo';
import styles from './campo-fecha.module.css';
import readOnlyStyles from './form-read-only.module.css';

const FORMATO = 'DD/MM/YYYY';

/** Day shown when the calendar opens: the typed date if it is valid, otherwise today. */
function fechaInicial(valor: string): Dayjs {
  if (!esFechaValida(valor)) return dayjs();
  return dayjs(`${valor.slice(6, 10)}-${valor.slice(3, 5)}-${valor.slice(0, 2)}`);
}

interface CampoFechaProps<T extends FieldValues> {
  control: Control<T>;
  name: Path<T>;
  label: string;
  required?: boolean;
  help?: string;
  autoFocus?: boolean;
  readOnly?: boolean;
}

/**
 * Date field (dd/mm/aaaa, the format the stored procedures expect). It is typed with a mask, and
 * a calendar button, or Alt+Down, opens a calendar as help. The value is always the text
 * dd/mm/aaaa. Focus stays in the text box, so Enter, Esc and the screen shortcuts keep working.
 */
export function CampoFecha<T extends FieldValues>({
  control,
  name,
  label,
  required,
  help,
  autoFocus,
  readOnly,
}: CampoFechaProps<T>) {
  const id = `${useId()}-${name}`;
  const inputRef = useRef<InputRef | null>(null);
  const botonRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [abierto, setAbierto] = useState(false);

  // A click outside the calendar and its button closes it.
  useEffect(() => {
    if (!abierto) return;
    function onMouseDown(event: MouseEvent) {
      const target = event.target instanceof Node ? event.target : null;
      if (panelRef.current?.contains(target) || botonRef.current?.contains(target)) return;
      // Ant Design draws the year and month lists of the calendar outside the panel.
      if (target instanceof Element && target.closest('.ant-select-dropdown')) return;
      setAbierto(false);
    }
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [abierto]);

  function cerrar() {
    setAbierto(false);
    inputRef.current?.focus();
  }

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const valor = typeof field.value === 'string' ? field.value : '';
        const elegir = (fecha: Dayjs) => {
          field.onChange(fecha.format(FORMATO));
          cerrar();
        };
        const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
          if (readOnly) return;
          if (event.altKey && event.key === 'ArrowDown') {
            event.preventDefault();
            setAbierto(true);
          } else if (abierto && event.key === 'Escape') {
            event.preventDefault();
            cerrar();
          }
        };

        const calendario = (
          <div
            ref={panelRef}
            role="dialog"
            aria-label={`Calendario de ${label}`}
            className={styles.calendario}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                cerrar();
              }
            }}
          >
            <Calendar
              fullscreen={false}
              defaultValue={fechaInicial(valor)}
              onSelect={(fecha, { source }) => {
                if (source === 'date') elegir(fecha);
              }}
            />
            <div className={styles.pie}>
              <Button
                size="small"
                onClick={() => {
                  elegir(dayjs());
                }}
              >
                Hoy
              </Button>
            </div>
          </div>
        );

        return (
          <Campo
            id={id}
            label={label}
            required={required ?? false}
            error={fieldState.error?.message}
            {...(help ? { help } : {})}
          >
            {(aria) => (
              <Input
                {...aria}
                ref={(elemento) => {
                  inputRef.current = elemento;
                  field.ref(elemento);
                }}
                name={field.name}
                value={valor}
                onChange={(event) => {
                  field.onChange(formatearFecha(event.target.value));
                }}
                onBlur={field.onBlur}
                onKeyDown={onKeyDown}
                maxLength={10}
                autoComplete="off"
                autoFocus={autoFocus}
                readOnly={readOnly}
                className={`${styles.campo} ${readOnly ? readOnlyStyles.soloLectura : ''}`}
                placeholder="dd/mm/aaaa"
                status={fieldState.error ? 'error' : undefined}
                aria-haspopup={readOnly ? undefined : 'dialog'}
                aria-expanded={readOnly ? undefined : abierto}
                aria-keyshortcuts={readOnly ? undefined : 'Alt+ArrowDown'}
                suffix={
                  readOnly ? undefined : (
                    <Popover
                      open={abierto}
                      trigger={[]}
                      placement="bottomLeft"
                      arrow={false}
                      content={abierto ? calendario : null}
                    >
                      <Button
                        type="text"
                        size="small"
                        icon={<CalendarOutlined />}
                        aria-label={`Abrir calendario de ${label}`}
                        title="Calendario (Alt+↓)"
                        tabIndex={-1}
                        className={styles.boton}
                        ref={botonRef}
                        onMouseDown={(event) => {
                          // Keep the focus in the text box.
                          event.preventDefault();
                        }}
                        onClick={() => {
                          setAbierto((actual) => !actual);
                          inputRef.current?.focus();
                        }}
                      />
                    </Popover>
                  )
                }
              />
            )}
          </Campo>
        );
      }}
    />
  );
}
