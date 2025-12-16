import { Stack } from 'expo-router';

export default function RootLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="login" options={{ headerShown: false }} />
      <Stack.Screen name="registro" options={{ headerShown: false }} />
      <Stack.Screen name="principal" options={{ headerShown: false }} />
      <Stack.Screen name="registro-conductor" options={{ headerShown: false }} />
      <Stack.Screen name="crear-ruta" options={{ headerShown: false }} />

    </Stack>
  );
}