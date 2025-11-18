  // app/registro.tsx
  import { useRouter } from 'expo-router';
import { createUserWithEmailAndPassword, sendEmailVerification } from 'firebase/auth';
import { push, set } from 'firebase/database';
import { AlertTriangle, Eye, EyeClosed, X } from 'lucide-react-native';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  Animated,
  Dimensions,
  Easing,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal, // <- Esto faltaba
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { auth, refs } from '../firebase/db';
import { Almacenamiento } from '../utils/almacenamiento';

const dismissKeyboard = () => Keyboard.dismiss();
    // ----------------------
    // LISTAS Y PATRONES
    // ----------------------
    const PALABRAS_PROHIBIDAS = [

      // Conceptos no nombres
      'nada','algo','ninguno','cualquiera','prueba','test','demo','usuario',
      'admin','default','desconocido','anonimo','invitado','guest',

      // Secuencias típicas de prueba
      'aa','aaa','aaaa','bb','bbb','cccc','asdf','qwerty','xyz','zzz',

      // Vulgaridades suaves
      'tonto','idiota','burro','bobo','torpe','mensazo',

      // Vulgaridades fuertes
      'mierda','carajo','maldita','maldito','coño','chingada','chingado','pendejo',
      'pendeja','cabron','cabrona','gilipollas','boludo','pelotudo','puto','puta',

      // Contenido explícito
      'sexo','sexual','pornografia','porno','porn','xxx',

      // Genitales
      'pene','vagina','ano','nalgas','trasero','culo','testiculo','testiculos',
      'pechos','senos','teta','tetas','clitoris','polla','verga','chimba',

      // Discriminatorios (bloqueo estándar)
      'marica','maricon','joto'
    ];
    // PATRONES (regex)
    const PATRONES_INVALIDOS = [
      /\d{3,}/i,                // demasiados números
      /[^\w\sáéíóúñ]/i,         // símbolos raros
      /(.)\1\1+/i,              // letra repetida 3+ veces
      /(xx+|chupa|mama|sexo)/i, // secuencias sospechosas
      // agrega aquí los que necesites
    ];


  const { height: screenHeight } = Dimensions.get('window');

  export default function PantallaRegistro() {
    const router = useRouter();
    const { control, handleSubmit, watch, formState: { isValid, isSubmitting } } = useForm({ mode: 'onChange' });
    const [mostrarContraseña, setMostrarContraseña] = useState(false);
    const [mostrarConfirmarContraseña, setMostrarConfirmarContraseña] = useState(false);
    const [mostrarModalExito, setMostrarModalExito] = useState(false);
    const [mostrarModalError, setMostrarModalError] = useState(false);
    const [mensajeError, setMensajeError] = useState('');
    const [animacionDesvanecer] = useState(new Animated.Value(0));
    const [animacionDeslizar] = useState(new Animated.Value(50));
    const [escalaModal] = useState(new Animated.Value(0));
    const [progresoAncho] = useState(new Animated.Value(0));
    const [contenidoDesplazado] = useState(new Animated.Value(0));
    const [tecladoVisible, setTecladoVisible] = useState(false);
    const [escalaLogo] = useState(new Animated.Value(1));
    const [opacidadHeader] = useState(new Animated.Value(1));
    const [brilloBoton] = useState(new Animated.Value(0));
    const [cargando, setCargando] = useState(false);
    const [bloqueado, setBloqueado] = useState(false);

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

      const keyboardDidShow = Keyboard.addListener('keyboardDidShow', (e) => {
        setTecladoVisible(true);
        const keyboardHeight = e.endCoordinates.height;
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
      };
    }, []);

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

    const mostrarAnimacionExito = () => {
      setMostrarModalExito(true);
      escalaModal.setValue(0);
      progresoAncho.setValue(0);

      Animated.spring(escalaModal, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }).start();

      Animated.timing(progresoAncho, {
        toValue: 1,
        duration: 2000,
        useNativeDriver: true,
      }).start();

      setTimeout(() => {
        setMostrarModalExito(false);
        router.push('/login');
      }, 2000);
    };

    // manejarRegistro: mantiene comportamiento de la versión 1 (Firebase) y diseño v2
    const manejarRegistro = async (datos: any) => {
        Keyboard.dismiss();
        animarBrilloBoton();
        setBloqueado(true);

        try {
          const { email, password, nombre, apellido } = datos;

          if (!email || !email.endsWith("@puce.edu.ec")) {
            setMensajeError("Solo se permiten correos @puce.edu.ec");
            setMostrarModalError(true);
            animarModal();
            setBloqueado(false);
            return;
          }

          // Crear usuario en Firebase
          const credencial = await createUserWithEmailAndPassword(auth, email, password);
          const usuarioAuth = credencial.user;

          await sendEmailVerification(usuarioAuth);

          const usuario = {
            uid: usuarioAuth.uid,
            email,
            rol: "pasajero",
            fechaRegistro: new Date().toISOString(),
            nombre: nombre || "",
            apellido: apellido || "",
            verificado: false,
          };

          // Guardar usuario en Firebase Realtime DB
          const nuevoRef = push(refs.usuarios);
          await set(nuevoRef, usuario);
          await Almacenamiento.guardarUsuarioActual(usuario);

          // Payload simplificado para backend
          const payload = {
            uid: usuarioAuth.uid,
            email,
            nombre,
            apellido,
            rol: "pasajero",
            fechaRegistro: new Date().toISOString()
          };

          // Enviar datos al backend
          try {
            const response = await fetch("https://pucecar-back.onrender.com/registro", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            });

            const result = await response.json();

            console.log("Respuesta del servidor:", result);

            if (!response.ok || result.estado !== "ok") {
              setMensajeError(result.mensaje || "Error enviando datos al servidor");
              setMostrarModalError(true);
              animarModal();
              setBloqueado(false);
              return;
            }

          } catch (err) {
            console.error("Error enviando a Render:", err);
            setMensajeError("No se pudo registrar en el servidor. Intenta de nuevo.");
            setMostrarModalError(true);
            animarModal();
            setBloqueado(false);
            return;
          }

          // Si todo salió bien → mostrar animación
          mostrarAnimacionExito();

        } catch (error: any) {
          let mensaje = "Ocurrió un error al registrar el usuario.";

          if (error?.code === "auth/email-already-in-use") mensaje = "El correo ya está registrado.";
          else if (error?.code === "auth/invalid-email") mensaje = "El correo ingresado no es válido.";
          else if (error?.code === "auth/weak-password") mensaje = "La contraseña es demasiado débil.";
          else if (error?.code === "auth/network-request-failed") mensaje = "Error de conexión. Revisa tu red.";

          setMensajeError(mensaje);
          setMostrarModalError(true);
          animarModal();
          setBloqueado(false);
        }
      };


    const cerrarModalError = () => setMostrarModalError(false);

    const contraseña = watch('password');

    const dismissKeyboard = () => {
      Keyboard.dismiss();
    };

    const brilloInterpolado = brilloBoton.interpolate({
      inputRange: [0, 1],
      outputRange: ['0deg', '15deg']
    });

    return (
      <TouchableWithoutFeedback onPress={dismissKeyboard}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 80 : 0}
        >
          <View style={styles.contenedor}>
            <StatusBar backgroundColor="#0A1429" barStyle="light-content" />

            <View style={styles.fondoGradiente}>
              <View style={styles.particula1} />
              <View style={styles.particula2} />
              <View style={styles.particula3} />
            </View>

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
                {/* Header con logo */}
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
                  <Text style={styles.textoBienvenida}>Crear Cuenta Institucional</Text>
                  <Text style={styles.subtituloBienvenida}>Sistema de Gestión Vehicular</Text>
                </Animated.View>

                <View style={[styles.tarjetaFormulario, tecladoVisible && styles.tarjetaFormularioTeclado]}>
                  <View style={styles.headerTarjeta}>
                    <View style={styles.indicatorLine} />
                    <Text style={styles.tituloFormulario}>Registro</Text>
                    <View style={styles.indicatorLine} />
                  </View>

                  <View style={styles.contenedorInputs}>
                    {/* NOMBRE */}
                    <Controller
                      control={control}
                      name="nombre"
                      rules={{
                        required: 'El nombre es requerido',
                        minLength: { value: 2, message: 'El nombre debe tener al menos 2 caracteres' },
                        pattern: { value: /^[A-Za-zÁÉÍÓÚáéíóúÑñÜü\s]+$/, message: 'Solo se permiten letras y espacios' },
                        validate: value => {
                          const limpio = value.trim().toLowerCase();
                          if (!limpio) return 'El nombre no puede estar vacío';
                          if (limpio.length < 2) return 'El nombre es demasiado corto';
                          if (PALABRAS_PROHIBIDAS.some(p => limpio.includes(p))) return 'El nombre contiene palabras no permitidas';
                          if (PATRONES_INVALIDOS.some(p => p.test(limpio))) return 'El nombre no es válido';
                          if (!/[aeiouáéíóú]/i.test(limpio)) return 'El nombre debe contener al menos una vocal';
                          if (/[bcdfghjklmnñpqrstvwxyz]{4,}/i.test(limpio)) return 'El nombre parece inválido';
                          return true;
                        }
                      }}
                      render={({ field: { onChange, value }, fieldState: { error } }) => (
                        <View style={styles.contenedorInput}>
                          <Text style={styles.etiquetaInput}>Nombres</Text>
                          <View style={[styles.inputContainer, error && styles.inputContainerError]}>
                            <TextInput
                              style={styles.input}
                              placeholder="Juan Carlos"
                              placeholderTextColor="#6B7280"
                              value={value}
                              onChangeText={text => onChange(text.replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñÜü\s]/g, ''))}
                              onEndEditing={e => onChange(e.nativeEvent.text.trim())}
                              autoCapitalize="words"
                              returnKeyType="next"
                            />
                          </View>
                          {error && <Text style={styles.textoError}>{error.message}</Text>}
                        </View>
                      )}
                    />

                    {/* APELLIDO */}
                    <Controller
                      control={control}
                      name="apellido"
                      rules={{
                        required: 'El apellido es requerido',
                        minLength: { value: 2, message: 'El apellido debe tener al menos 2 caracteres' },
                        pattern: { value: /^[A-Za-zÁÉÍÓÚáéíóúÑñÜü\s]+$/, message: 'Solo se permiten letras y espacios' },
                        validate: value => {
                          const limpio = value.trim().toLowerCase();
                          if (!limpio) return 'El apellido no puede estar vacío';
                          if (limpio.length < 2) return 'El apellido es demasiado corto';
                          if (PALABRAS_PROHIBIDAS.some(p => limpio.includes(p))) return 'El apellido contiene palabras no permitidas';
                          if (PATRONES_INVALIDOS.some(p => p.test(limpio))) return 'El apellido no es válido';
                          if (!/[aeiouáéíóú]/i.test(limpio)) return 'El apellido debe contener al menos una vocal';
                          if (/[bcdfghjklmnñpqrstvwxyz]{4,}/i.test(limpio)) return 'El apellido parece inválido';
                          return true;
                        }
                      }}
                      render={({ field: { onChange, value }, fieldState: { error } }) => (
                        <View style={styles.contenedorInput}>
                          <Text style={styles.etiquetaInput}>Apellidos</Text>
                          <View style={[styles.inputContainer, error && styles.inputContainerError]}>
                            <TextInput
                              style={styles.input}
                              placeholder="Pérez González"
                              placeholderTextColor="#6B7280"
                              value={value}
                              onChangeText={text => onChange(text.replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñÜü\s]/g, ''))}
                              onEndEditing={e => onChange(e.nativeEvent.text.trim())}
                              autoCapitalize="words"
                              returnKeyType="next"
                            />
                          </View>
                          {error && <Text style={styles.textoError}>{error.message}</Text>}
                        </View>
                      )}
                    />

                    {/* EMAIL */}
                    <Controller
                      control={control}
                      name="email"
                      rules={{
                        required: 'El correo es requerido',
                        pattern: { value: /^[a-zA-Z]+@puce\.edu\.ec$/, message: 'Solo correos @puce.edu.ec sin números' }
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
                          {error && <Text style={styles.textoError}>{error.message}</Text>}
                        </View>
                      )}
                    />

                    {/* PASSWORD */}
                    <Controller
                      control={control}
                      name="password"
                      rules={{
                        required: 'La contraseña es requerida',
                        minLength: { value: 6, message: 'Mínimo 6 caracteres' }
                      }}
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
                              returnKeyType="next"
                              blurOnSubmit={false}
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
                          {error && <Text style={styles.textoError}>{error.message}</Text>}
                        </View>
                      )}
                    />

                    {/* CONFIRM PASSWORD */}
                    <Controller
                      control={control}
                      name="confirmPassword"
                      rules={{
                        required: 'Confirma tu contraseña',
                        validate: value => value === contraseña || 'Las contraseñas no coinciden'
                      }}
                      render={({ field: { onChange, value, onBlur }, fieldState: { error } }) => (
                        <View style={styles.contenedorInput}>
                          <Text style={styles.etiquetaInput}>Confirmar Contraseña</Text>
                          <View style={[styles.inputContainer, error && styles.inputContainerError]}>
                            <TextInput
                              style={[styles.input, styles.inputContraseña]}
                              placeholder="••••••••"
                              placeholderTextColor="#6B7280"
                              value={value}
                              onChangeText={onChange}
                              onBlur={onBlur}
                              secureTextEntry={!mostrarConfirmarContraseña}
                              returnKeyType="done"
                              onSubmitEditing={handleSubmit(manejarRegistro)}
                            />
                            <TouchableOpacity
                              style={styles.botonOjo}
                              onPress={() => setMostrarConfirmarContraseña(!mostrarConfirmarContraseña)}
                            >
                              {mostrarConfirmarContraseña ? (
                                <Eye color="#00B0FF" size={20} strokeWidth={1.5} />
                              ) : (
                                <EyeClosed color="#6B7280" size={20} strokeWidth={1.5} />
                              )}
                            </TouchableOpacity>
                          </View>
                          {error && <Text style={styles.textoError}>{error.message}</Text>}
                        </View>
                      )}
                    />
                  </View>

                  {/* Botón de registro */}
                  <Animated.View style={[styles.botonRegistro, tecladoVisible && styles.botonRegistroTeclado, { transform: [{ rotate: brilloInterpolado }] }]}>
                    <TouchableOpacity
                      style={[styles.botonRegistroInner, (!isValid || bloqueado) && styles.botonRegistroDisabled]}
                      onPress={handleSubmit(manejarRegistro)}
                      disabled={!isValid || bloqueado}
                      activeOpacity={0.9}
                    >
                      <Text style={styles.textoBotonRegistro}>
                        {bloqueado ? "Creando Cuenta..." : "Crear Cuenta"}
                      </Text>
                    </TouchableOpacity>
                  </Animated.View>

                  {/* Sección login */}
                  <View style={[styles.seccionLogin, tecladoVisible && styles.seccionLoginTeclado]}>
                    <View style={styles.divisor}>
                      <View style={styles.lineaDivisor} />
                      <Text style={styles.textoDivisor}>¿Ya tienes cuenta?</Text>
                      <View style={styles.lineaDivisor} />
                    </View>
                    <TouchableOpacity
                      style={[
                        styles.botonLogin,
                        bloqueado && styles.botonLoginDisabled // nuevo estilo
                      ]}
                      onPress={() => router.push('/login')}
                      disabled={bloqueado}
                    >
                      <Text
                        style={[
                          styles.textoBotonLogin,
                          bloqueado && { color: '#9CA3AF' }
                        ]}
                      >
                        Iniciar Sesión
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Footer */}
                <Animated.View style={[styles.piePagina, { opacity: opacidadHeader }]}>
                  <Text style={styles.textoPiePagina}>Universidad Católica del Ecuador</Text>
                  <Text style={styles.subtextoPiePagina}>Sistema Seguro • 2025</Text>
                </Animated.View>

                {/* Modales */}
                {/* Modal éxito */}
                <Modal visible={mostrarModalExito} transparent animationType="fade">
                  <View style={styles.overlayModal}>
                    <Animated.View style={[styles.modalElegante, { transform: [{ scale: escalaModal }] }]}>
                      <View style={styles.contenedorIconoModal}>
                        <View style={styles.iconoExitoBackground}>
                          <Text style={styles.iconoExito}>✓</Text>
                        </View>
                      </View>
                      <Text style={styles.tituloModal}>¡Registro Exitoso!</Text>
                      <Text style={styles.mensajeModal}>Tu cuenta ha sido creada correctamente</Text>
                      <View style={styles.barraCarga}>
                        <Animated.View style={[styles.progresoCarga, { transform: [{ scaleX: progresoAncho }] }]} />
                      </View>
                      <Text style={styles.textoRedireccion}>Redirigiendo al inicio...</Text>
                    </Animated.View>
                  </View>
                </Modal>

                {/* Modal error */}
                <Modal visible={mostrarModalError} transparent animationType="fade">
                  <View style={styles.overlayModal}>
                    <Animated.View style={[styles.modalElegante, styles.modalError, { transform: [{ scale: escalaModal }] }]}>
                      <TouchableOpacity style={styles.botonCerrarModal} onPress={cerrarModalError}>
                        <X size={20} color="#6B7280" />
                      </TouchableOpacity>
                      <View style={[styles.contenedorIconoModal, styles.contenedorIconoError]}>
                        <AlertTriangle size={32} color="#EF4444" />
                      </View>
                      <Text style={styles.tituloModal}>Error de Registro</Text>
                      <Text style={styles.mensajeModal}>{mensajeError}</Text>
                      <Text style={styles.descripcionModal}>Por favor verifica la información e intenta nuevamente</Text>
                      <TouchableOpacity style={styles.botonPrincipalModal} onPress={cerrarModalError}>
                        <Text style={styles.textoBotonEntendido}>Entendido</Text>
                      </TouchableOpacity>
                    </Animated.View>
                  </View>
                </Modal>
              </Animated.View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </TouchableWithoutFeedback> 
    );
  }

  // Reuse the style object from your provided design (version 2).
  const styles = StyleSheet.create({
    contenedor: {
      flex: 1,
      backgroundColor: '#0A1429',
    },
    fondoGradiente: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: '#0A1429',
      overflow: 'hidden',
    },
    particula1: {
      position: 'absolute',
      top: '20%',
      left: '10%',
      width: 200,
      height: 200,
      backgroundColor: 'rgba(0, 176, 255, 0.03)',
      borderRadius: 100,
    },
    particula2: {
      position: 'absolute',
      bottom: '30%',
      right: '15%',
      width: 150,
      height: 150,
      backgroundColor: 'rgba(0, 176, 255, 0.02)',
      borderRadius: 75,
    },
    particula3: {
      position: 'absolute',
      top: '60%',
      left: '60%',
      width: 100,
      height: 100,
      backgroundColor: 'rgba(0, 176, 255, 0.015)',
      borderRadius: 50,
    },
    contenedorContenido: {
      flexGrow: 1,
      justifyContent: 'center',
      minHeight: screenHeight,
    },
    contenido: {
      flex: 1,
      paddingHorizontal: 24,
      paddingTop: 20,
      paddingBottom: 40,
      justifyContent: 'center',
    },
    encabezado: {
      alignItems: 'center',
      marginBottom: 30,
    },
    contenedorLogo: {
      alignItems: 'center',
      marginBottom: 16,
    },
    logoContainer: {
      padding: 8,
      marginBottom: 12,
    },
    logo: {
      width: 120,
      height: 120,
    },
    badgeInstitucional: {
      backgroundColor: 'rgba(0, 176, 255, 0.1)',
      paddingHorizontal: 16,
      paddingVertical: 6,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: 'rgba(0, 176, 255, 0.3)',
    },
    badgeText: {
      color: '#00B0FF',
      fontSize: 12,
      fontWeight: '600',
      letterSpacing: 1,
    },
    textoBienvenida: {
      fontSize: 22,
      fontWeight: '300',
      color: '#FFFFFF',
      letterSpacing: 0.5,
      marginBottom: 4,
    },
    subtituloBienvenida: {
      fontSize: 14,
      color: '#6B7280',
      letterSpacing: 1,
    },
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
      // backdropFilter is for web; keep for design parity but may warn in RN
    },
    tarjetaFormularioTeclado: {
      marginTop: 10,
      marginBottom: 10,
      padding: 24,
    },
    headerTarjeta: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 32,
    },
    indicatorLine: {
      flex: 1,
      height: 1,
      backgroundColor: 'rgba(0, 176, 255, 0.2)',
    },
    tituloFormulario: {
      fontSize: 20,
      fontWeight: '600',
      color: '#FFFFFF',
      textAlign: 'center',
      marginHorizontal: 16,
      letterSpacing: 1,
    },
    contenedorInputs: {
      marginBottom: 24,
    },
    contenedorInput: {
      marginBottom: 20,
    },
    etiquetaInput: {
      fontSize: 13,
      fontWeight: '500',
      color: '#00B0FF',
      marginBottom: 8,
      letterSpacing: 0.5,
      textTransform: 'uppercase',
    },
    inputContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: 'rgba(255, 255, 255, 0.05)',
      borderRadius: 12,
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.1)',
      overflow: 'hidden',
    },
    inputContainerError: {
      borderColor: '#EF4444',
    },
    input: {
      flex: 1,
      padding: 16,
      fontSize: 16,
      color: '#FFFFFF',
      fontWeight: '400',
    },
    inputContraseña: {
      paddingRight: 50,
    },
    botonOjo: {
      padding: 12,
      position: 'absolute',
      right: 0,
    },
    iconoValido: {
      padding: 8,
      marginRight: 8,
    },
    iconoValidoText: {
      color: '#10B981',
      fontSize: 14,
      fontWeight: 'bold',
    },
    contenedorError: {
      marginTop: 6,
    },
    textoError: {
      color: '#EF4444',
      fontSize: 12,
      fontWeight: '500',
      letterSpacing: 0.3,
    },
    botonRegistro: {
      marginBottom: 24,
      shadowColor: '#00B0FF',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.3,
      shadowRadius: 16,
      elevation: 8,
    },
    botonRegistroTeclado: {
      marginBottom: 20,
    },
    botonRegistroInner: {
      backgroundColor: '#00B0FF',
      padding: 16,
      borderRadius: 12,
      alignItems: 'center',
      minHeight: 52,
      justifyContent: 'center',
    },
    botonRegistroDisabled: {
      backgroundColor: '#6B7280',
      opacity: 0.6,
    },
    textoBotonRegistro: {
      color: '#FFFFFF',
      fontSize: 16,
      fontWeight: '600',
      letterSpacing: 0.5,
    },
    seccionLogin: {
      alignItems: 'center',
    },
    seccionLoginTeclado: {
      marginTop: 8,
    },
    divisor: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 20,
      width: '100%',
    },
    lineaDivisor: {
      flex: 1,
      height: 1,
      backgroundColor: 'rgba(255, 255, 255, 0.1)',
    },
    textoDivisor: {
      color: '#6B7280',
      fontSize: 12,
      fontWeight: '500',
      marginHorizontal: 12,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    botonLogin: {
      borderWidth: 1,
      borderColor: 'rgba(0, 176, 255, 0.3)',
      paddingHorizontal: 24,
      paddingVertical: 12,
      borderRadius: 12,
      backgroundColor: 'rgba(0, 176, 255, 0.05)',
    },
    textoBotonLogin: {
      color: '#00B0FF',
      fontSize: 14,
      fontWeight: '500',
      letterSpacing: 0.5,
    },
    piePagina: {
      alignItems: 'center',
      marginTop: 32,
    },
    textoRedireccion: {
      fontSize: 14,
      color: "#90A4AE",
      fontStyle: "italic",
      textAlign: "center",
      marginTop: 8,
    },
    textoPiePagina: {
      color: '#6B7280',
      fontSize: 12,
      letterSpacing: 0.5,
      marginBottom: 4,
    },
    subtextoPiePagina: {
      color: '#4B5563',
      fontSize: 10,
      letterSpacing: 0.5,
    },
    botonLoginDisabled: {
      backgroundColor: '#6B7280', // gris
      borderColor: '#6B7280',
      opacity: 0.6,
    },
    // Modales
    overlayModal: {
      flex: 1,
      backgroundColor: 'rgba(10, 20, 41, 0.95)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 24,
    },
    modalElegante: {
      backgroundColor: 'rgba(17, 25, 40, 0.98)',
      borderRadius: 20,
      padding: 32,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: 'rgba(0, 176, 255, 0.2)',
      shadowColor: '#00B0FF',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.2,
      shadowRadius: 24,
      elevation: 12,
      width: '100%',
      maxWidth: 380,
      position: 'relative',
    },
    modalError: {
      borderColor: 'rgba(239, 68, 68, 0.2)',
    },
    botonCerrarModal: {
      position: 'absolute',
      top: 16,
      right: 16,
      padding: 8,
      zIndex: 1,
      backgroundColor: 'rgba(255, 255, 255, 0.05)',
      borderRadius: 8,
    },
    contenedorIconoModal: {
      marginBottom: 20,
    },
    iconoExitoBackground: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: 'rgba(16, 185, 129, 0.1)',
      justifyContent: 'center',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: 'rgba(16, 185, 129, 0.3)',
    },
    contenedorIconoError: {
      backgroundColor: 'rgba(239, 68, 68, 0.1)',
      width: 64,
      height: 64,
      borderRadius: 32,
      justifyContent: 'center',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: 'rgba(239, 68, 68, 0.3)',
    },
    iconoExito: {
      fontSize: 24,
      color: '#10B981',
      fontWeight: 'bold',
    },
    tituloModal: {
      fontSize: 20,
      fontWeight: '600',
      color: '#FFFFFF',
      textAlign: 'center',
      marginBottom: 12,
      letterSpacing: 0.5,
    },
    mensajeModal: {
      fontSize: 15,
      color: '#FFFFFF',
      textAlign: 'center',
      marginBottom: 8,
      lineHeight: 22,
      fontWeight: '400',
    },
    descripcionModal: {
      fontSize: 13,
      color: '#6B7280',
      textAlign: 'center',
      marginBottom: 24,
      lineHeight: 18,
    },
    barraCarga: {
      width: '100%',
      height: 3,
      backgroundColor: 'rgba(255, 255, 255, 0.1)',
      borderRadius: 2,
      overflow: 'hidden',
      marginBottom: 16,
    },
    progresoCarga: {
      height: '100%',
      backgroundColor: '#00B0FF',
      borderRadius: 2,
      width: '100%',
    },
    botonPrincipalModal: {
      backgroundColor: '#00B0FF',
      padding: 16,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center'
    },
    textoBotonEntendido: {
      color: '#FFFFFF',
      fontSize: 14,
      fontWeight: '600',
      letterSpacing: 0.5,
    },
  });
