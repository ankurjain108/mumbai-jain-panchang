import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'in.jainseed.jainpanchang',
  appName: 'Jain Panchang',
  webDir: 'dist',
  backgroundColor: '#F8F6F0',
  ios: { contentInset: 'automatic', preferredContentMode: 'mobile', allowsLinkPreview: true },
  android: { allowMixedContent: false },
  plugins: { LocalNotifications: { smallIcon: 'ic_stat_jain_panchang', iconColor: '#D4A017' } }
};

export default config;
