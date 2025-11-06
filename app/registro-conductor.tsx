//registro-conductor.tsx//

import { useRouter } from "expo-router";
import { push, set, get, query, orderByChild, equalTo } from "firebase/database";
import React, { useState } from "react";
import {
  Animated,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Modal
} from "react-native";
import { refs } from "../firebase/db";
import { Almacenamiento } from "../utils/almacenamiento";
import { CheckCircle, Car, User, Badge, Palette, Phone, MapPin, Users, Clock } from 'lucide-react-native';

export default function RegistroConductor() {
  const router = useRouter();
  const [nombres, setNombres] = useState("");
  const [apellidos, setApellidos] = useState("");
  const [marcaAuto, setMarcaAuto] = useState("");
  const [colorAuto, setColorAuto] = useState("");
  const [placa, setPlaca] = useState("");
  const [telefono, setTelefono] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [mostrarModalExito, setMostrarModalExito] = useState(false);
  const [escalaModal] = useState(new Animated.Value(0));
  const [progresoAncho] = useState(new Animated.Value(0));
  const [mostrarModalCancelar, setMostrarModalCancelar] = useState(false);
  const [escalaModalCancelar] = useState(new Animated.Value(0)); 



  const validarCampos = () => {
    if (!nombres || !apellidos || !marcaAuto || !colorAuto || !placa || !telefono) {
      Alert.alert("Campos incompletos", "Por favor llena todos los campos.");
      return false;
    }
    return true;
  };

  const mostrarAnimacionExito = () => {
    setMostrarModalExito(true);
    escalaModal.setValue(0);
    progresoAncho.setValue(0);

    Animated.spring(escalaModal, { toValue: 1, tension: 50, friction: 7, useNativeDriver: true }).start();
    Animated.timing(progresoAncho, { toValue: 1, duration: 2000, useNativeDriver: true }).start();

    setTimeout(() => {
      setMostrarModalExito(false);
      router.replace("/principal");
    }, 2000);
  };

    const confirmarCancelar = () => {
      console.log("Presionó cancelar"); // 👈 agrega esto
      if (nombres || apellidos || marcaAuto || colorAuto || placa || telefono) {
        setMostrarModalCancelar(true);
        escalaModalCancelar.setValue(0);
        Animated.spring(escalaModalCancelar, {
          toValue: 1,
          tension: 50,
          friction: 7,
          useNativeDriver: true,
        }).start();
      } else {
        router.back();
      }
    };

    const cancelarRegistro = () => {
      setMostrarModalCancelar(false);
      router.back(); // Regresa a la pantalla anterior
    };

    const cerrarModalCancelar = () => {
      setMostrarModalCancelar(false); // Solo cierra el modal
    };

  const validarSoloLetras = (texto: string) => {
    return texto.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑ\s]/g, '');
  };

  const validarSoloNumeros = (texto: string) => {
    return texto.replace(/[^0-9]/g, '');
  };

  const formatearPlaca = (texto: string) => {
    let placaLimpia = texto.replace(/[^a-zA-Z0-9-]/g, '').toUpperCase();
    if (placaLimpia.length > 3 && !placaLimpia.includes('-')) {
      const letras = placaLimpia.substring(0, 3);
      const numeros = placaLimpia.substring(3, 7);
      return `${letras}-${numeros}`;
    }
    return placaLimpia;
  };

  const formatearTelefono = (texto: string) => {
    const numeros = validarSoloNumeros(texto);
    if (numeros.startsWith('593')) {
      const resto = numeros.substring(3, 13);
      if (resto.length <= 3) return `593 ${resto}`;
      if (resto.length <= 6) return `593 ${resto.substring(0, 3)} ${resto.substring(3)}`;
      return `593 ${resto.substring(0, 3)} ${resto.substring(3, 6)} ${resto.substring(6, 10)}`;
    } else {
      if (numeros.length <= 3) return `593 ${numeros}`;
      if (numeros.length <= 6) return `593 ${numeros.substring(0, 3)} ${numeros.substring(3)}`;
      return `593 ${numeros.substring(0, 3)} ${numeros.substring(3, 6)} ${numeros.substring(6, 10)}`;
    }
  };

  const enviarFormulario = async () => {
    if (!validarCampos()) return;
    setEnviando(true);

    try {
      const usuarioActual = await Almacenamiento.obtenerUsuarioActual();
        if (!usuarioActual || !usuarioActual.uid) {
          Alert.alert("Error", "Debes iniciar sesión antes de registrar un conductor.");
          setEnviando(false);
          return;
        }

        const datosConductor: Conductor = {
          usuario_id: usuarioActual.uid, // ahora seguro que es string
          autocamico: usuarioActual.email ?? "",
          nombres: nombres.trim(),
          apellidos: apellidos.trim(),
          marca_auto: marcaAuto.trim(),
          color_auto: colorAuto.trim(),
          placa: placa.trim(),
          telefono: telefono.trim(),
          asientos_disponibles: 4,
          rating: 5.0,
          viajes_completados: 0,
          fecha_creacion: new Date().toISOString(),
        };

      // Verificamos si ya existe un conductor con ese UID
      const q = query(refs.conductores, orderByChild("usuario_id"), equalTo(usuarioActual.uid));
      const snapshot = await get(q);

      if (snapshot.exists()) {
        Alert.alert("Atención", "Ya has registrado un conductor con este usuario.");
        setEnviando(false);
        return;
      }

      const nuevoRef = push(refs.conductores);
      await set(nuevoRef, datosConductor);
      await Almacenamiento.guardarConductor(datosConductor);

      const usuarioActualizado = { ...usuarioActual, rol: "conductor", esConductor: true };
      await Almacenamiento.guardarUsuarioActual(usuarioActualizado);

      mostrarAnimacionExito();
    } catch (error) {
      console.error("Error al registrar conductor:", error);
      Alert.alert("Error", "No se pudo registrar el conductor.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <View style={styles.contenedor}>
      <ScrollView style={styles.contenido} showsVerticalScrollIndicator={false}>
        <View style={styles.tarjetaFormulario}>
          <View style={styles.contenedorIcono}>
            <Car size={48} color="#00B0FF" />
          </View>

          <Text style={styles.titulo}>Registro de Conductor</Text>
          <Text style={styles.subtitulo}>Completa tu perfil para comenzar a compartir rutas.</Text>

          {/* Inputs */}
          <View style={styles.contenedorInput}>
            <Text style={styles.etiquetaInput}>Nombres *</Text>
            <View style={styles.contenedorInputInterno}>
              <User size={20} color="#90A4AE" style={styles.iconoInput} />
              <TextInput
                style={styles.input}
                placeholder="Ej: Juan Carlos"
                placeholderTextColor="#90A4AE"
                value={nombres}
                onChangeText={(text) => setNombres(validarSoloLetras(text))}
                maxLength={80}
              />
            </View>
          </View>

          <View style={styles.contenedorInput}>
            <Text style={styles.etiquetaInput}>Apellidos *</Text>
            <View style={styles.contenedorInputInterno}>
              <User size={20} color="#90A4AE" style={styles.iconoInput} />
              <TextInput
                style={styles.input}
                placeholder="Ej: Pérez González"
                placeholderTextColor="#90A4AE"
                value={apellidos}
                onChangeText={(text) => setApellidos(validarSoloLetras(text))}
                maxLength={80}
              />
            </View>
          </View>

          <View style={styles.contenedorInput}>
            <Text style={styles.etiquetaInput}>Marca del Auto *</Text>
            <View style={styles.contenedorInputInterno}>
              <Car size={20} color="#90A4AE" style={styles.iconoInput} />
              <TextInput
                style={styles.input}
                placeholder="Ej: Toyota"
                placeholderTextColor="#90A4AE"
                value={marcaAuto}
                onChangeText={setMarcaAuto}
                maxLength={30}
              />
            </View>
          </View>

          <View style={styles.contenedorInput}>
            <Text style={styles.etiquetaInput}>Color del Auto *</Text>
            <View style={styles.contenedorInputInterno}>
              <Palette size={20} color="#90A4AE" style={styles.iconoInput} />
              <TextInput
                style={styles.input}
                placeholder="Ej: Blanco"
                placeholderTextColor="#90A4AE"
                value={colorAuto}
                onChangeText={(text) => setColorAuto(validarSoloLetras(text))}
                maxLength={15}
              />
            </View>
          </View>

          <View style={styles.contenedorInput}>
            <Text style={styles.etiquetaInput}>Placa *</Text>
            <View style={styles.contenedorInputInterno}>
              <Badge size={20} color="#90A4AE" style={styles.iconoInput} />
              <TextInput
                style={styles.input}
                placeholder="ABC-1234"
                placeholderTextColor="#90A4AE"
                value={placa}
                onChangeText={(text) => setPlaca(formatearPlaca(text))}
                maxLength={8}
                autoCapitalize="characters"
              />
            </View>
          </View>

          <View style={styles.contenedorInput}>
            <Text style={styles.etiquetaInput}>Teléfono *</Text>
            <View style={styles.contenedorInputInterno}>
              <Phone size={20} color="#90A4AE" style={styles.iconoInput} />
              <TextInput
                style={styles.input}
                placeholder="593 099 123 4567"
                placeholderTextColor="#90A4AE"
                value={telefono}
                onChangeText={(text) => setTelefono(formatearTelefono(text))}
                keyboardType="phone-pad"
                maxLength={17}
              />
            </View>
          </View>

          {/* Sección Informativa */}
          <View style={styles.seccionInfo}>
            <Text style={styles.tituloInfo}>¿Cómo funciona?</Text>
            <View style={styles.itemInfo}>
              <MapPin size={20} color="#00B0FF" />
              <Text style={styles.textoInfo}>Publica tus rutas diarias a la PUCE</Text>
            </View>
            <View style={styles.itemInfo}>
              <Users size={20} color="#00B0FF" />
              <Text style={styles.textoInfo}>Comparte costos con otros estudiantes</Text>
            </View>
            <View style={styles.itemInfo}>
              <Clock size={20} color="#00B0FF" />
              <Text style={styles.textoInfo}>Define horarios que se adapten a tu clase</Text>
            </View>
            <View style={styles.itemInfo}>
              <Car size={20} color="#00B0FF" />
              <Text style={styles.textoInfo}>Gana dinero extra mientras vas a la universidad</Text>
            </View>
          </View>

          {/* Botón de Registro */}
            <TouchableOpacity
              style={[styles.botonEnviar, enviando && styles.botonEnviarDeshabilitado]}
              onPress={enviarFormulario}
              disabled={enviando}
            >
              <Text style={styles.textoBotonEnviar}>
                {enviando ? "Procesando..." : "Registrar"}
              </Text>
            </TouchableOpacity>

            {/* 🔹 Botón Cancelar con modal de confirmación */}
            <TouchableOpacity
              style={[styles.botonEnviar, { backgroundColor: "#FF5252", marginTop: 12 }]}
              onPress={confirmarCancelar} // ✅ Llama al modal
            >
              <Text style={styles.textoBotonEnviar}>Cancelar</Text>
            </TouchableOpacity>
            </View>
            </ScrollView>

            {/* Modal de Éxito */}
            <Modal visible={mostrarModalExito} transparent animationType="fade">
              <View style={styles.overlayModal}>
                <Animated.View style={[styles.modalExito, { transform: [{ scale: escalaModal }] }]}>
                  <View style={styles.iconoExito}>
                    <CheckCircle size={36} color="#000000" />
                  </View>
                  <Text style={styles.tituloExito}>¡Conductor Registrado!</Text>
                  <Text style={styles.mensajeExito}>
                    Tu perfil de conductor ha sido creado exitosamente
                  </Text>
                  <Text style={styles.descripcionExito}>
                    Ahora puedes comenzar a publicar tus rutas y compartir viajes con la comunidad PUCE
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

            {/* 🔹 Modal Cancelar */}
            <Modal visible={mostrarModalCancelar} transparent animationType="fade">
              <View style={styles.overlayModal}>
                <Animated.View
                  style={[
                    styles.modalCerrarSesion, // puedes usar este mismo estilo o crear uno nuevo
                    { transform: [{ scale: escalaModalCancelar }] },
                  ]}
                >
                  <Text style={styles.tituloModalCerrar}>¿Estás seguro de cancelar?</Text>
                  <Text style={styles.textoModalCerrar}>
                    Se perderán todos los datos ingresados en el formulario si sales ahora.
                  </Text>

                  <View style={styles.botonesModalCerrar}>
                    <TouchableOpacity
                      style={styles.botonModalCancelar}
                      onPress={cancelarRegistro} // ✅ Confirma cancelación
                    >
                      <Text style={styles.textoBotonModal}>Sí, salir</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.botonModalCerrar}
                      onPress={cerrarModalCancelar} // ❌ Cierra sin cancelar
                    >
                      <Text style={styles.textoBotonModal}>Continuar</Text>
                    </TouchableOpacity>
                  </View>
                </Animated.View>
              </View>
            </Modal>
            </View>

              );
}
interface Conductor {
  usuario_id: string;
  autocamico: string;
  nombres: string;
  apellidos: string;
  marca_auto: string;
  color_auto: string;
  placa: string;
  telefono: string;
  asientos_disponibles: number;
  rating: number;
  viajes_completados: number;
  fecha_creacion: string;
}

const styles = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: "#000000" },
  contenido: { flex: 1, padding: 20 },
  tarjetaFormulario: {
    backgroundColor: "#1A1A1A",
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: "#2A2A2A",
  },
  contenedorIcono: { alignItems: "center", marginBottom: 20 },
  titulo: { fontSize: 24, fontWeight: "bold", color: "#FFFFFF", textAlign: "center", marginBottom: 8 },
  subtitulo: { fontSize: 14, color: "#90A4AE", textAlign: "center", marginBottom: 30, lineHeight: 20 },
  contenedorInput: { marginBottom: 20 },
  etiquetaInput: { fontSize: 14, fontWeight: "600", color: "#00B0FF", marginBottom: 8 },
  contenedorInputInterno: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#2A2A2A",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#37474F",
  },
  iconoInput: { padding: 12 },
  input: { flex: 1, padding: 12, fontSize: 16, color: "#FFFFFF" },
  botonEnviar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#00B0FF",
    padding: 16,
    borderRadius: 12,
    marginTop: 10,
  },
  botonEnviarDeshabilitado: { opacity: 0.6 },
  textoBotonEnviar: { color: "#000000", fontSize: 16, fontWeight: "bold" },

  // Modal
  overlayModal: { flex: 1, backgroundColor: "rgba(0, 0, 0, 0.8)", justifyContent: "center", alignItems: "center", padding: 24 },
  modalExito: { backgroundColor: "#1A1A1A", borderRadius: 24, padding: 32, alignItems: "center", borderWidth: 1, borderColor: "#00B0FF", width: "100%", maxWidth: 320 },
  iconoExito: { width: 80, height: 80, borderRadius: 40, backgroundColor: "#00B0FF", justifyContent: "center", alignItems: "center", marginBottom: 20 },
  tituloExito: { fontSize: 24, fontWeight: "bold", color: "#FFFFFF", textAlign: "center", marginBottom: 12, letterSpacing: 1 },
  mensajeExito: { fontSize: 16, color: "#FFFFFF", textAlign: "center", marginBottom: 8, lineHeight: 22, fontWeight: "600" },
  descripcionExito: { fontSize: 14, color: "#90A4AE", textAlign: "center", marginBottom: 24, lineHeight: 20 },
  barraCarga: { width: "100%", height: 4, backgroundColor: "#2A2A2A", borderRadius: 2, overflow: "hidden", marginBottom: 16 },
  progresoCarga: { height: "100%", backgroundColor: "#00B0FF", borderRadius: 2, width: "100%" },
  textoRedireccion: { fontSize: 14, color: "#90A4AE", fontStyle: "italic" },

  // Sección informativa
  seccionInfo: {
    backgroundColor: "rgba(0, 176, 255, 0.1)",
    borderRadius: 12,
    padding: 16,
    marginTop: 10,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "rgba(0, 176, 255, 0.3)",
  },
  tituloInfo: { fontSize: 16, fontWeight: "bold", color: "#00B0FF", marginBottom: 12 },
  itemInfo: { flexDirection: "row", alignItems: "center", marginBottom: 8, gap: 12 },
  textoInfo: { fontSize: 14, color: "#90A4AE", flex: 1 },

  botonCancelar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "#FF5252",
      padding: 16,
      borderRadius: 12,
      marginTop: 10,
    },
    textoBotonCancelar: {
      color: "#FFFFFF",
      fontSize: 16,
      fontWeight: "bold",
    },

    modalCerrarSesion: {
    backgroundColor: "#1A1A1A",
    borderRadius: 24,
    padding: 32,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#00B0FF",
    width: "100%",
    maxWidth: 320,
  },
  tituloModalCerrar: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#FFFFFF",
    textAlign: "center",
    marginBottom: 12,
  },
  textoModalCerrar: {
    fontSize: 14,
    color: "#90A4AE",
    textAlign: "center",
    marginBottom: 24,
    lineHeight: 20,
  },
  botonesModalCerrar: {
    flexDirection: "row",
    gap: 12,
    width: "100%",
  },
  botonModalCancelar: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    backgroundColor: "#FF5252",
    alignItems: "center",
  },
  botonModalCerrar: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    backgroundColor: "#37474F",
    alignItems: "center",
  },
  textoBotonModal: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "bold",
  },
});
