import { useRouter } from 'expo-router';
import { AlertTriangle, Eye, EyeClosed, UserPlus, X } from 'lucide-react-native';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  Animated,
  Easing,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { Almacenamiento } from '../utils/almacenamiento';

export default function PantallaLogin() {
  const router = useRouter();
  const { control, handleSubmit } = useForm();
  const [mostrarContraseña, setMostrarContraseña] = useState(false);
  const [animacionDesvanecer] = useState(new Animated.Value(0));
  const [animacionDeslizar] = useState(new Animated.Value(50));
  const [mostrarModalRegistro, setMostrarModalRegistro] = useState(false);
  const [mostrarModalError, setMostrarModalError] = useState(false);
  const [mensajeError, setMensajeError] = useState('');
  const [escalaModal] = useState(new Animated.Value(0));

  React.useEffect(() => {
    Animated.parallel([
      Animated.timing(animacionDesvanecer, {
        toValue: 1,
        duration: 1000,
        useNativeDriver: true,
      }),
      Animated.timing(animacionDeslizar, {
        toValue: 0,
        duration: 800,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const animarModal = () => {
    escalaModal.setValue(0);
    Animated.spring(escalaModal, {
      toValue: 1,
      tension: 50,
      friction: 7,
      useNativeDriver: true,
    }).start();
  };

  const manejarLogin = (datos: any) => {
    console.log('Datos de login:', datos);
    
    // Verificar si el usuario existe
    const usuarioExistente = Almacenamiento.obtenerUsuarioPorEmail(datos.email);
    
    if (!usuarioExistente) {
      // Mostrar modal elegante para registrar
      setMensajeError('No tienes una cuenta registrada');
      setMostrarModalRegistro(true);
      animarModal();
      return;
    }
    
    // Validar credenciales
    const usuario = Almacenamiento.verificarCredenciales(datos.email, datos.password);
    
    if (usuario) {
      Almacenamiento.guardarUsuarioActual(usuario);
      router.push('/principal');
    } else {
      setMensajeError('Contraseña incorrecta');
      setMostrarModalError(true);
      animarModal();
    }
  };

  const irARegistro = () => {
    setMostrarModalRegistro(false);
    router.push('/registro');
  };

  const cerrarModalError = () => {
    setMostrarModalError(false);
  };

  return (
    <ScrollView style={styles.contenedor} contentContainerStyle={styles.contenedorContenido}>
      <View style={styles.fondo} />
      
      <Animated.View 
        style={[
          styles.contenido,
          {
            opacity: animacionDesvanecer,
            transform: [{ translateY: animacionDeslizar }]
          }
        ]}
      >
        
        <View style={styles.encabezado}>
          <View style={styles.contenedorLogo}>
            <Image 
              source={require('../assets/images/logopucecar.png')}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>
          <Text style={styles.textoBienvenida}>Bienvenido de vuelta</Text>
        </View>

        <View style={styles.tarjetaFormulario}>
          <Text style={styles.tituloFormulario}>Iniciar Sesión</Text>
          
          <Controller
            control={control}
            name="email"
            rules={{
              required: 'El correo es requerido',
              pattern: {
                value: /^[a-zA-Z]+@puce\.edu\.ec$/,
                message: 'Solo correos @puce.edu.ec sin números'
              }
            }}
            render={({ field: { onChange, value }, fieldState: { error } }) => (
              <View style={styles.contenedorInput}>
                <Text style={styles.etiquetaInput}>Correo Institucional</Text>
                <TextInput
                  style={[styles.input, error && styles.inputError]}
                  placeholder="usuario@puce.edu.ec"
                  placeholderTextColor="#90A4AE"
                  value={value}
                  onChangeText={onChange}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
                {error && <Text style={styles.textoError}>{error.message}</Text>}
              </View>
            )}
          />

          <Controller
            control={control}
            name="password"
            rules={{ required: 'La contraseña es requerida' }}
            render={({ field: { onChange, value }, fieldState: { error } }) => (
              <View style={styles.contenedorInput}>
                <Text style={styles.etiquetaInput}>Contraseña</Text>
                <View style={styles.contenedorContraseña}>
                  <TextInput
                    style={[styles.input, styles.inputContraseña, error && styles.inputError]}
                    placeholder="••••••••"
                    placeholderTextColor="#90A4AE"
                    value={value}
                    onChangeText={onChange}
                    secureTextEntry={!mostrarContraseña}
                  />
                  <TouchableOpacity 
                    style={styles.botonOjo}
                    onPress={() => setMostrarContraseña(!mostrarContraseña)}
                  >
                    {mostrarContraseña ? (
                      <Eye color="#bdbdbd" strokeWidth={1.5} /> 
                    ) : (
                      <EyeClosed color="#bdbdbd" strokeWidth={1.5} />   
                    )}
                  </TouchableOpacity>
                </View>
                {error && <Text style={styles.textoError}>{error.message}</Text>}
              </View>
            )}
          />

          <TouchableOpacity 
            style={styles.botonLogin}
            onPress={handleSubmit(manejarLogin)}
            activeOpacity={0.9}
          >
            <Text style={styles.textoBotonLogin}>Ingresar</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.enlaceRegistro}
            onPress={() => router.push('/registro')}
          >
            <Text style={styles.textoEnlaceRegistro}>
              ¿No tienes cuenta?{' '}
              <Text style={styles.textoEnlaceRegistroNegrita}>
                Crear cuenta
              </Text>
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.piePagina}>
          <Text style={styles.textoPiePagina}>Sistema de Gestión Vehicular</Text>
        </View>
      </Animated.View>

      {/* Modal Elegante - Registrar Cuenta */}
      <Modal
        visible={mostrarModalRegistro}
        transparent={true}
        animationType="fade"
      >
        <View style={styles.overlayModal}>
          <Animated.View 
            style={[
              styles.modalElegante,
              {
                transform: [{ scale: escalaModal }]
              }
            ]}
          >
            <TouchableOpacity 
              style={styles.botonCerrarModal}
              onPress={() => setMostrarModalRegistro(false)}
            >
              <X size={24} color="#90A4AE" />
            </TouchableOpacity>

            <View style={styles.contenedorIconoModal}>
              <UserPlus size={48} color="#00B0FF" />
            </View>

            <Text style={styles.tituloModal}>¡Únete a PUCE CAR!</Text>
            
            <Text style={styles.mensajeModal}>
              {mensajeError}. ¿Te gustaría crear una cuenta ahora?
            </Text>

            <Text style={styles.descripcionModal}>
              Regístrate en segundos y comienza a disfrutar de viajes compartidos con la comunidad PUCE
            </Text>

            <View style={styles.contenedorBotonesModal}>
              <TouchableOpacity 
                style={styles.botonSecundarioModal}
                onPress={() => setMostrarModalRegistro(false)}
              >
                <Text style={styles.textoBotonSecundario}>Quizás luego</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.botonPrincipalModal}
                onPress={irARegistro}
              >
                <Text style={styles.textoBotonPrincipal}>Crear Cuenta</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </View>
      </Modal>

      {/* Modal Elegante - Error */}
      <Modal
        visible={mostrarModalError}
        transparent={true}
        animationType="fade"
      >
        <View style={styles.overlayModal}>
          <Animated.View 
            style={[
              styles.modalElegante,
              {
                transform: [{ scale: escalaModal }]
              }
            ]}
          >
            <TouchableOpacity 
              style={styles.botonCerrarModal}
              onPress={cerrarModalError}
            >
              <X size={24} color="#90A4AE" />
            </TouchableOpacity>

            <View style={[styles.contenedorIconoModal, styles.contenedorIconoError]}>
              <AlertTriangle size={32} color="#FF5252" />
            </View>

            <Text style={styles.tituloModal}>Error de Acceso</Text>
            
            <Text style={styles.mensajeModal}>
              {mensajeError}
            </Text>

            <Text style={styles.descripcionModal}>
              Por favor verifica tus credenciales e intenta nuevamente
            </Text>

            <TouchableOpacity 
              style={styles.botonPrincipalModalEntendido}
              onPress={cerrarModalError}
            >
              <Text style={styles.textoBotonEntendido}>Entendido</Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    flex: 1,
    backgroundColor: '#000000ff',
  },
  contenedorContenido: {
    flexGrow: 1,
  },
  fondo: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#000000ff',
  },
  contenido: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 40,
  },
  encabezado: {
    alignItems: 'center',
    marginBottom: 15,
  },
  contenedorLogo: {
    alignItems: 'center',
    marginBottom: 0,
  },
  logo: {
    width: 160,
    height: 160,
  },
  textoBienvenida: {
    fontSize: 18,
    color: '#90A4AE',
    letterSpacing: 1,
  },
  tarjetaFormulario: {
    backgroundColor: '#1A1A1A',
    borderRadius: 24,
    padding: 32,
    shadowColor: '#00B0FF',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 8,
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  tituloFormulario: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 32,
    letterSpacing: 1,
  },
  contenedorInput: {
    marginBottom: 24,
  },
  etiquetaInput: {
    fontSize: 14,
    fontWeight: '600',
    color: '#00B0FF',
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  input: {
    backgroundColor: '#2A2A2A',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#37474F',
    fontSize: 16,
    color: '#FFFFFF',
  },
  inputError: {
    borderColor: '#FF5252',
  },
  contenedorContraseña: {
    position: 'relative',
  },
  inputContraseña: {
    paddingRight: 50,
  },
  botonOjo: {
    position: 'absolute',
    right: 16,
    top: 16,
    padding: 4,
  },
  textoError: {
    color: '#FF5252',
    fontSize: 12,
    marginTop: 6,
    fontWeight: '500',
  },
  botonLogin: {
    backgroundColor: '#00B0FF',
    padding: 11,
    borderRadius: 20,
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 24,
    shadowColor: '#00B0FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 6,
  },
  textoBotonLogin: {
    color: '#ffffffff',
    fontSize: 18,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
 enlaceRegistro: {
  alignItems: 'center',     
  justifyContent: 'center', 
  paddingVertical: 10,
},
textoEnlaceRegistro: {
  color: '#90A4AE',
  fontSize: 16,
  textAlign: 'center',    
},
textoEnlaceRegistroNegrita: {
  color: '#00B0FF',
  fontWeight: 'bold',
},
piePagina: {
  alignItems: 'center',
  marginTop: 40,
},

textoPiePagina: {
  color: '#546E7A',
  fontSize: 14,
  letterSpacing: 0.5,
},


overlayModal: {
  flex: 1,
  backgroundColor: 'rgba(0, 0, 0, 0.8)',
  justifyContent: 'center',
  alignItems: 'center',
  padding: 24,
},
modalElegante: {
  backgroundColor: '#1A1A1A',
  borderRadius: 24,
  padding: 32,
  alignItems: 'center',
  borderWidth: 1,
  borderColor: '#00B0FF',
  shadowColor: '#00B0FF',
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.3,
  shadowRadius: 24,
  elevation: 12,
  width: '100%',
  maxWidth: 380,
  position: 'relative',
},
botonCerrarModal: {
  position: 'absolute',
  top: 16,
  right: 16,
  padding: 8,
  zIndex: 1,
},
contenedorIconoModal: {
  width: 80,
  height: 80,
  borderRadius: 40,
  backgroundColor: 'rgba(0, 176, 255, 0.1)',
  justifyContent: 'center',
  alignItems: 'center',
  marginBottom: 20,
},
contenedorIconoError: {
  backgroundColor: 'rgba(255, 82, 82, 0.1)',
},
iconoError: {
  fontSize: 32,
},
tituloModal: {
  fontSize: 24,
  fontWeight: 'bold',
  color: '#FFFFFF',
  textAlign: 'center',
  marginBottom: 12,
  letterSpacing: 1,
},

mensajeModal: {
  fontSize: 16,
  color: '#FFFFFF',
  textAlign: 'center',
  marginBottom: 8,
  lineHeight: 22,
  fontWeight: '600',
},
descripcionModal: {
  fontSize: 14,
  color: '#90A4AE',
  textAlign: 'center',
  marginBottom: 24,
  lineHeight: 20,
},
contenedorBotonesModal: {
  flexDirection: 'row',
  gap: 12,
  width: '100%',
},
botonPrincipalModal: {
  flex: 1,
  backgroundColor: '#00B0FF',
  padding: 16,
  borderRadius: 12,
  alignItems: 'center',
  justifyContent: 'center'
},

botonPrincipalModalEntendido: {

  backgroundColor: '#00B0FF',
  padding: 16,
  borderRadius: 12,
  alignItems: 'center',
},
botonSecundarioModal: {
  flex: 1,
  backgroundColor: '#2A2A2A',
  padding: 16,
  borderRadius: 12,
  alignItems: 'center',
  borderWidth: 1,
  borderColor: '#37474F',
},

textoBotonPrincipal: {
  color: '#000000',
  fontSize: 16,
  fontWeight: 'bold',
  alignItems: 'center',
  textAlign: 'center',
},

textoBotonSecundario: {
  color: '#90A4AE',
  fontSize: 16,
  fontWeight: '600',
  alignItems: 'center',
  textAlign: 'center',
},

textoBotonEntendido: {
  color: '#ffffffff',  
  fontSize: 16,
  fontWeight: 'bold',
},

});