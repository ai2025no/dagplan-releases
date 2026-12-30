import { registerRootComponent } from 'expo';
import { Platform } from 'react-native';
import App from './App';

registerRootComponent(App);
// Hjemskjerm-widgetene finnes bare på Android
if (Platform.OS === 'android') require('react-native-android-widget').registerWidgetTaskHandler(require('./src/widget/widgetTaskHandler').widgetTaskHandler);
