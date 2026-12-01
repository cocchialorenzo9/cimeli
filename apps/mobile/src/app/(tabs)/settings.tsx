import Constants from 'expo-constants';
import { useDb } from '../../db/DbContext';
import { deviceLanguageCode } from '../../i18n/device';
import { SettingsScreen } from '../../screens/SettingsScreen';

export default function SettingsTab() {
  return <SettingsScreen db={useDb()} deviceLanguage={deviceLanguageCode()} version={Constants.expoConfig?.version ?? '–'} />;
}
