// utils/cache.ts
import AsyncStorage from '@react-native-async-storage/async-storage';

export const CacheService = {
  // Guardar datos con expiración
  set: async (key: string, data: any, ttlMinutes: number = 60) => {
    try {
      const item = {
        data,
        timestamp: Date.now(),
        ttl: ttlMinutes * 60 * 1000
      };
      await AsyncStorage.setItem(`cache_${key}`, JSON.stringify(item));
    } catch (error) {
      console.error('Error guardando en caché:', error);
    }
  },
  
  // Obtener datos del caché
  get: async (key: string) => {
    try {
      const itemStr = await AsyncStorage.getItem(`cache_${key}`);
      if (!itemStr) return null;
      
      const item = JSON.parse(itemStr);
      const now = Date.now();
      
      // Verificar si ha expirado
      if (now > item.timestamp + item.ttl) {
        await AsyncStorage.removeItem(`cache_${key}`);
        return null;
      }
      
      return item.data;
    } catch (error) {
      console.error('Error obteniendo de caché:', error);
      return null;
    }
  },
  
  // Invalidar caché específico
  invalidate: async (key: string) => {
    try {
      await AsyncStorage.removeItem(`cache_${key}`);
    } catch (error) {
      console.error('Error invalidando caché:', error);
    }
  },
  
  // Invalidar múltiples cachés
  invalidateMultiple: async (keys: string[]) => {
    try {
      await Promise.all(keys.map(key => AsyncStorage.removeItem(`cache_${key}`)));
    } catch (error) {
      console.error('Error invalidando múltiples cachés:', error);
    }
  }
};