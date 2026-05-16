import React from 'react';
import { StatusBar, LogBox } from 'react-native';
import RootNavigator from './navigation/RootNavigator';

// Suppress known warnings in dev
LogBox.ignoreLogs(['ViewPropTypes']);

export default function App() {
  return (
    <>
      <StatusBar hidden />
      <RootNavigator />
    </>
  );
}
