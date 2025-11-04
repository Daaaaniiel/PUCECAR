import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Animated, Image, StyleSheet, Text, View } from 'react-native';

export default function PantallaInicio() {
  const router = useRouter();
  const animacionDesvanecer = useRef(new Animated.Value(0)).current;
  const animacionEscala = useRef(new Animated.Value(0.8)).current;
  const animacionProgreso = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(animacionDesvanecer, {
        toValue: 1,
        duration: 1200,
        useNativeDriver: true,
      }),
      Animated.spring(animacionEscala, {
        toValue: 1,
        tension: 20,
        friction: 7,
        useNativeDriver: true,
      }),
      Animated.timing(animacionProgreso, {
        toValue: 1,
        duration: 3000,
        useNativeDriver: true,
      }),
    ]).start();

    const temporizador = setTimeout(() => {
      router.push('/login');
    }, 3000);

    return () => clearTimeout(temporizador);
  }, []);

  return (
    <View style={styles.contenedor}>
      <Animated.View 
        style={[
          styles.contenido,
          {
            opacity: animacionDesvanecer,
            transform: [{ scale: animacionEscala }]
          }
        ]}
      >
        <Image 
          source={require('../assets/images/logopucecar.png')}
          style={styles.logo}
          resizeMode="contain"
        />
        <Text style={styles.subtitulo}>Sistema Vehicular</Text>
        <View style={styles.barraCarga}>
          <Animated.View 
            style={[
              styles.progresoCarga,
              {
                transform: [{
                  scaleX: animacionProgreso
                }]
              }
            ]} 
          />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    flex: 1,
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  contenido: {
    alignItems: 'center',
  },
  logo: {
    width: 200,  
    height: 200,   
    marginBottom: 20,
  },
  subtitulo: {
    fontSize: 18,
    color: '#90A4AE',
    letterSpacing: 2,
    marginBottom: 40,
  },
  barraCarga: {
    width: 200,
    height: 4,
    backgroundColor: '#2A2A2A',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progresoCarga: {
    height: '100%',
    backgroundColor: '#00B0FF',
    borderRadius: 2,
    width: '100%',
  },
});