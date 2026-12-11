import { registerRootComponent } from 'expo';
import { registerWidgetTaskHandler } from 'react-native-android-widget';

import App from './App';
// Importé ici pour que la tâche de fond des boutons de notification soit définie même appli fermée
import './src/notifications';
import { widgetTaskHandler } from './src/widget';

registerRootComponent(App);
registerWidgetTaskHandler(widgetTaskHandler);
