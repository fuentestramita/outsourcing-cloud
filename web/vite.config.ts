import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: true,
      // In development the web calls /api on its own origin and Vite forwards it to the API.
      proxy: { '/api': { target: env.VITE_DEV_API_TARGET ?? 'http://localhost:3000' } },
    },
    build: {
      sourcemap: true,
      rolldownOptions: {
        output: {
          // Vendor code in its own long-cached files, separate from the app's code.
          codeSplitting: {
            groups: [
              {
                name: 'react',
                test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/,
              },
              // Ant Design is not grouped: each lazy screen loads only the components it uses.
              { name: 'vendor', test: /node_modules[\\/](?!antd|@ant-design|@rc-component|rc-)/ },
            ],
          },
        },
      },
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['src/test/setup.ts'],
      css: false,
      // The product forms type into dozens of fields: under full parallel load they pass 5 s.
      testTimeout: 15_000,
    },
  };
});
