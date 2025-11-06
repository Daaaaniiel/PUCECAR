import { useRouter } from "expo-router";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { push, set } from "firebase/database";
import { Eye, EyeClosed } from "lucide-react-native";
import React, { useState } from "react";
import { Controller, useForm } from "react-hook-form";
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
} from "react-native";
import { auth, refs } from "../firebase/db";
import { Almacenamiento } from "../utils/almacenamiento";


export default function PantallaRegistro() {
  const router = useRouter();
  const { control, handleSubmit, watch } = useForm();
  const [mostrarContraseña, setMostrarContraseña] = useState(false);
  const [mostrarConfirmarContraseña, setMostrarConfirmarContraseña] = useState(false);
  const [mostrarModalExito, setMostrarModalExito] = useState(false);
  const [mostrarModalError, setMostrarModalError] = useState(false);
  const [mensajeError, setMensajeError] = useState("");
  const [animacionDesvanecer] = useState(new Animated.Value(0));
  const [animacionDeslizar] = useState(new Animated.Value(50));
  const [escalaModal] = useState(new Animated.Value(0));
  const [progresoAncho] = useState(new Animated.Value(0));
  const [cargando, setCargando] = useState(false); // Nuevo estado para bloquear botón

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
      router.push("/login");
    }, 2000);
  };

 const manejarRegistro = async (datos: any) => {
    if (cargando) return; // Evitar doble envío
    setCargando(true);    // Bloquear botón
    setMensajeError("");  // Limpiar errores previos

    try {
      const { email, password } = datos;

      // Crear usuario en Firebase Auth
      const credencial = await createUserWithEmailAndPassword(auth, email, password);
      const uid = credencial.user.uid;

      // Guardar datos adicionales en la Realtime Database
      const usuario = {
        uid,
        email,
        rol: "pasajero",
        fechaRegistro: new Date().toISOString(),
        nombre: datos.nombre || "",
        apellido: datos.apellido || "",
      };

      const nuevoRef = push(refs.usuarios);
      await set(nuevoRef, usuario);

      // Guardar localmente
      await Almacenamiento.guardarUsuarioActual(usuario);

      mostrarAnimacionExito();

    } catch (error: any) {
      console.error("Error al registrar:", error);

      let mensaje = "Ocurrió un error al registrar el usuario.";
      if (error.code === "auth/email-already-in-use") mensaje = "El correo ya está registrado.";
      if (error.code === "auth/invalid-email") mensaje = "El correo ingresado no es válido.";
      if (error.code === "auth/weak-password") mensaje = "La contraseña es demasiado débil.";

      setMensajeError(mensaje);
      setMostrarModalError(true);
      animarModal();

    } finally {
      setCargando(false); // Rehabilitar botón
    }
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

  const cerrarModalError = () => setMostrarModalError(false);

  const contraseña = watch("password");

  return (
    <ScrollView style={styles.contenedor} contentContainerStyle={styles.contenedorContenido}>
      <View style={styles.fondo} />
      <Animated.View
        style={[
          styles.contenido,
          {
            opacity: animacionDesvanecer,
            transform: [{ translateY: animacionDeslizar }],
          },
        ]}
      >
        <View style={styles.encabezado}>
          <View style={styles.contenedorLogo}>
            <Image
              source={require("../assets/images/logopucecar.png")}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>
          <Text style={styles.textoBienvenida}>Crear cuenta nueva</Text>
        </View>

        <View style={styles.tarjetaFormulario}>
          <Text style={styles.tituloFormulario}>Registro</Text>

          {/* Correo */}
          <Controller
            control={control}
            name="email"
            rules={{
              required: "El correo es requerido",
              pattern: {
                value: /^[a-zA-Z]+@puce\.edu\.ec$/,
                message: "Solo correos @puce.edu.ec sin números",
              },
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
                {error && <Text style={styles.textoError}>{String(error.message)}</Text>}
              </View>
            )}
          />

          {/* Contraseña */}
          <Controller
            control={control}
            name="password"
            rules={{
              required: "La contraseña es requerida",
              minLength: { value: 6, message: "Mínimo 6 caracteres" },
            }}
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
                {error && <Text style={styles.textoError}>{String(error.message)}</Text>}
              </View>
            )}
          />

          {/* Confirmar contraseña */}
          <Controller
            control={control}
            name="confirmPassword"
            rules={{
              required: "Confirma tu contraseña",
              validate: (value) => value === contraseña || "Las contraseñas no coinciden",
            }}
            render={({ field: { onChange, value }, fieldState: { error } }) => (
              <View style={styles.contenedorInput}>
                <Text style={styles.etiquetaInput}>Confirmar Contraseña</Text>
                <View style={styles.contenedorContraseña}>
                  <TextInput
                    style={[styles.input, styles.inputContraseña, error && styles.inputError]}
                    placeholder="••••••••"
                    placeholderTextColor="#90A4AE"
                    value={value}
                    onChangeText={onChange}
                    secureTextEntry={!mostrarConfirmarContraseña}
                  />
                  <TouchableOpacity
                    style={styles.botonOjo}
                    onPress={() => setMostrarConfirmarContraseña(!mostrarConfirmarContraseña)}
                  >
                    {mostrarConfirmarContraseña ? (
                      <Eye color="#bdbdbd" strokeWidth={1.5} />
                    ) : (
                      <EyeClosed color="#bdbdbd" strokeWidth={1.5} />
                    )}
                  </TouchableOpacity>
                </View>
                {error && <Text style={styles.textoError}>{String(error.message)}</Text>}
              </View>
            )}
          />

          <TouchableOpacity
            style={[styles.botonRegistro, cargando && { opacity: 0.6 }]}
            onPress={handleSubmit(manejarRegistro)}
            activeOpacity={0.9}
            disabled={cargando}
          >
            <Text style={styles.textoBotonRegistro}>
              {cargando ? "Creando cuenta..." : "Crear Cuenta"}
            </Text>
          </TouchableOpacity>


          <TouchableOpacity style={styles.enlaceLogin} onPress={() => router.push("/login")}>
            <Text style={styles.textoEnlaceLogin}>
              ¿Ya tienes cuenta?{" "}
              <Text style={styles.textoEnlaceLoginNegrita}>Iniciar sesión</Text>
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.piePagina}>
          <Text style={styles.textoPiePagina}>Sistema de Gestión Vehicular</Text>
        </View>
      </Animated.View>

      {/* Modal de Éxito */}
      <Modal
        visible={mostrarModalExito}
        transparent={true}
        animationType="fade"
      >
        <View style={styles.overlayModal}>
          <Animated.View 
            style={[styles.modalElegante, { transform: [{ scale: escalaModal }] }]}
          >
            <View style={styles.contenedorIconoModal}>
              <Text style={styles.iconoExito}>✓</Text>
            </View>
            <Text style={styles.tituloModal}>¡Registro Exitoso!</Text>
            <Text style={styles.mensajeModal}>
              Tu cuenta ha sido creada correctamente
            </Text>
            <View style={styles.barraCarga}>
              <Animated.View 
                style={[styles.progresoCarga, { transform: [{ scaleX: progresoAncho }] }]} 
              />
            </View>
            <Text style={styles.textoRedireccion}>Redirigiendo al inicio...</Text>
          </Animated.View>
        </View>
      </Modal>

      {/* Modal de Error */}
      <Modal
        visible={mostrarModalError}
        transparent={true}
        animationType="fade"
      >
        <View style={styles.overlayModal}>
          <Animated.View 
            style={[styles.modalElegante, { transform: [{ scale: escalaModal }] }]}
          >
            <TouchableOpacity 
              style={styles.botonCerrarModal}
              onPress={cerrarModalError}
            >
              <Text style={{color:"#FFF", fontWeight:"bold"}}>X</Text>
            </TouchableOpacity>

            <View style={[styles.contenedorIconoModal, styles.contenedorIconoError]}>
              <Text style={{ fontSize: 32, color: "#FF5252" }}>!</Text>
            </View>

            <Text style={styles.tituloModal}>Error de Registro</Text>
            
            <Text style={styles.mensajeModal}>{mensajeError}</Text>

            <Text style={styles.descripcionModal}>
              Por favor verifica la información e intenta nuevamente
            </Text>

            <TouchableOpacity 
              style={styles.botonPrincipalModal}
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
    backgroundColor: '#000000',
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
    backgroundColor: '#000000',
  },
  contenido: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 40,
  },
  encabezado: {
    alignItems: 'center',
    marginBottom: 10,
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
  botonRegistro: {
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
  textoBotonRegistro: {
    color: '#ffffffff',
    fontSize: 18,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  enlaceLogin: {
    alignItems: 'center',
  },
  textoEnlaceLogin: {
    color: '#90A4AE',
    fontSize: 15,
  },
  textoEnlaceLoginNegrita: {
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

  // Estilos para modales elegantes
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
  iconoExito: {
    fontSize: 36,
    color: '#00B0FF',
    fontWeight: 'bold',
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
  barraCarga: {
    width: '100%',
    height: 4,
    backgroundColor: '#2A2A2A',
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
  textoRedireccion: {
    fontSize: 14,
    color: '#90A4AE',
    fontStyle: 'italic',
  },
  botonPrincipalModal: {
    backgroundColor: '#00B0FF',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    width: '100%',
  },
  textoBotonEntendido: {
    color: '#000000',
    fontSize: 16,
    fontWeight: 'bold',
  },
    
});