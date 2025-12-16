// app/login.tsx
import { useRouter } from 'expo-router';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { AlertTriangle, Eye, EyeClosed, X } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  Animated,
  Dimensions,
  Easing,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View
} from 'react-native';
import { auth } from '../firebase/db';
import { Almacenamiento } from '../utils/almacenamiento';
import { fetchSignInMethodsForEmail } from "firebase/auth";


const { height: screenHeight } = Dimensions.get('window');



export default function PantallaLogin() {
  const router = useRouter();
  const { control, handleSubmit, formState: { isValid, isSubmitting } } = useForm({ mode: 'onChange' });
  const [mostrarContraseña, setMostrarContraseña] = useState(false);
  const [animacionDesvanecer] = useState(new Animated.Value(0));
  const [animacionDeslizar] = useState(new Animated.Value(50));
  const [mostrarModalRegistro, setMostrarModalRegistro] = useState(false);
  const [mostrarModalError, setMostrarModalError] = useState(false);
  const [mensajeError, setMensajeError] = useState('');
  const [escalaModal] = useState(new Animated.Value(0));
  const [contenidoDesplazado] = useState(new Animated.Value(0));
  const [tecladoVisible, setTecladoVisible] = useState(false);
  const [escalaLogo] = useState(new Animated.Value(1));
  const [opacidadHeader] = useState(new Animated.Value(1));
  const [brilloBoton] = useState(new Animated.Value(0));
  const [animacionPuntos] = useState(new Animated.Value(0));
  const [indicePunto, setIndicePunto] = useState(0);
  

  useEffect(() => {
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

    let animacionPuntosLoop: Animated.CompositeAnimation | null = null;
    
    if (isSubmitting) {
      animacionPuntosLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(animacionPuntos, {
            toValue: 1,
            duration: 400,
            useNativeDriver: true,
          }),
          Animated.timing(animacionPuntos, {
            toValue: 2,
            duration: 400,
            useNativeDriver: true,
          }),
          Animated.timing(animacionPuntos, {
            toValue: 3,
            duration: 400,
            useNativeDriver: true,
          }),
          Animated.timing(animacionPuntos, {
            toValue: 0,
            duration: 400,
            useNativeDriver: true,
          }),
        ])
      );
      animacionPuntosLoop.start();
    } else {
      // Detener animación y resetear cuando isSubmitting es false
      animacionPuntos.setValue(0);
    }

    const keyboardDidShow = Keyboard.addListener('keyboardDidShow', (e) => {
      setTecladoVisible(true);
      const keyboardHeight = (e as any).endCoordinates?.height || 300;
      const desplazamiento = -Math.min(keyboardHeight * 0.6, 150);

      Animated.parallel([
        Animated.timing(contenidoDesplazado, {
          toValue: desplazamiento,
          duration: 300,
          useNativeDriver: true,
          easing: Easing.out(Easing.cubic),
        }),
        Animated.timing(escalaLogo, {
          toValue: 0.8,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(opacidadHeader, {
          toValue: 0.9,
          duration: 300,
          useNativeDriver: true,
        })
      ]).start();
    });

    const keyboardDidHide = Keyboard.addListener('keyboardDidHide', () => {
      setTecladoVisible(false);
      Animated.parallel([
        Animated.timing(contenidoDesplazado, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
          easing: Easing.out(Easing.cubic),
        }),
        Animated.timing(escalaLogo, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(opacidadHeader, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        })
      ]).start();
    });

    return () => {
      keyboardDidShow.remove();
      keyboardDidHide.remove();
      // Limpiar animación de puntos al desmontar
      if (animacionPuntosLoop) {
        animacionPuntosLoop.stop();
      }
    };
  }, [isSubmitting]);

    const PuntosAnimados = () => {
    const puntos = [0, 1, 2];
    
    return (
      <View style={styles.contenedorPuntos}>
        {puntos.map((index) => (
          <Animated.View
            key={index}
            style={[
              styles.punto,
              {
                opacity: animacionPuntos.interpolate({
                  inputRange: [0, 1, 2, 3],
                  outputRange: 
                    index === indicePunto ? [0.3, 1, 0.3, 0.3] :
                    index === (indicePunto + 1) % 3 ? [0.3, 0.3, 1, 0.3] :
                    [1, 0.3, 0.3, 0.3]
                }),
                transform: [
                  {
                    scale: animacionPuntos.interpolate({
                      inputRange: [0, 1, 2, 3],
                      outputRange: 
                        index === indicePunto ? [0.8, 1.2, 0.8, 0.8] :
                        index === (indicePunto + 1) % 3 ? [0.8, 0.8, 1.2, 0.8] :
                        [1, 0.8, 0.8, 0.8]
                    })
                  }
                ]
              }
            ]}
          />
        ))}
      </View>
    );
  };
  const animarBrilloBoton = () => {
    Animated.sequence([
      Animated.timing(brilloBoton, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.timing(brilloBoton, {
        toValue: 0,
        duration: 500,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const animarModal = () => {
    escalaModal.setValue(0);
    Animated.spring(escalaModal, {
      toValue: 1,
      tension: 50,
      friction: 7,
      useNativeDriver: true,
    }).start();
  };

  const brilloInterpolado = brilloBoton.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '8deg']
  });

  // Manejo de login
  const manejarLogin = async (datos: any) => {
    try {
<<<<<<< HEAD
      const email = (datos.email ?? '').trim().toLowerCase();
=======
      const email = (datos.email ?? '').trim();
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
      const password = (datos.password ?? '').trim();

      if (!email.endsWith('@puce.edu.ec')) {
        setMensajeError('Solo se permiten correos institucionales @puce.edu.ec');
        setMostrarModalError(true);
        animarModal();
        return;
      }

      Keyboard.dismiss();
      animarBrilloBoton();

<<<<<<< HEAD
      // 🔍 PASO 1: Buscar el usuario en Firebase Realtime Database
      console.log("🔍 Buscando usuario en Firebase DB (nodo 'usuarios')...");
      
      let usuarioEnDB = null;
      try {
        // Obtener todos los usuarios desde Firebase Realtime DB
        const todosUsuarios = await Almacenamiento.obtenerTodosUsuarios();
        
        // Buscar por email (asegurando comparación en minúsculas)
        usuarioEnDB = todosUsuarios.find((u: any) => {
          const userEmail = (u.email || '').toString().toLowerCase().trim();
          return userEmail === email;
        });
        
        if (usuarioEnDB) {
          console.log("✅ Usuario encontrado en Firebase DB:", {
            id: usuarioEnDB.id,
            email: usuarioEnDB.email,
            nombre: usuarioEnDB.nombre,
            apellido: usuarioEnDB.apellido
          });
        } else {
          console.log("❌ Usuario NO encontrado en Firebase DB");
          // Log para debugging: mostrar qué usuarios hay en la DB
          console.log("👥 Usuarios en la DB:", todosUsuarios.map((u: any) => ({
            id: u.id,
            email: u.email
          })));
        }
      } catch (dbError) {
        console.error("🚨 Error accediendo a Firebase DB:", dbError);
        // Continuamos con Firebase Auth
      }

      // 🔐 PASO 2: Intentar login con Firebase Auth
      console.log("🔐 Intentando login con Firebase Auth...");
      
      try {
        const credencial = await signInWithEmailAndPassword(auth, email, password);
        const usuario = credencial.user;

        console.log("✅ Login exitoso en Firebase Auth");
        console.log("📋 Datos Firebase Auth:", {
          uid: usuario.uid,
          email: usuario.email,
          emailVerified: usuario.emailVerified
        });

        // Verificar email (opcional) - si no está verificado, cerrar sesión y mostrar error
        if (!usuario.emailVerified) {
          await auth.signOut();
          setMensajeError('Por favor, verifica tu correo electrónico antes de iniciar sesión.');
=======
      // Intentar login DIRECTO
      const loginPromise = signInWithEmailAndPassword(auth, email, password);
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Timeout')), 8000)
      );

      const credencial = await Promise.race([loginPromise, timeoutPromise]) as any;
      const usuario = credencial.user;

      if (!usuario.emailVerified) {
        auth.signOut().catch(() => {});
        setMensajeError('Debes verificar tu correo antes de iniciar sesión.');
        setMostrarModalError(true);
        animarModal();
        return;
      }

      router.replace('/principal');

      Almacenamiento.guardarUsuarioActual({
        uid: usuario.uid,
        email: usuario.email ?? '',
        nombre: '',
        apellido: '',
      }).catch(() => {});
      } catch (err: any) {
        console.log("ERROR:", err.code);

        // Caso unificado: correo no existe o contraseña incorrecta
        if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password') {
          setMensajeError('Credenciales inválidas.');
          setMostrarModalError(true);
          animarModal();
          return;
        }

        if (err.code === 'auth/user-not-found') {
          setMensajeError('Credenciales inválidas.');
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
          setMostrarModalError(true);
          animarModal();
          return;
        }

<<<<<<< HEAD
        // 🎉 Login exitoso - Redirigir
        console.log("🚀 Redirigiendo a pantalla principal...");
        
        // Guardar sesión con los datos del usuario
        // Usamos los datos del usuario en DB si existen, o mínimos de Firebase Auth
        const usuarioParaGuardar = {
          uid: usuario.uid,
          email: usuario.email ?? '',
          nombre: usuarioEnDB?.nombre || '',
          apellido: usuarioEnDB?.apellido || '',
        };

        // Si hay datos adicionales del usuario en DB, los incluimos
        if (usuarioEnDB) {
          // Mantener otros campos importantes del usuario
          Object.assign(usuarioParaGuardar, {
            telefono: usuarioEnDB.telefono,
            fotoPerfil: usuarioEnDB.fotoPerfil,
            esConductor: usuarioEnDB.esConductor,
            rol: usuarioEnDB.rol,
          });
        }

        await Almacenamiento.guardarUsuarioActual(usuarioParaGuardar);

        // Redirigir
        router.replace('/principal');

      } catch (error: any) {
        console.log("🔴 ERROR Firebase Auth:", error.code, error.message);
        
        // Lógica de decisión basada en nuestra Firebase DB
        if (error.code === 'auth/invalid-credential' || 
            error.code === 'auth/wrong-password') {
          
          if (usuarioEnDB) {
            // Usuario EXISTE en Firebase DB pero falló el login
            // Esto significa que la contraseña es incorrecta
            console.log("⚠️ Usuario existe en Firebase DB pero contraseña incorrecta");
            setMensajeError('Contraseña incorrecta. Por favor, intenta de nuevo.');
            setMostrarModalError(true);
            animarModal();
          } else {
            // Usuario NO existe en Firebase DB
            console.log("⚠️ Usuario no existe en Firebase DB - Sugerir registro");
            setMensajeError(`El correo ${email} no está registrado en el sistema. ¿Deseas crear una cuenta?`);
            setMostrarModalRegistro(true);
            animarModal();
          }
          
        } else if (error.code === 'auth/too-many-requests') {
          setMensajeError('Demasiados intentos fallidos. Por favor, espera unos minutos.');
          setMostrarModalError(true);
          animarModal();
        } else if (error.code === 'auth/network-request-failed') {
          setMensajeError('Error de conexión. Verifica tu internet.');
          setMostrarModalError(true);
          animarModal();
        } else if (error.code === 'auth/user-disabled') {
          setMensajeError('Tu cuenta ha sido deshabilitada. Contacta al administrador.');
          setMostrarModalError(true);
          animarModal();
        } else {
          setMensajeError(`Error al iniciar sesión: ${error.message}`);
          setMostrarModalError(true);
          animarModal();
        }
      }

    } catch (error: any) {
      console.log("🔴 ERROR GENERAL:", error);
      setMensajeError('Error inesperado. Intenta nuevamente.');
      setMostrarModalError(true);
      animarModal();
    }
=======
        // Otros errores
        setMensajeError('Error al iniciar sesión.');
        setMostrarModalError(true);
        animarModal();
      }
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
  };

  const irARegistro = () => {
    setMostrarModalRegistro(false);
    router.push('/registro');
  };

  const cerrarModalError = () => {
    setMostrarModalError(false);
  };

  const dismissKeyboard = () => {
    Keyboard.dismiss();
  };

  return (
    <TouchableWithoutFeedback onPress={dismissKeyboard}>
      <View style={styles.contenedor}>
        <StatusBar backgroundColor="#0A1429" barStyle="light-content" />

        <View style={styles.fondoGradiente}>
          <View style={styles.particula1} />
          <View style={styles.particula2} />
          <View style={styles.particula3} />
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1 }}
        >
          <ScrollView
            contentContainerStyle={styles.contenedorContenido}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            bounces={false}
          >
            <Animated.View
              style={[
                styles.contenido,
                {
                  opacity: animacionDesvanecer,
                  transform: [
                    { translateY: animacionDeslizar },
                    { translateY: contenidoDesplazado }
                  ]
                }
              ]}
            >
              <Animated.View
                style={[
                  styles.encabezado,
                  {
                    opacity: opacidadHeader,
                    transform: [{ scale: escalaLogo }]
                  }
                ]}
              >
                <View style={styles.contenedorLogo}>
                  <View style={styles.logoContainer}>
                    <Image
                      source={require('../assets/images/logopucecar.png')}
                      style={styles.logo}
                      resizeMode="contain"
                    />
                  </View>
                  <View style={styles.badgeInstitucional}>
                    <Text style={styles.badgeText}>PUCE</Text>
                  </View>
                </View>
                <Text style={styles.textoBienvenida}>Bienvenido de Vuelta</Text>
                <Text style={styles.subtituloBienvenida}>Sistema de Gestión Vehicular</Text>
              </Animated.View>

              <View style={[styles.tarjetaFormulario, tecladoVisible && styles.tarjetaFormularioTeclado]}>
                <View style={styles.headerTarjeta}>
                  <View style={styles.indicatorLine} />
                  <Text style={styles.tituloFormulario}>Iniciar Sesión</Text>
                  <View style={styles.indicatorLine} />
                </View>

                <View style={styles.contenedorInputs}>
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
                    render={({ field: { onChange, value, onBlur }, fieldState: { error } }) => (
                      <View style={styles.contenedorInput}>
                        <Text style={styles.etiquetaInput}>Correo Institucional</Text>
                        <View style={[styles.inputContainer, error && styles.inputContainerError]}>
                          <TextInput
                            style={styles.input}
                            placeholder="usuario@puce.edu.ec"
                            placeholderTextColor="#6B7280"
                            value={value}
                            onChangeText={onChange}
                            onBlur={onBlur}
                            keyboardType="email-address"
                            autoCapitalize="none"
                            returnKeyType="next"
                            blurOnSubmit={false}
                          />
                          {!error && value && (
                            <View style={styles.iconoValido}>
                              <Text style={styles.iconoValidoText}>✓</Text>
                            </View>
                          )}
                        </View>
                        {error && (
                          <View style={styles.contenedorError}>
                            <Text style={styles.textoError}>{String(error.message)}</Text>
                          </View>
                        )}
                      </View>
                    )}
                  />

                  <Controller
                    control={control}
                    name="password"
                    rules={{ required: 'La contraseña es requerida' }}
                    render={({ field: { onChange, value, onBlur }, fieldState: { error } }) => (
                      <View style={styles.contenedorInput}>
                        <Text style={styles.etiquetaInput}>Contraseña</Text>
                        <View style={[styles.inputContainer, error && styles.inputContainerError]}>
                          <TextInput
                            style={[styles.input, styles.inputContraseña]}
                            placeholder="••••••••"
                            placeholderTextColor="#6B7280"
                            value={value}
                            onChangeText={onChange}
                            onBlur={onBlur}
                            secureTextEntry={!mostrarContraseña}
                            returnKeyType="done"
                            onSubmitEditing={handleSubmit(manejarLogin)}
                          />
                          <TouchableOpacity
                            style={styles.botonOjo}
                            onPress={() => setMostrarContraseña(!mostrarContraseña)}
                          >
                            {mostrarContraseña ? (
                              <Eye color="#00B0FF" size={20} strokeWidth={1.5} />
                            ) : (
                              <EyeClosed color="#6B7280" size={20} strokeWidth={1.5} />
                            )}
                          </TouchableOpacity>
                        </View>
                        {error && (
                          <View style={styles.contenedorError}>
                            <Text style={styles.textoError}>{String(error.message)}</Text>
                          </View>
                        )}
                      </View>
                    )}
                  />
                </View>

                <Animated.View
                  style={[
                    styles.botonLogin,
                    tecladoVisible && styles.botonLoginTeclado,
                    {
                      transform: [{ rotate: brilloInterpolado }]
                    }
                  ]}
                >
                  <TouchableOpacity
                    style={[
                      styles.botonLoginInner,
                      (!isValid || isSubmitting) && styles.botonLoginDisabled
                    ]}
                    onPress={handleSubmit(manejarLogin)}
                    disabled={!isValid || isSubmitting}
                    activeOpacity={0.9}
                  >
                    <View style={styles.contenidoBoton}>
                      {isSubmitting ? (
                        <>
                          <Text style={styles.textoBotonCargando}>Ingresando</Text>
                          <PuntosAnimados />
                        </>
                      ) : (
                        <Text style={styles.textoBotonLogin}>Ingresar</Text>
                      )}
                    </View>
                  </TouchableOpacity>
                </Animated.View>

                <View style={[styles.seccionRegistro, tecladoVisible && styles.seccionRegistroTeclado]}>
                  <View style={styles.divisor}>
                    <View style={styles.lineaDivisor} />
                    <Text style={styles.textoDivisor}>¿Nuevo en PUCE CAR?</Text>
                    <View style={styles.lineaDivisor} />
                  </View>
                  <TouchableOpacity
                    style={styles.botonRegistro}
                    onPress={() => router.push('/registro')}
                  >
                    <Text style={styles.textoBotonRegistro}>Crear Cuenta</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <Animated.View style={[styles.piePagina, { opacity: opacidadHeader }]}>
                <Text style={styles.textoPiePagina}>Universidad Católica del Ecuador</Text>
                <Text style={styles.subtextoPiePagina}>Sistema Seguro • 2025</Text>
              </Animated.View>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>

        {/* Modal de Registro sugerido */}
        <Modal
          visible={mostrarModalRegistro}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setMostrarModalRegistro(false)}
        >
          <View style={styles.overlayModal}>
            <Animated.View style={[styles.modalElegante, { transform: [{ scale: escalaModal }] }]}>
              <TouchableOpacity style={styles.botonCerrarModal} onPress={() => setMostrarModalRegistro(false)}>
                <X size={20} color="#6B7280" />
              </TouchableOpacity>

              <View style={styles.contenedorIconoModal}>
                <Text style={{ fontSize: 28, color: '#00B0FF' }}>+</Text>
              </View>

              <Text style={styles.tituloModal}>¡Únete a PUCE CAR!</Text>

              <Text style={styles.mensajeModal}>
                {mensajeError}
              </Text>

              <Text style={styles.descripcionModal}>
                Regístrate en segundos y comienza a disfrutar de viajes compartidos con la comunidad PUCE
              </Text>

              <View style={styles.contenedorBotonesModal}>
                <TouchableOpacity style={styles.botonSecundarioModal} onPress={() => setMostrarModalRegistro(false)}>
                  <Text style={styles.textoBotonSecundario}>Quizás luego</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.botonPrincipalModal} onPress={irARegistro}>
                  <Text style={styles.textoBotonPrincipal}>Crear Cuenta</Text>
                </TouchableOpacity>
              </View>
            </Animated.View>
          </View>
        </Modal>

        {/* Modal de Error */}
        <Modal
          visible={mostrarModalError}
          transparent={true}
          animationType="fade"
          onRequestClose={cerrarModalError}
        >
          <View style={styles.overlayModal}>
            <Animated.View style={[styles.modalElegante, styles.modalError, { transform: [{ scale: escalaModal }] }]}>
              <TouchableOpacity style={styles.botonCerrarModal} onPress={cerrarModalError}>
                <X size={20} color="#6B7280" />
              </TouchableOpacity>

              <View style={[styles.contenedorIconoModal, styles.contenedorIconoError]}>
                <AlertTriangle size={32} color="#EF4444" />
              </View>

              <Text style={styles.tituloModal}>Error de Acceso</Text>

              <Text style={styles.mensajeModal}>
                {mensajeError}
              </Text>

              <Text style={styles.descripcionModal}>
                Por favor verifica tus credenciales e intenta nuevamente
              </Text>

              <TouchableOpacity style={styles.botonPrincipalModal} onPress={cerrarModalError}>
                <Text style={styles.textoBotonEntendido}>Entendido</Text>
              </TouchableOpacity>
            </Animated.View>
          </View>
        </Modal>
      </View>
    </TouchableWithoutFeedback>
  );
}

// Styles
const styles = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: '#0A1429' },
  fondoGradiente: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#0A1429', overflow: 'hidden' },
  particula1: { position: 'absolute', top: '20%', left: '10%', width: 200, height: 200, backgroundColor: 'rgba(0, 176, 255, 0.03)', borderRadius: 100 },
  particula2: { position: 'absolute', bottom: '30%', right: '15%', width: 150, height: 150, backgroundColor: 'rgba(0, 176, 255, 0.02)', borderRadius: 75 },
  particula3: { position: 'absolute', top: '60%', left: '60%', width: 100, height: 100, backgroundColor: 'rgba(0, 176, 255, 0.015)', borderRadius: 50 },
  contenedorContenido: { flexGrow: 1, justifyContent: 'center', minHeight: screenHeight },
  contenido: { flex: 1, paddingHorizontal: 24, paddingTop: 20, paddingBottom: 40, justifyContent: 'center' },
  encabezado: { alignItems: 'center', marginBottom: 30 },
  contenedorLogo: { alignItems: 'center', marginBottom: 16 },
  logoContainer: { padding: 8, marginBottom: 12 },
  logo: { width: 120, height: 120 },
  badgeInstitucional: { backgroundColor: 'rgba(0, 176, 255, 0.1)', paddingHorizontal: 16, paddingVertical: 6, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(0, 176, 255, 0.3)' },
  badgeText: { color: '#00B0FF', fontSize: 12, fontWeight: '600', letterSpacing: 1 },
  textoBienvenida: { fontSize: 22, fontWeight: '300', color: '#FFFFFF', letterSpacing: 0.5, marginBottom: 4 },
  subtituloBienvenida: { fontSize: 14, color: '#6B7280', letterSpacing: 1 },
  tarjetaFormulario: {
    backgroundColor: 'rgba(17, 25, 40, 0.95)',
    borderRadius: 20,
    padding: 32,
    shadowColor: '#00B0FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    marginVertical: 10,
  },
  tarjetaFormularioTeclado: { marginTop: 10, marginBottom: 10, padding: 24 },
  headerTarjeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 32 },
  indicatorLine: { flex: 1, height: 1, backgroundColor: 'rgba(0, 176, 255, 0.2)' },
  tituloFormulario: { fontSize: 20, fontWeight: '600', color: '#FFFFFF', textAlign: 'center', marginHorizontal: 16, letterSpacing: 1 },
  contenedorInputs: { marginBottom: 24 },
  contenedorInput: { marginBottom: 20 },
  etiquetaInput: { fontSize: 13, fontWeight: '500', color: '#00B0FF', marginBottom: 8, letterSpacing: 0.5, textTransform: 'uppercase' },
  inputContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' },
  inputContainerError: { borderColor: '#EF4444' },
  input: { flex: 1, padding: 16, fontSize: 16, color: '#FFFFFF', fontWeight: '400' },
  inputContraseña: { paddingRight: 50 },
  botonOjo: { padding: 12, position: 'absolute', right: 0 },
  iconoValido: { padding: 8, marginRight: 8 },
  iconoValidoText: { color: '#10B981', fontSize: 14, fontWeight: 'bold' },
  contenedorError: { marginTop: 6 },
  textoError: { color: '#EF4444', fontSize: 12, fontWeight: '500', letterSpacing: 0.3 },
  botonLogin: { marginBottom: 24, shadowColor: '#00B0FF', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.3, shadowRadius: 16, elevation: 8 },
  botonLoginTeclado: { marginBottom: 20 },
  botonLoginInner: { backgroundColor: '#00B0FF', padding: 16, borderRadius: 12, alignItems: 'center', minHeight: 52, justifyContent: 'center' },
  botonLoginDisabled: { backgroundColor: '#6B7280', opacity: 0.6 },
  textoBotonLogin: { color: '#FFFFFF', fontSize: 16, fontWeight: '600', letterSpacing: 0.5 },
  seccionRegistro: { alignItems: 'center' },
  seccionRegistroTeclado: { marginTop: 8 },
  divisor: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, width: '100%' },
  lineaDivisor: { flex: 1, height: 1, backgroundColor: 'rgba(255,255,255,0.1)' },
  textoDivisor: { color: '#6B7280', fontSize: 12, fontWeight: '500', marginHorizontal: 12, textTransform: 'uppercase', letterSpacing: 0.5 },
  botonRegistro: { borderWidth: 1, borderColor: 'rgba(0,176,255,0.3)', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12, backgroundColor: 'rgba(0,176,255,0.05)' },
  textoBotonRegistro: { color: '#00B0FF', fontSize: 14, fontWeight: '500', letterSpacing: 0.5 },
  piePagina: { alignItems: 'center', marginTop: 32 },
  textoPiePagina: { color: '#6B7280', fontSize: 12, letterSpacing: 0.5, marginBottom: 4 },
  subtextoPiePagina: { color: '#4B5563', fontSize: 10, letterSpacing: 0.5 },

  // Modales
  overlayModal: { flex: 1, backgroundColor: 'rgba(10, 20, 41, 0.95)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  modalElegante: { backgroundColor: 'rgba(17,25,40,0.98)', borderRadius: 20, padding: 32, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(0,176,255,0.2)', shadowColor: '#00B0FF', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.2, shadowRadius: 24, elevation: 12, width: '100%', maxWidth: 380, position: 'relative' },
  modalError: { borderColor: 'rgba(239,68,68,0.2)' },
  botonCerrarModal: { position: 'absolute', top: 16, right: 16, padding: 8, zIndex: 1, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 8 },
  contenedorIconoModal: { marginBottom: 20 },
  contenedorIconoError: { backgroundColor: 'rgba(239,68,68,0.1)', width: 64, height: 64, borderRadius: 32, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(239,68,68,0.3)' },
  tituloModal: { fontSize: 20, fontWeight: '600', color: '#FFFFFF', textAlign: 'center', marginBottom: 12, letterSpacing: 0.5 },
  mensajeModal: { fontSize: 15, color: '#FFFFFF', textAlign: 'center', marginBottom: 8, lineHeight: 22, fontWeight: '400' },
  descripcionModal: { fontSize: 13, color: '#6B7280', textAlign: 'center', marginBottom: 24, lineHeight: 18 },
  contenedorBotonesModal: { flexDirection: 'row', gap: 12, width: '100%' },
  botonPrincipalModal: { backgroundColor: '#00B0FF', padding: 16, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  botonSecundarioModal: { flex: 1, backgroundColor: 'rgba(255,255,255,0.05)', padding: 16, borderRadius: 12, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  textoBotonPrincipal: { color: '#FFFFFF', fontSize: 14, fontWeight: '600', letterSpacing: 0.5 },
  textoBotonSecundario: { color: '#6B7280', fontSize: 14, fontWeight: '500', letterSpacing: 0.5 },
  textoBotonEntendido: { color: '#FFFFFF', fontSize: 14, fontWeight: '600', letterSpacing: 0.5 },
  contenidoBoton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoBotonCargando: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.5,
    marginRight: 8,
  },
  contenedorPuntos: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  punto: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
    marginHorizontal: 2,
  },
});
