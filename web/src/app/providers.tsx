import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { App as AntApp, ConfigProvider } from 'antd';
import esES from 'antd/locale/es_ES';
import dayjs from 'dayjs';
import 'dayjs/locale/es';
import type { ReactNode } from 'react';
import { StatusProvider } from '../shared/ui/status/StatusProvider';
import { theme } from './theme';

dayjs.locale('es');

export function Providers({ client, children }: { client: QueryClient; children: ReactNode }) {
  return (
    <ConfigProvider theme={theme} locale={esES}>
      <AntApp>
        <QueryClientProvider client={client}>
          <StatusProvider>{children}</StatusProvider>
        </QueryClientProvider>
      </AntApp>
    </ConfigProvider>
  );
}
