import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  Badge,
  Car,
  Car as CarIcon,
  CheckCircle,
  Clock,
  MapPin,
  Palette,
  Phone,
  User,
  Users
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  Alert,
  Animated,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { Almacenamiento } from '../utils/almacenamiento';

// Interfaces para tipado
interface DatosConductor {
  nombres: string;
  apellidos: string;
  marcaAuto: string;
  colorAuto: string;
  placa: string;
  telefono: string;
}

interface ConductorGuardado {
  nombre: string;
  marcaAuto: string;
  colorAuto: string;
  placa: string;
  telefono: string;
  asientosDisponibles: number;
  rutas: any[];
  rating: number;
  viajesCompletados: number;
}

export default function PantallaRegistroConductor() {
  const router = useRouter();
  const { control, handleSubmit, formState: { errors }, setValue, watch } = useForm<DatosConductor>();
  const [enviando, setEnviando] = useState(false);
  const [mostrarModalExito, setMostrarModalExito] = useState(false);
  const [escalaModal] = useState(new Animated.Value(0));
  const [progresoAncho] = useState(new Animated.Value(0));
  const [esEdicion, setEsEdicion] = useState(false);
  const [datosExistentes, setDatosExistentes] = useState<DatosConductor | null>(null);

  // Cargar datos existentes al montar el componente
  useEffect(() => {
    cargarDatosExistentes();
  }, []);

  const cargarDatosExistentes = async () => {
    try {
      const conductor = await Almacenamiento.obtenerConductor();
      if (conductor) {
        setEsEdicion(true);
        
        // Separar el nombre completo en nombres y apellidos
        const partesNombre = conductor.nombre.split(' ');
        let nombres = '';
        let apellidos = '';
        
        if (partesNombre.length >= 2) {
          // Asumimos que los primeros dos elementos son nombres y los últimos dos son apellidos
          nombres = partesNombre.slice(0, 2).join(' ');
          apellidos = partesNombre.slice(2).join(' ');
        } else {
          nombres = conductor.nombre;
        }

        const datosFormulario: DatosConductor = {
          nombres: nombres,
          apellidos: apellidos,
          marcaAuto: conductor.marcaAuto || '',
          colorAuto: conductor.colorAuto || '',
          placa: conductor.placa || '',
          telefono: conductor.telefono || ''
        };

        setDatosExistentes(datosFormulario);

        // Llenar el formulario con los datos existentes
        Object.entries(datosFormulario).forEach(([key, value]) => {
          setValue(key as keyof DatosConductor, value);
        });
      }
    } catch (error) {
      console.log('No hay datos existentes de conductor');
    }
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
      router.push('/principal');
    }, 2000);
  };

  // Función para validar solo letras y espacios
  const validarSoloLetras = (texto: string): string => {
    return texto.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑ\s]/g, '');
  };

  // Función para validar solo números
  const validarSoloNumeros = (texto: string): string => {
    return texto.replace(/[^0-9]/g, '');
  };

  // Función para formatear placa (ABC-1234)
  const formatearPlaca = (texto: string): string => {
    // Remover caracteres no permitidos (solo letras, números y guión)
    let placaLimpia = texto.replace(/[^a-zA-Z0-9-]/g, '');
    
    // Convertir a mayúsculas
    placaLimpia = placaLimpia.toUpperCase();
    
    // Si tiene más de 3 caracteres y no tiene guión, agregarlo después del tercer carácter
    if (placaLimpia.length > 3 && !placaLimpia.includes('-')) {
      const letras = placaLimpia.substring(0, 3);
      const numeros = placaLimpia.substring(3, 7);
      return `${letras}-${numeros}`;
    }
    
    return placaLimpia;
  };

  // Función para formatear teléfono con código de Ecuador
  const formatearTelefono = (texto: string): string => {
    const numeros = validarSoloNumeros(texto);
    
    // Si empieza con 593, lo mantenemos
    if (numeros.startsWith('593')) {
      const restoNumeros = numeros.substring(3, 13); // Máximo 10 dígitos después del 593
      if (restoNumeros.length === 0) return '593';
      if (restoNumeros.length <= 3) return `593 ${restoNumeros}`;
      if (restoNumeros.length <= 6) return `593 ${restoNumeros.substring(0, 3)} ${restoNumeros.substring(3)}`;
      return `593 ${restoNumeros.substring(0, 3)} ${restoNumeros.substring(3, 6)} ${restoNumeros.substring(6, 10)}`;
    } else {
      // Si no empieza con 593, asumimos que son los 10 dígitos locales
      if (numeros.length <= 3) return `593 ${numeros}`;
      if (numeros.length <= 6) return `593 ${numeros.substring(0, 3)} ${numeros.substring(3)}`;
      return `593 ${numeros.substring(0, 3)} ${numeros.substring(3, 6)} ${numeros.substring(6, 10)}`;
    }
  };

  const enviarFormulario = async (datos: DatosConductor) => {
    setEnviando(true);
    
    // Simular envío de formulario
    setTimeout(() => {
      setEnviando(false);
      
      // Crear nombre completo uniendo nombres y apellidos
      const nombreCompleto = `${datos.nombres.trim()} ${datos.apellidos.trim()}`.trim();

      // Crear objeto con los datos del conductor
      const datosConductor: ConductorGuardado = {
        nombre: nombreCompleto,
        marcaAuto: datos.marcaAuto.trim(),
        colorAuto: datos.colorAuto.trim(),
        placa: datos.placa.trim(),
        telefono: datos.telefono.replace(/\s/g, ''), // Remover espacios
        asientosDisponibles: 4, // Valor por defecto
        rutas: [],
        rating: 5.0,
        viajesCompletados: 0
      };

      // Guardar en almacenamiento
      Almacenamiento.guardarConductor(datosConductor);

      mostrarAnimacionExito();
    }, 2000);
  };

  const confirmarCancelar = () => {
    if (esEdicion) {
      Alert.alert(
        '¿Descartar cambios?',
        'Tienes cambios sin guardar. ¿Estás seguro de que quieres salir?',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Salir', style: 'destructive', onPress: () => router.back() }
        ]
      );
    } else {
      router.back();
    }
  };

  // Efecto para establecer el código de país por defecto
  useEffect(() => {
    if (!watch('telefono')) {
      setValue('telefono', '593');
    }
  }, []);

  return (
    <View style={styles.contenedor}>
      {/* Encabezado */}
      <View style={styles.encabezado}>
        <TouchableOpacity 
          style={styles.botonVolver}
          onPress={confirmarCancelar}
        >
          <ArrowLeft size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.tituloEncabezado}>
          {esEdicion ? 'Editar Perfil' : 'Registro de Conductor'}
        </Text>
        <View style={styles.espacioVacio} />
      </View>

      <ScrollView style={styles.contenido} showsVerticalScrollIndicator={false}>
        <View style={styles.tarjetaFormulario}>
          <View style={styles.contenedorIcono}>
            <CarIcon size={48} color="#00B0FF" />
          </View>
          
          <Text style={styles.titulo}>
            {esEdicion ? 'Actualiza tu perfil' : 'Completa tu perfil de conductor'}
          </Text>
          <Text style={styles.subtitulo}>
            {esEdicion 
              ? 'Modifica la información de tu vehículo y datos personales'
              : 'Conviértete en conductor y comienza a compartir tus rutas con la comunidad PUCE'
            }
          </Text>

          {/* Nombres */}
          <View style={styles.contenedorInput}>
            <Text style={styles.etiquetaInput}>Nombres *</Text>
            <View style={styles.contenedorInputInterno}>
              <User size={20} color="#90A4AE" style={styles.iconoInput} />
              <Controller
                control={control}
                name="nombres"
                rules={{ 
                  required: 'Los nombres son requeridos',
                  minLength: { value: 10, message: 'Mínimo 10 caracteres' },
                  maxLength: { value: 80, message: 'Máximo 80 caracteres' },
                  pattern: {
                    value: /^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]{10,80}$/,
                    message: 'Solo se permiten letras y espacios'
                  }
                }}
                render={({ field: { onChange, value } }) => (
                  <TextInput
                    style={styles.input}
                    placeholder="Ej: Juan Carlos"
                    placeholderTextColor="#90A4AE"
                    value={value}
                    onChangeText={(text) => {
                      const textoLimpio = validarSoloLetras(text);
                      onChange(textoLimpio);
                    }}
                    maxLength={80}
                  />
                )}
              />
            </View>
            <View style={styles.contenedorContador}>
              <Text style={styles.textoContador}>
                {watch('nombres')?.length || 0}/80
              </Text>
            </View>
            {errors.nombres && (
              <Text style={styles.textoError}>{String(errors.nombres.message)}</Text>
            )}
          </View>

          {/* Apellidos */}
          <View style={styles.contenedorInput}>
            <Text style={styles.etiquetaInput}>Apellidos *</Text>
            <View style={styles.contenedorInputInterno}>
              <User size={20} color="#90A4AE" style={styles.iconoInput} />
              <Controller
                control={control}
                name="apellidos"
                rules={{ 
                  required: 'Los apellidos son requeridos',
                  minLength: { value: 10, message: 'Mínimo 10 caracteres' },
                  maxLength: { value: 80, message: 'Máximo 80 caracteres' },
                  pattern: {
                    value: /^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]{10,80}$/,
                    message: 'Solo se permiten letras y espacios'
                  }
                }}
                render={({ field: { onChange, value } }) => (
                  <TextInput
                    style={styles.input}
                    placeholder="Ej: Pérez González"
                    placeholderTextColor="#90A4AE"
                    value={value}
                    onChangeText={(text) => {
                      const textoLimpio = validarSoloLetras(text);
                      onChange(textoLimpio);
                    }}
                    maxLength={80}
                  />
                )}
              />
            </View>
            <View style={styles.contenedorContador}>
              <Text style={styles.textoContador}>
                {watch('apellidos')?.length || 0}/80
              </Text>
            </View>
            {errors.apellidos && (
              <Text style={styles.textoError}>{String(errors.apellidos.message)}</Text>
            )}
          </View>

          {/* Marca del Auto */}
          <View style={styles.contenedorInput}>
            <Text style={styles.etiquetaInput}>Marca del Auto *</Text>
            <View style={styles.contenedorInputInterno}>
              <Car size={20} color="#90A4AE" style={styles.iconoInput} />
              <Controller
                control={control}
                name="marcaAuto"
                rules={{ 
                  required: 'La marca del auto es requerida',
                  minLength: { value: 2, message: 'Mínimo 2 caracteres' },
                  maxLength: { value: 30, message: 'Máximo 30 caracteres' }
                }}
                render={({ field: { onChange, value } }) => (
                  <TextInput
                    style={styles.input}
                    placeholder="Ej: Toyota, Hyundai,..."
                    placeholderTextColor="#90A4AE"
                    value={value}
                    onChangeText={onChange}
                    maxLength={30}
                  />
                )}
              />
            </View>
            <View style={styles.contenedorContador}>
              <Text style={styles.textoContador}>
                {watch('marcaAuto')?.length || 0}/30
              </Text>
            </View>
            {errors.marcaAuto && (
              <Text style={styles.textoError}>{String(errors.marcaAuto.message)}</Text>
            )}
          </View>

          {/* Color del Auto */}
          <View style={styles.contenedorInput}>
            <Text style={styles.etiquetaInput}>Color del Auto *</Text>
            <View style={styles.contenedorInputInterno}>
              <Palette size={20} color="#90A4AE" style={styles.iconoInput} />
              <Controller
                control={control}
                name="colorAuto"
                rules={{ 
                  required: 'El color es requerido',
                  minLength: { value: 3, message: 'Mínimo 3 caracteres' },
                  maxLength: { value: 15, message: 'Máximo 15 caracteres' },
                  pattern: {
                    value: /^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]{3,15}$/,
                    message: 'Solo se permiten letras'
                  }
                }}
                render={({ field: { onChange, value } }) => (
                  <TextInput
                    style={styles.input}
                    placeholder="Ej: Blanco, Negro, Rojo..."
                    placeholderTextColor="#90A4AE"
                    value={value}
                    onChangeText={(text) => {
                      const textoLimpio = validarSoloLetras(text);
                      onChange(textoLimpio);
                    }}
                    maxLength={15}
                  />
                )}
              />
            </View>
            <View style={styles.contenedorContador}>
              <Text style={styles.textoContador}>
                {watch('colorAuto')?.length || 0}/15
              </Text>
            </View>
            {errors.colorAuto && (
              <Text style={styles.textoError}>{String(errors.colorAuto.message)}</Text>
            )}
          </View>

          {/* Placa del Vehículo */}
          <View style={styles.contenedorInput}>
            <Text style={styles.etiquetaInput}>Placa del Vehículo *</Text>
            <View style={styles.contenedorInputInterno}>
              <Badge size={20} color="#90A4AE" style={styles.iconoInput} />
              
              <Controller
                control={control}
                name="placa"
                rules={{ 
                  required: 'La placa es requerida',
                  pattern: {
                    value: /^[A-Z]{3}-[0-9]{3,4}$/,
                    message: 'Formato: ABC-1234 (3 letras, guión, 3-4 números)'
                  }
                }}
                render={({ field: { onChange, value } }) => (
                  <TextInput
                    style={styles.input}
                    placeholder="Ej: ABC-1234"
                    placeholderTextColor="#90A4AE"
                    value={value}
                    onChangeText={(text) => {
                      const placaFormateada = formatearPlaca(text);
                      onChange(placaFormateada);
                    }}
                    autoCapitalize="characters"
                    maxLength={8}
                  />
                )}
              />
            </View>
            {errors.placa && (
              <Text style={styles.textoError}>{String(errors.placa.message)}</Text>
            )}
          </View>

          {/* Teléfono de Contacto */}
          <View style={styles.contenedorInput}>
            <Text style={styles.etiquetaInput}>Teléfono de Contacto *</Text>
            <View style={styles.contenedorInputInterno}>
              <Phone size={20} color="#90A4AE" style={styles.iconoInput} />
              <Controller
                control={control}
                name="telefono"
                rules={{ 
                  required: 'El teléfono es requerido',
                  validate: {
                    longitud: (value) => {
                      const numeros = value.replace(/\s/g, '');
                      return numeros.length === 13 || 'Debe tener 10 dígitos después del 593';
                    }
                  }
                }}
                render={({ field: { onChange, value } }) => (
                  <TextInput
                    style={styles.input}
                    placeholder="593 099 123 4567"
                    placeholderTextColor="#90A4AE"
                    value={value}
                    onChangeText={(text) => {
                      const telefonoFormateado = formatearTelefono(text);
                      onChange(telefonoFormateado);
                    }}
                    keyboardType="phone-pad"
                    maxLength={17} // 593 + espacio + 3 + espacio + 3 + espacio + 4
                  />
                )}
              />
            </View>
            <Text style={styles.textoAyuda}>
              Formato: 593 + 10 dígitos (ej: 593 099 123 4567)
            </Text>
            {errors.telefono && (
              <Text style={styles.textoError}>{String(errors.telefono.message)}</Text>
            )}
          </View>

          {/* Información Adicional */}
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
              <CarIcon size={20} color="#00B0FF" />
              <Text style={styles.textoInfo}>Gana dinero extra mientras vas a la universidad</Text>
            </View>
          </View>

          {/* Botón de Envío */}
          <TouchableOpacity 
            style={[styles.botonEnviar, enviando && styles.botonEnviarDeshabilitado]}
            onPress={handleSubmit(enviarFormulario)}
            disabled={enviando}
          >
            {enviando ? (
              <Text style={styles.textoBotonEnviar}>Procesando...</Text>
            ) : (
              <>
                <CheckCircle size={20} color="#000000" />
                <Text style={styles.textoBotonEnviar}>
                  {esEdicion ? 'Actualizar Perfil' : 'Completar Registro'}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Modal de Éxito */}
      <Modal
        visible={mostrarModalExito}
        transparent={true}
        animationType="fade"
      >
        <View style={styles.overlayModal}>
          <Animated.View 
            style={[
              styles.modalExito,
              {
                transform: [{ scale: escalaModal }]
              }
            ]}
          >
            <View style={styles.iconoExito}>
              <CheckCircle size={36} color="#000000" />
            </View>
            <Text style={styles.tituloExito}>
              {esEdicion ? '¡Perfil Actualizado!' : '¡Conductor Registrado!'}
            </Text>
            <Text style={styles.mensajeExito}>
              {esEdicion 
                ? 'Tu perfil de conductor ha sido actualizado exitosamente'
                : 'Tu perfil de conductor ha sido creado exitosamente'
              }
            </Text>
            <Text style={styles.descripcionExito}>
              Ahora puedes comenzar a publicar tus rutas y compartir viajes con la comunidad PUCE
            </Text>
            <View style={styles.barraCarga}>
              <Animated.View 
                style={[
                  styles.progresoCarga,
                  {
                    transform: [{
                      scaleX: progresoAncho
                    }]
                  }
                ]} 
              />
            </View>
            <Text style={styles.textoRedireccion}>Redirigiendo al inicio...</Text>
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    flex: 1,
    backgroundColor: '#000000',
  },
  encabezado: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 20,
    backgroundColor: '#1A1A1A',
  },
  botonVolver: {
    padding: 8,
  },
  tituloEncabezado: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  espacioVacio: {
    width: 40,
  },
  contenido: {
    flex: 1,
    padding: 20,
  },
  tarjetaFormulario: {
    backgroundColor: '#1A1A1A',
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  contenedorIcono: {
    alignItems: 'center',
    marginBottom: 20,
  },
  titulo: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitulo: {
    fontSize: 14,
    color: '#90A4AE',
    textAlign: 'center',
    marginBottom: 30,
    lineHeight: 20,
  },
  contenedorInput: {
    marginBottom: 20,
  },
  etiquetaInput: {
    fontSize: 14,
    fontWeight: '600',
    color: '#00B0FF',
    marginBottom: 8,
  },
  contenedorInputInterno: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2A2A2A',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#37474F',
  },
  iconoInput: {
    padding: 12,
  },
  input: {
    flex: 1,
    padding: 12,
    fontSize: 16,
    color: '#FFFFFF',
  },
  contenedorContador: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 4,
  },
  textoContador: {
    fontSize: 12,
    color: '#90A4AE',
  },
  textoAyuda: {
    fontSize: 12,
    color: '#90A4AE',
    marginTop: 4,
    fontStyle: 'italic',
  },
  textoError: {
    color: '#FF5252',
    fontSize: 12,
    marginTop: 4,
  },
  seccionInfo: {
    backgroundColor: 'rgba(0, 176, 255, 0.1)',
    borderRadius: 12,
    padding: 16,
    marginTop: 10,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(0, 176, 255, 0.3)',
  },
  tituloInfo: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#00B0FF',
    marginBottom: 12,
  },
  itemInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 12,
  },
  textoInfo: {
    fontSize: 14,
    color: '#90A4AE',
    flex: 1,
  },
  botonEnviar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#00B0FF',
    padding: 16,
    borderRadius: 12,
    marginTop: 10,
    gap: 8,
  },
  botonEnviarDeshabilitado: {
    opacity: 0.6,
  },
  textoBotonEnviar: {
    color: '#000000',
    fontSize: 16,
    fontWeight: 'bold',
  },
  // Estilos del modal de éxito
  overlayModal: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalExito: {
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
    maxWidth: 320,
  },
  iconoExito: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#00B0FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  tituloExito: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 12,
    letterSpacing: 1,
  },
  mensajeExito: {
    fontSize: 16,
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 8,
    lineHeight: 22,
    fontWeight: '600',
  },
  descripcionExito: {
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
});