/**
 * App entry (package.json "main"). Same as `expo-router/entry`, plus the Android home-screen widget task
 * (PLAN.md §3.18): Android starts this bundle headless — without rendering the app — when a widget is added,
 * resized or due for its periodic update, so the handler has to be registered here, outside any component.
 */
import 'intl-pluralrules';
import 'expo-router/entry';

import { Platform } from 'react-native';
import { registerWidgetTaskHandler } from 'react-native-android-widget';

import { widgetTaskHandler } from './src/features/widget/taskHandler';

if (Platform.OS === 'android') registerWidgetTaskHandler(widgetTaskHandler);
