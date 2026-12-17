import { SafeAreaProvider } from 'react-native-safe-area-context';

import LineBreakScreen from './src/screens/LineBreakScreen';

export default function App() {
  return (
    <SafeAreaProvider>
      <LineBreakScreen />
    </SafeAreaProvider>
  );
}
