import type { ThemeConfig } from 'antd';

/** Design values from CLAUDE.md §7.1. Change them here, never with CSS over .ant-* classes. */
export const colors = {
  pageBg: '#eef1f5',
  panelBg: '#ffffff',
  text: '#1b2430',
  textSecondary: '#5a6676',
  panelBorder: '#cfd6df',
  fieldBorder: '#9aa6b5',
  accent: '#1f5fbf',
  accentText: '#1f4f99',
  topBar: '#1f2a37',
  statusBar: '#dfe5ec',
  error: '#b42318',
  errorBg: '#fff7f6',
  tableHeader: '#f3f5f8',
} as const;

export const theme: ThemeConfig = {
  token: {
    fontFamily:
      "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
    fontSize: 13,
    fontSizeHeading1: 20,
    colorPrimary: colors.accent,
    colorLink: colors.accentText,
    colorText: colors.text,
    colorTextSecondary: colors.textSecondary,
    colorBorder: colors.fieldBorder,
    colorBorderSecondary: colors.panelBorder,
    colorBgLayout: colors.pageBg,
    colorBgContainer: colors.panelBg,
    colorError: colors.error,
    colorErrorBg: colors.errorBg,
    controlHeight: 30,
    borderRadius: 4,
    borderRadiusLG: 8,
    motionDurationFast: '0.05s',
    motionDurationMid: '0.1s',
    motionDurationSlow: '0.15s',
  },
  components: {
    Layout: { headerBg: colors.topBar, bodyBg: colors.pageBg },
    Table: { headerBg: colors.tableHeader, cellPaddingBlockSM: 4 },
    Menu: { horizontalItemSelectedColor: colors.accentText, itemHeight: 36 },
  },
};
