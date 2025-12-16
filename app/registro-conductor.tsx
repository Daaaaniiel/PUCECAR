import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { equalTo, get, orderByChild, query } from "firebase/database";
import {
  ArrowLeft,
  Badge,
  Camera,
  Car,
  Car as CarIcon,
  CheckCircle,
  Clock,
  MapPin,
  Palette,
  Phone,
  Scan,
  User,
  Users,
  X
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  ActivityIndicator,
  Alert,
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
import { refs } from '../firebase/db';
import { Almacenamiento } from '../utils/almacenamiento';

const { height: screenHeight } = Dimensions.get('window');

// Interfaces para tipado - CORREGIDAS para coincidir con almacenamiento.ts
interface DatosConductor {
  nombres: string;
  apellidos: string;
  marcaAuto: string;
  colorAuto: string;
  placa: string;
  telefono: string;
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

// Servicio OCR usando OCR.space (PLAN GRATUITO - 25,000 requests/mes)
class OCRService {
  private static readonly API_URL = 'https://api.ocr.space/parse/image';
  // API Key gratuita de OCR.space - 25,000 requests por mes
  private static readonly API_KEY = 'K82717777588957';

  static async extraerPlacaDesdeImagen(base64Image: string): Promise<string> {
    try {
      console.log('Enviando imagen...');
      
      const formData = new FormData();
      
      // Para OCR.space, enviamos la imagen en base64 directamente
      formData.append('base64Image', `data:image/jpeg;base64,${base64Image}`);
      formData.append('apikey', this.API_KEY);
      formData.append('language', 'spa'); // Español para mejor reconocimiento
      formData.append('isOverlayRequired', 'false');
      formData.append('isTable', 'false');
      formData.append('scale', 'true');
      formData.append('OCREngine', '2'); // Motor 2 es más preciso

      console.log('Enviando solicitud...');
      
      const response = await fetch(this.API_URL, {
        method: 'POST',
        body: formData,
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      console.log('Response status:', response.status);
      
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Error en la API: ${response.status}`);
      }

      const data = await response.json();
      console.log('Response data:', JSON.stringify(data, null, 2));

      // Verificar si la API retornó un error
      if (data.IsErroredOnProcessing) {
        throw new Error(data.ErrorMessage || 'Error en el procesamiento de OCR');
      }

      const textoCompleto = this.extraerTextoDeResultadoOCRspace(data);
      
      if (!textoCompleto) {
        throw new Error('No se detectó texto en la imagen');
      }

      console.log('Texto detectado:', textoCompleto);
      
      const placa = this.extraerPlacaDesdeTexto(textoCompleto);
      
      if (!placa) {
        throw new Error('No se pudo identificar una placa válida en la imagen. Texto detectado: ' + textoCompleto);
      }

      console.log('Placa extraída:', placa);
      return placa;
      
    } catch (error) {
      throw new Error('Error al procesar la imagen: ' + (error instanceof Error ? error.message : 'Error desconocido'));
    }
  }

  private static extraerTextoDeResultadoOCRspace(data: any): string {
    try {
      // OCR.space devuelve el texto en data.ParsedResults[0].ParsedText
      if (data?.ParsedResults && data.ParsedResults.length > 0) {
        const parsedResult = data.ParsedResults[0];
        if (parsedResult.ParsedText) {
          const textoLimpio = parsedResult.ParsedText.replace(/\r\n/g, ' ').replace(/\s+/g, ' ').trim();
          console.log('Texto limpio extraído:', textoLimpio);
          return textoLimpio;
        }
      }
      
      return '';
      
    } catch (error) {
      return '';
    }
  }

  private static extraerPlacaDesdeTexto(texto: string): string | null {
    console.log('🔎 Buscando patrón de placa en:', texto);
    
    // Patrones para placas ecuatorianas - MEJORADOS
    const patrones = [
      /[A-Z]{3}-?\d{3,4}/g, // Formato estándar: ABC-123 o ABC-1234
      /[A-Z]{2,3}\s?-?\s?\d{3,4}/g, // Con espacios o guiones
      /PLACA\s*:?\s*([A-Z0-9-]+)/i, // Texto "PLACA: ABC-123"
      /([A-Z]{3}\d{3,4})/g, // Sin guión: ABC123
      /[A-Z]{3}\s?\d{3,4}/g, // Con espacio opcional
      /[A-Z]{2}-\d{3,4}/g, // Formato antiguo
      /[A-Z]{3}[- ]?[0-9]{3,4}/g, // Variaciones con espacio/guion
    ];

    for (const patron of patrones) {
      const coincidencias = texto.match(patron);
      console.log(`Patrón ${patron}:`, coincidencias);
      
      if (coincidencias) {
        for (const coincidencia of coincidencias) {
          const placaLimpia = this.limpiarYFormatearPlaca(coincidencia);
          console.log(`Coincidencia limpia: ${coincidencia} -> ${placaLimpia}`);
          
          if (this.esPlacaValida(placaLimpia)) {
            console.log('Placa válida encontrada:', placaLimpia);
            return placaLimpia;
          }
        }
      }
    }

    console.log('No se encontró patrón de placa válido');
    
    // Intentar búsqueda manual en el texto
    const posiblesPlacas = this.buscarPlacasManualmente(texto);
    if (posiblesPlacas.length > 0) {
      console.log('Posibles placas encontradas manualmente:', posiblesPlacas);
      return posiblesPlacas[0];
    }

    return null;
  }

  private static buscarPlacasManualmente(texto: string): string[] {
    const palabras = texto.split(/\s+/);
    const posiblesPlacas: string[] = [];
    
    for (const palabra of palabras) {
      const placaLimpia = this.limpiarYFormatearPlaca(palabra);
      if (this.esPlacaValida(placaLimpia)) {
        posiblesPlacas.push(placaLimpia);
      }
    }
    
    return posiblesPlacas;
  }

  private static limpiarYFormatearPlaca(texto: string): string {
    // Limpiar caracteres no deseados, mantener letras, números y guiones
    let placaLimpia = texto.replace(/[^A-Z0-9-]/gi, '').toUpperCase();
    
    console.log(`Limpiando placa: ${texto} -> ${placaLimpia}`);
    
    // Asegurar formato con guión si no lo tiene
    if (!placaLimpia.includes('-') && placaLimpia.length >= 6) {
      const letras = placaLimpia.substring(0, 3);
      const numeros = placaLimpia.substring(3);
      placaLimpia = `${letras}-${numeros}`;
      console.log(`Placa formateada: ${placaLimpia}`);
    }
    
    return placaLimpia;
  }

  private static esPlacaValida(placa: string): boolean {
    // Validar formato de placa ecuatoriana: 3 letras + guión + 3-4 números
    const patronPlaca = /^[A-Z]{3}-\d{3,4}$/;
    const esValida = patronPlaca.test(placa);
    console.log(`Validación placa ${placa}: ${esValida}`);
    return esValida;
  }
}

// Componente EscannerPlaca con OCR.space
function EscannerPlaca({ 
  visible, 
  onClose, 
  onPlacaDetectada 
}: { 
  visible: boolean; 
  onClose: () => void; 
  onPlacaDetectada: (placa: string) => void;
}) {
  const [procesando, setProcesando] = useState(false);
  const [pasoActual, setPasoActual] = useState<'instrucciones' | 'seleccionando' | 'procesando' | 'completado'>('instrucciones');
  const [placaDetectada, setPlacaDetectada] = useState('');
  const [imagenSeleccionada, setImagenSeleccionada] = useState<string | null>(null);

  // Solicitar permisos al montar el componente
  useEffect(() => {
    (async () => {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Se necesitan permisos para acceder a la galería');
      }
    })();
  }, []);

  const seleccionarDeGaleria = async () => {
    try {
      setPasoActual('seleccionando');
      
      const resultado = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
        base64: true,
      });

      console.log('📸 Resultado galería:', resultado);

      if (!resultado.canceled && resultado.assets && resultado.assets[0]) {
        const imagen = resultado.assets[0];
        setImagenSeleccionada(imagen.uri);
        await procesarImagen(imagen.base64!);
      } else {
        setPasoActual('instrucciones');
      }
    } catch (error) {
      Alert.alert('Error', 'No se pudo seleccionar la imagen');
      setPasoActual('instrucciones');
    }
  };

  const tomarFoto = async () => {
    try {
      setPasoActual('seleccionando');
      
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Se necesitan permisos para usar la cámara');
        setPasoActual('instrucciones');
        return;
      }

      const resultado = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
        base64: true,
      });

      console.log('📸 Resultado cámara:', resultado);

      if (!resultado.canceled && resultado.assets && resultado.assets[0]) {
        const imagen = resultado.assets[0];
        setImagenSeleccionada(imagen.uri);
        await procesarImagen(imagen.base64!);
      } else {
        setPasoActual('instrucciones');
      }
    } catch (error) {
      Alert.alert('Error', 'No se pudo tomar la foto');
      setPasoActual('instrucciones');
    }
  };

  const procesarImagen = async (base64Image: string) => {
    setProcesando(true);
    setPasoActual('procesando');
    
    try {
      console.log('Procesando imagen...');
      const placa = await OCRService.extraerPlacaDesdeImagen(base64Image);
      
      console.log('Placa detectada correctamente:', placa);
      setPlacaDetectada(placa);
      setPasoActual('completado');
      
      // Esperar un momento para mostrar el resultado y luego cerrar
      setTimeout(() => {
        onPlacaDetectada(placa);
        onClose();
      }, 2000);
      
    } catch (error: any) {
      Alert.alert(
        'Error en escaneo OCR',
        error.message || 'No se pudo detectar la placa. Asegúrate de que esté visible y bien enfocada.',
        [
          { 
            text: 'Reintentar', 
            onPress: () => setPasoActual('instrucciones') 
          },
          { 
            text: 'Cancelar', 
            style: 'cancel',
            onPress: onClose
          }
        ]
      );
      setPasoActual('instrucciones');
    } finally {
      setProcesando(false);
    }
  };

  const renderContenido = () => {
    switch (pasoActual) {
      case 'instrucciones':
        return (
          <View style={styles.pasoContenido}>
            <View style={styles.iconoEscanner}>
              <Scan size={64} color="#00B0FF" />
            </View>
            <Text style={styles.tituloPaso}>Escáner Automático de Placas</Text>
            <Text style={styles.descripcionPaso}>
              Lee las intrucciones antes de empezar
            </Text>
            
            <View style={styles.listaInstrucciones}>
              <Text style={styles.itemInstruccion}>• Enfoca claramente la placa</Text>
              <Text style={styles.itemInstruccion}>• Buena iluminación</Text>
              <Text style={styles.itemInstruccion}>• Placa completa y visible</Text>
              <Text style={styles.itemInstruccion}>• Evita reflejos y sombras</Text>
            </View>

            <View style={styles.contenedorBotonesOpciones}>
              <TouchableOpacity 
                style={[styles.botonOpcion, styles.botonCamara]}
                onPress={tomarFoto}
              >
                <Camera size={32} color="#00B0FF" />
                <Text style={styles.textoBotonOpcion}>Tomar Foto</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={[styles.botonOpcion, styles.botonGaleria]}
                onPress={seleccionarDeGaleria}
              >
                <View style={styles.iconoGaleriaPlaceholder}>
                  <Text style={styles.iconoGaleriaText}>📁</Text>
                </View>
                <Text style={styles.textoBotonOpcion}>Desde Galería</Text>
              </TouchableOpacity>
            </View>
          </View>
        );

      case 'seleccionando':
        return (
          <View style={styles.pasoContenido}>
            <ActivityIndicator size="large" color="#00B0FF" />
            <Text style={styles.tituloPaso}>Preparando imagen...</Text>
            <Text style={styles.descripcionPaso}>
              Cargando imagen para procesamiento
            </Text>
          </View>
        );

      case 'procesando':
        return (
          <View style={styles.pasoContenido}>
            <ActivityIndicator size="large" color="#00B0FF" />
            <Text style={styles.tituloPaso}>Analizando tú placa...</Text>
            <Text style={styles.descripcionPaso}>
              Procesando imagen y detectando texto
              Puede tardar unos segundos
            </Text>
            {imagenSeleccionada && (
              <Image 
                source={{ uri: imagenSeleccionada }}
                style={styles.vistaPreviaImagen}
                resizeMode="contain"
              />
            )}
          </View>
        );

      case 'completado':
        return (
          <View style={styles.pasoContenido}>
            <View style={styles.iconoExito}>
              <CheckCircle size={64} color="#10B981" />
            </View>
            <Text style={styles.tituloPaso}>¡Placa Detectada!</Text>
            <View style={styles.placaResultado}>
              <Text style={styles.textoPlaca}>{placaDetectada}</Text>
            </View>
            <Text style={styles.descripcionPaso}>
              Placa extraída usando OCR.space
            </Text>
            {imagenSeleccionada && (
              <Image 
                source={{ uri: imagenSeleccionada }}
                style={styles.vistaPreviaImagen}
                resizeMode="contain"
              />
            )}
          </View>
        );

      default:
        return null;
    }
  };

  return (
    <Modal visible={visible} animationType="slide">
      {/* Status Bar específico para el escáner */}
      <StatusBar 
        backgroundColor="#0A1429" 
        barStyle="light-content" 
      />
      <View style={styles.contenedorEscanner}>
        <View style={styles.headerEscanner}>
          <TouchableOpacity style={styles.botonCerrar} onPress={onClose}>
            <X size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.tituloEscanner}>
            {pasoActual === 'instrucciones' ? 'Escanear Placa' : 
             pasoActual === 'seleccionando' ? 'Seleccionando' :
             pasoActual === 'procesando' ? 'Procesando OCR' : 'Placa Detectada'}
          </Text>
          <View style={styles.espacioVacio} />
        </View>

        {renderContenido()}
      </View>
    </Modal>
  );
}

// FUNCIONES DE VALIDACIÓN MEJORADAS - Con manejo seguro de tipos
const validarPlacaExistente = async (placa: string, usuarioIdExcluir?: string): Promise<boolean> => {
  try {
    const q = query(refs.conductores, orderByChild("placa"), equalTo(placa));
    const snapshot = await get(q);
    
    if (snapshot.exists()) {
      const conductores = snapshot.val();
      
      // Verificar que conductores es un objeto
      if (conductores && typeof conductores === 'object') {
        const entries = Object.entries(conductores);
        
        // Si se proporciona usuarioIdExcluir, verificar si la placa pertenece a otro conductor
        if (usuarioIdExcluir) {
          for (const [conductorId, conductorData] of entries) {
            // Verificar tipo de conductorData
            if (conductorData && 
                typeof conductorData === 'object' && 
                'usuario_id' in conductorData) {
              
              const conductor = conductorData as Conductor;
              if (conductor.usuario_id !== usuarioIdExcluir) {
                return true; // Placa existe y pertenece a otro conductor
              }
            }
          }
          return false; // Placa existe pero pertenece al mismo usuario
        }
        return true; // Placa existe (para nuevo registro)
      }
    }
    return false;
  } catch (error) {
    console.error("Error validando placa:", error);
    return false;
  }
};

const validarTelefonoExistente = async (telefono: string, usuarioIdExcluir?: string): Promise<boolean> => {
  try {
    const q = query(refs.conductores, orderByChild("telefono"), equalTo(telefono));
    const snapshot = await get(q);
    
    if (snapshot.exists()) {
      const conductores = snapshot.val();
      
      // Verificar que conductores es un objeto
      if (conductores && typeof conductores === 'object') {
        const entries = Object.entries(conductores);
        
        // Si se proporciona usuarioIdExcluir, verificar si el teléfono pertenece a otro conductor
        if (usuarioIdExcluir) {
          for (const [conductorId, conductorData] of entries) {
            // Verificar tipo de conductorData
            if (conductorData && 
                typeof conductorData === 'object' && 
                'usuario_id' in conductorData) {
              
              const conductor = conductorData as Conductor;
              if (conductor.usuario_id !== usuarioIdExcluir) {
                return true; // Teléfono existe y pertenece a otro conductor
              }
            }
          }
          return false; // Teléfono existe pero pertenece al mismo usuario
        }
        return true; // Teléfono existe (para nuevo registro)
      }
    }
    return false;
  } catch (error) {
    console.error("Error validando teléfono:", error);
    return false;
  }
};

// --- NUEVAS FUNCIONES DE VALIDACIÓN EN TIEMPO REAL ---

/**
 * Valida si una placa está disponible mientras el usuario escribe
 */
const validarPlacaEnTiempoReal = async (placa: string): Promise<{ valido: boolean; mensaje: string }> => {
  try {
    if (!placa || placa.trim() === '') {
      return { valido: false, mensaje: '' };
    }

    // Validar formato básico primero
    const patronPlaca = /^[A-Z]{3}-\d{3,4}$/;
    if (!patronPlaca.test(placa)) {
      return { valido: false, mensaje: 'Formato: ABC-1234' };
    }

    // Obtener usuario actual para exclusión
    const usuarioActual = await Almacenamiento.obtenerUsuarioActual();
    const usuarioId = usuarioActual?.uid; 

    // Validar si la placa ya existe
    const placaExistente = await validarPlacaExistente(placa, usuarioId);
    
    if (placaExistente) {
      return { 
        valido: false, 
        mensaje: 'Esta placa ya está registrada' 
      };
    }

    return { 
      valido: true, 
      mensaje: 'Placa disponible' 
    };

  } catch (error) {
    console.error("Error en validación de placa:", error);
    return { 
      valido: false, 
      mensaje: 'Error validando placa' 
    };
  }
};

/**
 * Valida si un teléfono está disponible mientras el usuario escribe
 */
const validarTelefonoEnTiempoReal = async (telefono: string): Promise<{ valido: boolean; mensaje: string }> => {
  try {
    if (!telefono || telefono.trim() === '') {
      return { valido: false, mensaje: '' };
    }

    // Validar formato básico primero
    const numerosTelefono = telefono.replace(/\s/g, '');
    if (numerosTelefono.length !== 13) {
      return { valido: false, mensaje: 'Formato: 593 + 10 dígitos' };
    }

    // Obtener usuario actual para exclusión
    const usuarioActual = await Almacenamiento.obtenerUsuarioActual();
    const usuarioId = usuarioActual?.uid; 

    // Validar si el teléfono ya existe
    const telefonoExistente = await validarTelefonoExistente(telefono, usuarioId);
    
    if (telefonoExistente) {
      return { 
        valido: false, 
        mensaje: 'Este teléfono ya está registrado' 
      };
    }

    return { 
      valido: true, 
      mensaje: 'Teléfono disponible' 
    };

  } catch (error) {
    console.error("Error en validación de teléfono:", error);
    return { 
      valido: false, 
      mensaje: 'Error validando teléfono' 
    };
  }
};

export default function PantallaRegistroConductor() {
  const router = useRouter();
  const { control, handleSubmit, formState: { errors, isValid }, setValue, watch } = useForm<DatosConductor>({ 
    mode: 'onChange',
    defaultValues: {
      nombres: '',
      apellidos: '',
      marcaAuto: '',
      colorAuto: '',
      placa: '',
      telefono: '593'
    }
  });
  
  const [enviando, setEnviando] = useState(false);
  const [mostrarModalExito, setMostrarModalExito] = useState(false);
  const [escalaModal] = useState(new Animated.Value(0));
  const [progresoAncho] = useState(new Animated.Value(0));
  const [contenidoDesplazado] = useState(new Animated.Value(0));
  const [tecladoVisible, setTecladoVisible] = useState(false);
  const [animacionDesvanecer] = useState(new Animated.Value(0));
  const [animacionDeslizar] = useState(new Animated.Value(50));
  const [brilloBoton] = useState(new Animated.Value(0));
  const [mostrarEscanner, setMostrarEscanner] = useState(false);
  const [cargandoDatosUsuario, setCargandoDatosUsuario] = useState(true);
  const [usuarioActualId, setUsuarioActualId] = useState<string | null>(null);
  const [validacionPlaca, setValidacionPlaca] = useState<{ valido: boolean; mensaje: string }>({ 
    valido: false, 
    mensaje: '' 
  });
  const [validacionTelefono, setValidacionTelefono] = useState<{ valido: boolean; mensaje: string }>({ 
    valido: false, 
    mensaje: '' 
  });
  const [validandoPlaca, setValidandoPlaca] = useState(false);
  const [validandoTelefono, setValidandoTelefono] = useState(false);
  const [modoEdicion, setModoEdicion] = useState(false);

  // Cargar datos del usuario al montar el componente
  useEffect(() => {
    const cargarDatosUsuarioYConductor = async () => {
      try {
        console.log("Iniciando carga de datos del usuario y conductor...");
        
        // Obtener el usuario actual del almacenamiento
        const usuarioAlmacenamiento = await Almacenamiento.obtenerUsuarioActual();
        console.log("Usuario desde almacenamiento:", usuarioAlmacenamiento);
        
        if (usuarioAlmacenamiento && usuarioAlmacenamiento.uid) {
          setUsuarioActualId(usuarioAlmacenamiento.uid);
          
          // Obtener los datos COMPLETOS del usuario desde Firebase
          const usuarioCompleto = await obtenerUsuarioDesdeFirebase(usuarioAlmacenamiento.uid);
          
          if (usuarioCompleto) {
            console.log("Usuario completo encontrado en Firebase:", usuarioCompleto);
            
            // AUTOMÁTICAMENTE LLENAR LOS CAMPOS CON LOS DATOS DEL USUARIO
            if (usuarioCompleto.nombre && usuarioCompleto.nombre.trim() !== '') {
              console.log("Autocompletando campo 'nombres' con:", usuarioCompleto.nombre);
              setValue('nombres', usuarioCompleto.nombre);
            }
            
            if (usuarioCompleto.apellido && usuarioCompleto.apellido.trim() !== '') {
              console.log("Autocompletando campo 'apellidos' con:", usuarioCompleto.apellido);
              setValue('apellidos', usuarioCompleto.apellido);
            }
            
            // También podemos pre-llenar el teléfono si está disponible
            if (usuarioCompleto.telefono && usuarioCompleto.telefono.trim() !== '') {
              console.log("Autocompletando campo 'telefono' con:", usuarioCompleto.telefono);
              const telefonoFormateado = formatearTelefono(usuarioCompleto.telefono);
              setValue('telefono', telefonoFormateado);
            }
          } else {
            console.log("No se pudo obtener el usuario completo de Firebase");
            // Intentar con los datos del almacenamiento como fallback
            if (usuarioAlmacenamiento.nombre) {
              setValue('nombres', usuarioAlmacenamiento.nombre);
            }
            if (usuarioAlmacenamiento.apellido) {
              setValue('apellidos', usuarioAlmacenamiento.apellido);
            }
          }
          
          // Ahora, intentar obtener los datos del conductor si ya existe
          console.log("Buscando datos del conductor...");
          const conductor = await Almacenamiento.obtenerConductor();
          
          if (conductor) {
            console.log("Conductor encontrado:", conductor);
            
            // Llenar los campos del formulario con los datos del conductor
            if (conductor.nombres && conductor.nombres.trim() !== '') {
              setValue('nombres', conductor.nombres);
            }
            
            if (conductor.apellidos && conductor.apellidos.trim() !== '') {
              setValue('apellidos', conductor.apellidos);
            }
            
            if (conductor.marca_auto && conductor.marca_auto.trim() !== '') {
              setValue('marcaAuto', conductor.marca_auto);
            }
            
            if (conductor.color_auto && conductor.color_auto.trim() !== '') {
              setValue('colorAuto', conductor.color_auto);
            }
            
            if (conductor.placa && conductor.placa.trim() !== '') {
              setValue('placa', conductor.placa);
            }
            
            if (conductor.telefono && conductor.telefono.trim() !== '') {
              const telefonoFormateado = formatearTelefono(conductor.telefono);
              setValue('telefono', telefonoFormateado);
            }
            
            // Si ya existe conductor, cambiar el texto del botón y título
            setModoEdicion(true);
          } else {
            console.log("No se encontró conductor para este usuario.");
          }
        } else {
          console.log("No hay usuario logueado o no tiene UID");
        }
      } catch (error) {
        console.error("Error cargando datos del usuario y conductor:", error);
      } finally {
        setCargandoDatosUsuario(false);
        console.log("Carga de datos para autocompletado completada");
      }
    };

    // Pequeño delay para asegurar que el formulario esté listo
    const timer = setTimeout(() => {
      cargarDatosUsuarioYConductor();
    }, 500);

    return () => clearTimeout(timer);
  }, [setValue]);

  // Función para obtener el usuario desde Firebase
  const obtenerUsuarioDesdeFirebase = async (uid: string) => {
    try {
      console.log("Conectando a Firebase para obtener datos del usuario...");
      
      // Usar la referencia predefinida desde refs (que viene de tu db.js)
      const snapshot = await get(refs.usuarios);
      
      if (snapshot.exists()) {
        const usuarios = snapshot.val();
        console.log(`👥 Se encontraron ${Object.keys(usuarios).length} usuarios en Firebase`);
        
        // Buscar el usuario por UID
        let usuarioEncontrado = null;
        
        for (const [userId, userData] of Object.entries(usuarios)) {
          const usuario = userData as any;
          console.log(`Comparando: ${usuario.uid} con ${uid}`);
          
          if (usuario.uid === uid) {
            usuarioEncontrado = usuario;
            console.log("Usuario encontrado por UID:", usuario);
            break;
          }
        }
        
        if (usuarioEncontrado) {
          return usuarioEncontrado;
        } else {
          console.log("No se encontró usuario con UID:", uid);
          
          // Buscar por email como fallback
          const usuarioAlmacenamiento = await Almacenamiento.obtenerUsuarioActual();
          if (usuarioAlmacenamiento && usuarioAlmacenamiento.email) {
            console.log("Buscando usuario por email:", usuarioAlmacenamiento.email);
            
            for (const [userId, userData] of Object.entries(usuarios)) {
              const usuario = userData as any;
              if (usuario.email === usuarioAlmacenamiento.email) {
                console.log("Usuario encontrado por email:", usuario);
                return usuario;
              }
            }
          }
          
          console.log("No se pudo encontrar el usuario ni por UID ni por email");
        }
      } else {
        console.log("No hay usuarios en la base de datos Firebase");
      }
    } catch (error) {
      console.error("Error obteniendo usuario de Firebase:", error);
    }
    
    return null;
  };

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
      
      Animated.timing(contenidoDesplazado, {
        toValue: desplazamiento,
        duration: 300,
        useNativeDriver: true,
        easing: Easing.out(Easing.cubic),
      }).start();
    });

    const keyboardDidHide = Keyboard.addListener('keyboardDidHide', () => {
      setTecladoVisible(false);
      Animated.timing(contenidoDesplazado, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
        easing: Easing.out(Easing.cubic),
      }).start();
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

  const validarSoloLetras = (texto: string): string => {
    return texto.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑ\s]/g, '');
  };

  const validarSoloNumeros = (texto: string): string => {
    return texto.replace(/[^0-9]/g, '');
  };

  const formatearPlaca = (texto: string): string => {
    let placaLimpia = texto.replace(/[^a-zA-Z0-9-]/g, '');
    placaLimpia = placaLimpia.toUpperCase();
    
    if (placaLimpia.length > 3 && !placaLimpia.includes('-')) {
      const letras = placaLimpia.substring(0, 3);
      const numeros = placaLimpia.substring(3, 7);
      return `${letras}-${numeros}`;
    }
    
    return placaLimpia;
  };

  const formatearTelefono = (texto: string): string => {
    const numeros = validarSoloNumeros(texto);
    
    if (numeros.startsWith('593')) {
      const restoNumeros = numeros.substring(3, 13);
      if (restoNumeros.length === 0) return '593';
      if (restoNumeros.length <= 3) return `593 ${restoNumeros}`;
      if (restoNumeros.length <= 6) return `593 ${restoNumeros.substring(0, 3)} ${restoNumeros.substring(3)}`;
      return `593 ${restoNumeros.substring(0, 3)} ${restoNumeros.substring(3, 6)} ${restoNumeros.substring(6, 10)}`;
    } else {
      if (numeros.length <= 3) return `593 ${numeros}`;
      if (numeros.length <= 6) return `593 ${numeros.substring(0, 3)} ${numeros.substring(3)}`;
      return `593 ${numeros.substring(0, 3)} ${numeros.substring(3, 6)} ${numeros.substring(6, 10)}`;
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
<<<<<<< HEAD
      router.replace('/principal?tab=conductor');
=======
      router.push('/principal');
      // CAMBIA ESTA LÍNEA ↑ POR ESTA ↓
      router.push('/principal?tab=conductor');
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
    }, 2000);
  };

  // FUNCIÓN MEJORADA - Con validaciones completas de placa y teléfono únicos
  const enviarFormulario = async (datos: DatosConductor) => {
    if (!datos.nombres || !datos.apellidos || !datos.marcaAuto || !datos.colorAuto || !datos.placa || !datos.telefono) {
      Alert.alert("Campos incompletos", "Por favor llena todos los campos.");
      return;
    }

    Keyboard.dismiss();
    setEnviando(true);

    try {
      // Usar exactamente la misma lógica que el primer código
      const usuarioActual = await Almacenamiento.obtenerUsuarioActual();
      if (!usuarioActual || !usuarioActual.uid) {
        Alert.alert("Error", "Debes iniciar sesión antes de registrar un conductor.");
        setEnviando(false);
        return;
      }

      // Limpiar y formatear los datos
      const placaLimpia = datos.placa.trim().toUpperCase();
      const telefonoLimpio = datos.telefono.trim();

      // Validar formato de placa
      const patronPlaca = /^[A-Z]{3}-\d{3,4}$/;
      if (!patronPlaca.test(placaLimpia)) {
        Alert.alert("Formato de placa inválido", "El formato debe ser: ABC-1234 (3 letras, guión, 3-4 números)");
        setEnviando(false);
        return;
      }

      // Validar formato de teléfono (debe tener 10 dígitos después del 593)
      const numerosTelefono = telefonoLimpio.replace(/\s/g, '');
      if (numerosTelefono.length !== 13) {
        Alert.alert("Teléfono inválido", "El teléfono debe tener 10 dígitos después del código 593");
        setEnviando(false);
        return;
      }

      // Validar que la placa no exista (excluyendo al usuario actual si es una actualización)
      const placaExistente = await validarPlacaExistente(placaLimpia, usuarioActual.uid);
      if (placaExistente) {
        Alert.alert(
          "Placa duplicada", 
          "Ya existe un conductor registrado con esta placa. Por favor verifica la información.",
          [{ text: 'Entendido' }]
        );
        setEnviando(false);
        return;
      }

      // Validar que el teléfono no exista (excluyendo al usuario actual si es una actualización)
      const telefonoExistente = await validarTelefonoExistente(telefonoLimpio, usuarioActual.uid);
      if (telefonoExistente) {
        Alert.alert(
          "Teléfono duplicado", 
          "Ya existe un conductor registrado con este número de teléfono. Por favor verifica la información.",
          [{ text: 'Entendido' }]
        );
        setEnviando(false);
        return;
      }

      // Crear el objeto conductor con la estructura EXACTA que usa Almacenamiento.guardarConductor
      const datosConductor: any = {
        nombres: datos.nombres.trim(),
        apellidos: datos.apellidos.trim(),
        marca_auto: datos.marcaAuto.trim(),
        color_auto: datos.colorAuto.trim(),
        placa: placaLimpia,
        telefono: telefonoLimpio,
        asientos_disponibles: 4
      };

      console.log("Enviando datos del conductor:", datosConductor);

      // Usar Almacenamiento.guardarConductor que maneja toda la lógica de Firebase
      await Almacenamiento.guardarConductor(datosConductor);

      // Mostrar animación de éxito
      mostrarAnimacionExito();

    } catch (error: any) {
      console.error("Error al registrar conductor:", error);
      
      // Manejar errores específicos
      if (error.message && error.message.includes("Ya has registrado un conductor")) {
        Alert.alert(
          "Atención", 
          "Ya tienes un conductor registrado con este usuario.",
          [{ text: 'Entendido' }]
        );
      } else if (error.message && error.message.includes("No hay usuario logueado")) {
        Alert.alert(
          "Sesión expirada", 
          "Tu sesión ha expirado. Por favor inicia sesión nuevamente.",
          [{ text: 'Entendido' }]
        );
      } else {
        Alert.alert(
          "Error", 
          "No se pudo registrar el conductor. Por favor intenta nuevamente.",
          [{ text: 'Reintentar' }]
        );
      }
    } finally {
      setEnviando(false);
    }
  };

  const confirmarCancelar = () => {
    const tieneDatos = Object.values(watch()).some(val => val && val.trim() !== '');
    if (tieneDatos) {
      Alert.alert(
        '¿Descartar registro?',
        'Tienes datos sin guardar. ¿Estás seguro de que quieres salir?',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Salir', style: 'destructive', onPress: () => router.back() }
        ]
      );
    } else {
      router.back();
    }
  };

  useEffect(() => {
    if (!watch('telefono')) {
      setValue('telefono', '593');
    }
  }, []);

  // Efecto para validar placa en tiempo real - CORREGIDO
  useEffect(() => {
    const placa = watch('placa') ?? '';
    
    if (placa && placa.length >= 7) { // Solo validar cuando tenga formato completo
      const validarPlaca = async () => {
        setValidandoPlaca(true);
        const resultado = await validarPlacaEnTiempoReal(placa);
        setValidacionPlaca(resultado);
        setValidandoPlaca(false);
      };

      // Debounce para no hacer muchas llamadas
      const timer = setTimeout(validarPlaca, 800);
      return () => clearTimeout(timer);
    } else {
      setValidacionPlaca({ valido: false, mensaje: '' });
    }
  }, [watch('placa')]);

  // Efecto para validar teléfono en tiempo real - CORREGIDO
  useEffect(() => {
    const telefono = watch('telefono') ?? '';
    const numerosTelefono = telefono?.replace(/\s/g, '') || '';
    
    if (numerosTelefono.length === 13) { // Solo validar cuando tenga formato completo
      const validarTelefono = async () => {
        setValidandoTelefono(true);
        const resultado = await validarTelefonoEnTiempoReal(telefono);
        setValidacionTelefono(resultado);
        setValidandoTelefono(false);
      };

      // Debounce para no hacer muchas llamadas
      const timer = setTimeout(validarTelefono, 800);
      return () => clearTimeout(timer);
    } else {
      setValidacionTelefono({ valido: false, mensaje: '' });
    }
  }, [watch('telefono')]);

  const dismissKeyboard = () => {
    Keyboard.dismiss();
  };

  const brilloInterpolado = brilloBoton.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '15deg']
  });

  return (
  <KeyboardAvoidingView 
    style={styles.contenedor}
    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
  >
    <StatusBar backgroundColor="#0A1429" barStyle="light-content" />
    
    {/* Fondo con gradiente sofisticado */}
    <View style={styles.fondoGradiente}>
      <View style={styles.particula1} />
      <View style={styles.particula2} />
      <View style={styles.particula3} />
    </View>
    
    <TouchableWithoutFeedback onPress={dismissKeyboard}>
      <ScrollView 
        contentContainerStyle={styles.contenedorContenidoScroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        bounces={true}
        keyboardDismissMode="on-drag"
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
          {/* Encabezado */}
          <View style={styles.encabezado}>
            <TouchableOpacity 
              style={styles.botonVolver}
              onPress={confirmarCancelar}
            >
              <ArrowLeft size={24} color="#FFFFFF" />
            </TouchableOpacity>
<<<<<<< HEAD
            <Text style={styles.tituloEncabezado}>
              {modoEdicion ? 'Editar Perfil de Conductor' : 'Registro de Conductor'}
            </Text>
=======
            <Text style={styles.tituloEncabezado}>Registro de Conductor</Text>
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
            <View style={styles.espacioVacio} />
          </View>

          <View style={[
            styles.tarjetaFormulario,
            tecladoVisible && styles.tarjetaFormularioTeclado
          ]}>
            <View style={styles.headerTarjeta}>
              <View style={styles.indicatorLine} />
              <View style={styles.contenedorIconoTitulo}>
                <CarIcon size={32} color="#00B0FF" />
                <Text style={styles.titulo}>Perfil de Conductor</Text>
              </View>
              <View style={styles.indicatorLine} />
            </View>
            
            <Text style={[
              styles.subtitulo,
              tecladoVisible && styles.subtituloTeclado
            ]}>
              Completa tu información para comenzar a compartir viajes
            </Text>

            {/* Nombres - Campo BLOQUEADO */}
            <View style={styles.contenedorInput}>
              <Text style={styles.etiquetaInput}>Nombres *</Text>
              <View style={[styles.inputContainer, styles.inputContainerDisabled, errors.nombres && styles.inputContainerError]}>
                <User size={20} color="#6B7280" style={styles.iconoInput} />
                <Controller
                  control={control}
                  name="nombres"
                  rules={{ 
                    required: 'Los nombres son requeridos',
                    minLength: { value: 2, message: 'Mínimo 2 caracteres' },
                    maxLength: { value: 80, message: 'Máximo 80 caracteres' },
                    pattern: {
                      value: /^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]{2,80}$/,
                      message: 'Solo se permiten letras y espacios'
                    }
                  }}
                  render={({ field: { value } }) => (
                    <TextInput
                      style={[styles.input, styles.inputDisabled]}
                      placeholder="Ej: Juan Carlos"
                      placeholderTextColor="#6B7280"
                      value={value}
                      editable={false}
                      selectTextOnFocus={false}
                    />
                  )}
                />
                {!errors.nombres && watch('nombres') && (
                  <View style={styles.iconoValido}>
                    <Text style={styles.iconoValidoText}>✓</Text>
                  </View>
                )}
              </View>
              <View style={styles.contenedorContador}>
                <Text style={styles.textoContador}>
                  {watch('nombres')?.length || 0}/80
                </Text>
              </View>
              {errors.nombres && (
                <View style={styles.contenedorError}>
                  <Text style={styles.textoError}>{String(errors.nombres.message)}</Text>
                </View>
              )}
            </View>

            {/* Apellidos - Campo BLOQUEADO */}
            <View style={styles.contenedorInput}>
              <Text style={styles.etiquetaInput}>Apellidos *</Text>
              <View style={[styles.inputContainer, styles.inputContainerDisabled, errors.apellidos && styles.inputContainerError]}>
                <User size={20} color="#6B7280" style={styles.iconoInput} />
                <Controller
                  control={control}
                  name="apellidos"
                  rules={{ 
                    required: 'Los apellidos son requeridos',
                    minLength: { value: 2, message: 'Mínimo 2 caracteres' },
                    maxLength: { value: 80, message: 'Máximo 80 caracteres' },
                    pattern: {
                      value: /^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]{2,80}$/,
                      message: 'Solo se permiten letras y espacios'
                    }
                  }}
                  render={({ field: { value } }) => (
                    <TextInput
                      style={[styles.input, styles.inputDisabled]}
                      placeholder="Ej: Pérez González"
                      placeholderTextColor="#6B7280"
                      value={value}
                      editable={false}
                      selectTextOnFocus={false}
                    />
                  )}
                />
                {!errors.apellidos && watch('apellidos') && (
                  <View style={styles.iconoValido}>
                    <Text style={styles.iconoValidoText}>✓</Text>
                  </View>
                )}
              </View>
              <View style={styles.contenedorContador}>
                <Text style={styles.textoContador}>
                  {watch('apellidos')?.length || 0}/80
                </Text>
              </View>
              {errors.apellidos && (
                <View style={styles.contenedorError}>
                  <Text style={styles.textoError}>{String(errors.apellidos.message)}</Text>
                </View>
              )}
            </View>

            {/* Mensaje informativo sobre campos bloqueados */}
            <View style={styles.contenedorInfoBloqueados}>
              <Text style={styles.textoInfoBloqueados}>
                ℹ️ No puede modificar sus nombres y apellidos cuando se registra como conductor.
              </Text>
            </View>

            {/* Marca del Auto */}
            <View style={styles.contenedorInput}>
              <Text style={styles.etiquetaInput}>Marca del Auto *</Text>
              <View style={[styles.inputContainer, errors.marcaAuto && styles.inputContainerError]}>
                <Car size={20} color="#6B7280" style={styles.iconoInput} />
                <Controller
                  control={control}
                  name="marcaAuto"
                  rules={{ 
                    required: 'La marca del auto es requerida',
                    minLength: { value: 2, message: 'Mínimo 2 caracteres' },
                    maxLength: { value: 30, message: 'Máximo 30 caracteres' }
                  }}
                  render={({ field: { onChange, value, onBlur } }) => (
                    <TextInput
                      style={styles.input}
                      placeholder="Ej: Toyota, Hyundai,..."
                      placeholderTextColor="#6B7280"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      maxLength={30}
                      returnKeyType="next"
                      blurOnSubmit={false}
                    />
                  )}
                />
                {!errors.marcaAuto && watch('marcaAuto') && (
                  <View style={styles.iconoValido}>
                    <Text style={styles.iconoValidoText}>✓</Text>
                  </View>
                )}
              </View>
              <View style={styles.contenedorContador}>
                <Text style={styles.textoContador}>
                  {watch('marcaAuto')?.length || 0}/30
                </Text>
              </View>
              {errors.marcaAuto && (
                <View style={styles.contenedorError}>
                  <Text style={styles.textoError}>{String(errors.marcaAuto.message)}</Text>
                </View>
              )}
            </View>

            {/* Color del Auto */}
            <View style={styles.contenedorInput}>
              <Text style={styles.etiquetaInput}>Color del Auto *</Text>
              <View style={[styles.inputContainer, errors.colorAuto && styles.inputContainerError]}>
                <Palette size={20} color="#6B7280" style={styles.iconoInput} />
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
                  render={({ field: { onChange, value, onBlur } }) => (
                    <TextInput
                      style={styles.input}
                      placeholder="Ej: Blanco, Negro, Rojo..."
                      placeholderTextColor="#6B7280"
                      value={value}
                      onChangeText={(text) => {
                        const textoLimpio = validarSoloLetras(text);
                        onChange(textoLimpio);
                      }}
                      onBlur={onBlur}
                      maxLength={15}
                      returnKeyType="next"
                      blurOnSubmit={false}
                    />
                  )}
                />
                {!errors.colorAuto && watch('colorAuto') && (
                  <View style={styles.iconoValido}>
                    <Text style={styles.iconoValidoText}>✓</Text>
                  </View>
                )}
              </View>
              <View style={styles.contenedorContador}>
                <Text style={styles.textoContador}>
                  {watch('colorAuto')?.length || 0}/15
                </Text>
              </View>
              {errors.colorAuto && (
                <View style={styles.contenedorError}>
                  <Text style={styles.textoError}>{String(errors.colorAuto.message)}</Text>
                </View>
              )}
            </View>

            {/* Placa del Vehículo - CON VALIDACIÓN EN TIEMPO REAL */}
            <View style={styles.contenedorInput}>
              <Text style={styles.etiquetaInput}>Placa del Vehículo *</Text>
              
              {/* Botón para escanear placa */}
              <TouchableOpacity 
                style={styles.botonEscanearGrande}
                onPress={() => setMostrarEscanner(true)}
              >
                <View style={styles.contenidoBotonEscanear}>
                  <Scan size={24} color="#00B0FF" />
                  <View style={styles.textosBotonEscanear}>
                    <Text style={styles.textoPrincipalBoton}>Escanea tú Placa </Text>
                    <Text style={styles.textoSecundarioBoton}>Escanea la placa de tu vehículo o de tu matricula</Text>
                  </View>
                  <Camera size={20} color="#00B0FF" />
                </View>
              </TouchableOpacity>

              <View style={[
                styles.inputContainer, 
                errors.placa && styles.inputContainerError,
                validacionPlaca.valido && styles.inputContainerValido,
                !validacionPlaca.valido && validacionPlaca.mensaje && styles.inputContainerError
              ]}>
                <Badge size={20} color="#6B7280" style={styles.iconoInput} />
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
                  render={({ field: { onChange, value, onBlur } }) => (
                    <TextInput
                      style={styles.input}
                      placeholder="La placa se llenará aquí"
                      placeholderTextColor="#6B7280"
                      value={value}
                      onChangeText={(text) => {
                        const placaFormateada = formatearPlaca(text);
                        onChange(placaFormateada);
                      }}
                      onBlur={onBlur}
                      autoCapitalize="characters"
                      maxLength={8}
                      returnKeyType="next"
                      blurOnSubmit={false}
                      editable={false}
                    />
                  )}
                />
                {validandoPlaca ? (
                  <ActivityIndicator size="small" color="#00B0FF" style={styles.iconoValidacion} />
                ) : validacionPlaca.valido ? (
                  <View style={styles.iconoValido}>
                    <Text style={styles.iconoValidoText}>✓</Text>
                  </View>
                ) : null}
              </View>
              
              {/* Mensaje de validación en tiempo real */}
              {validacionPlaca.mensaje && (
                <View style={[
                  styles.contenedorValidacion,
                  validacionPlaca.valido ? styles.contenedorValidacionValido : styles.contenedorValidacionError
                ]}>
                  <Text style={[
                    styles.textoValidacion,
                    validacionPlaca.valido ? styles.textoValidacionValido : styles.textoValidacionError
                  ]}>
                    {validacionPlaca.mensaje}
                  </Text>
                </View>
              )}
              
              <Text style={styles.textoAyuda}>
                Usa el escáner para llenar este campo automáticamente
              </Text>
              
              {errors.placa && (
                <View style={styles.contenedorError}>
                  <Text style={styles.textoError}>{String(errors.placa.message)}</Text>
                </View>
              )}
            </View>

            {/* Teléfono de Contacto - CON VALIDACIÓN EN TIEMPO REAL */}
            <View style={styles.contenedorInput}>
              <Text style={styles.etiquetaInput}>Teléfono de Contacto *</Text>
              <View style={[
                styles.inputContainer, 
                errors.telefono && styles.inputContainerError,
                validacionTelefono.valido && styles.inputContainerValido,
                !validacionTelefono.valido && validacionTelefono.mensaje && styles.inputContainerError
              ]}>
                <Phone size={20} color="#6B7280" style={styles.iconoInput} />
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
                  render={({ field: { onChange, value, onBlur } }) => (
                    <TextInput
                      style={styles.input}
                      placeholder="593 099 123 4567"
                      placeholderTextColor="#6B7280"
                      value={value}
                      onChangeText={(text) => {
                        const telefonoFormateado = formatearTelefono(text);
                        onChange(telefonoFormateado);
                      }}
                      onBlur={onBlur}
                      keyboardType="phone-pad"
                      maxLength={17}
                      returnKeyType="done"
                      onSubmitEditing={handleSubmit(enviarFormulario)}
                    />
                  )}
                />
                {validandoTelefono ? (
                  <ActivityIndicator size="small" color="#00B0FF" style={styles.iconoValidacion} />
                ) : validacionTelefono.valido ? (
                  <View style={styles.iconoValido}>
                    <Text style={styles.iconoValidoText}>✓</Text>
                  </View>
                ) : null}
              </View>
              
              {/* Mensaje de validación en tiempo real */}
              {validacionTelefono.mensaje && (
                <View style={[
                  styles.contenedorValidacion,
                  validacionTelefono.valido ? styles.contenedorValidacionValido : styles.contenedorValidacionError
                ]}>
                  <Text style={[
                    styles.textoValidacion,
                    validacionTelefono.valido ? styles.textoValidacionValido : styles.textoValidacionError
                  ]}>
                    {validacionTelefono.mensaje}
                  </Text>
                </View>
              )}
              
              <Text style={styles.textoAyuda}>
                Formato: 593 + 10 dígitos (ej: 593 099 123 4567)
              </Text>
              {errors.telefono && (
                <View style={styles.contenedorError}>
                  <Text style={styles.textoError}>{String(errors.telefono.message)}</Text>
                </View>
              )}
            </View>

            {/* Información Adicional */}
            {!tecladoVisible && (
              <View style={styles.seccionInfo}>
                <Text style={styles.tituloInfo}>Ventajas de ser Conductor</Text>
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
            )}

            {/* Botón de Envío */}
            <Animated.View 
              style={[
                styles.botonEnviar,
                tecladoVisible && styles.botonEnviarTeclado,
                {
                  transform: [{ rotate: brilloInterpolado }]
                }
              ]}
            >
              <TouchableOpacity 
                style={[
                  styles.botonEnviarInner,
                  (!isValid || enviando) && styles.botonEnviarDisabled
                ]}
                onPress={handleSubmit(enviarFormulario)}
                disabled={!isValid || enviando}
                activeOpacity={0.9}
              >
                <CheckCircle size={20} color="#FFFFFF" />
                <Text style={styles.textoBotonEnviar}>
<<<<<<< HEAD
                  {enviando ? 'Procesando...' : (modoEdicion ? 'Actualizar Perfil' : 'Completar Registro')}
=======
                  {enviando ? 'Procesando...' : 'Completar Registro'}
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
                </Text>
              </TouchableOpacity>
            </Animated.View>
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
              style={[
                styles.modalElegante,
                {
                  transform: [{ scale: escalaModal }]
                }
              ]}
            >
              <View style={styles.contenedorIconoModal}>
                <View style={styles.iconoExitoBackground}>
                  <CheckCircle size={32} color="#00B0FF" />
                </View>
              </View>
<<<<<<< HEAD
              <Text style={styles.tituloModal}>
                {modoEdicion ? '¡Perfil Actualizado!' : '¡Conductor Registrado!'}
              </Text>
              <Text style={styles.mensajeModal}>
                {modoEdicion 
                  ? 'Tu perfil de conductor ha sido actualizado exitosamente'
                  : 'Tu perfil de conductor ha sido creado exitosamente'
                }
=======
              <Text style={styles.tituloModal}>¡Conductor Registrado!</Text>
              <Text style={styles.mensajeModal}>
                Tu perfil de conductor ha sido creado exitosamente
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
              </Text>
              <Text style={styles.descripcionModal}>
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
      </ScrollView>
    </TouchableWithoutFeedback>

    {/* Escáner de Placa con OCR.space */}
    <EscannerPlaca
      visible={mostrarEscanner}
      onClose={() => {
        setMostrarEscanner(false);
      }}
      onPlacaDetectada={(placa: string) => {
        setValue('placa', placa);
        setMostrarEscanner(false);
      }}
    />
  </KeyboardAvoidingView>
  );
}

// ESTILOS ACTUALIZADOS con campos deshabilitados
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
    top: '10%',
    left: '5%',
    width: 150,
    height: 150,
    backgroundColor: 'rgba(0, 176, 255, 0.03)',
    borderRadius: 75,
  },
  particula2: {
    position: 'absolute',
    bottom: '20%',
    right: '10%',
    width: 120,
    height: 120,
    backgroundColor: 'rgba(0, 176, 255, 0.02)',
    borderRadius: 60,
  },
  particula3: {
    position: 'absolute',
    top: '50%',
    left: '70%',
    width: 80,
    height: 80,
    backgroundColor: 'rgba(0, 176, 255, 0.015)',
    borderRadius: 40,
  },
  contenedorContenido: {
    flexGrow: 1,
  },
  contenido: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 40,
  },
  encabezado: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  botonVolver: {
    padding: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 8,
  },
  tituloEncabezado: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  espacioVacio: {
    width: 40,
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
    backdropFilter: 'blur(10px)',
  },
  tarjetaFormularioTeclado: {
    padding: 24,
  },
  headerTarjeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  indicatorLine: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(0, 176, 255, 0.2)',
  },
  contenedorIconoTitulo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    gap: 12,
  },
  titulo: {
    fontSize: 20,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  subtitulo: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 20,
    letterSpacing: 0.3,
  },
  subtituloTeclado: {
    fontSize: 13,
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
  inputContainerDisabled: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  inputContainerValido: {
    borderColor: '#10B981',
  },
  iconoInput: {
    padding: 12,
    marginLeft: 8,
  },
  input: {
    flex: 1,
    padding: 12,
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '400',
  },
  inputDisabled: {
    color: '#9CA3AF',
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
  contenedorContador: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 4,
  },
  textoContador: {
    fontSize: 12,
    color: '#6B7280',
    letterSpacing: 0.3,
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
  textoAyuda: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 4,
    fontStyle: 'italic',
    letterSpacing: 0.3,
  },
  // Nuevos estilos para campos bloqueados
  contenedorInfoBloqueados: {
    backgroundColor: 'rgba(0, 176, 255, 0.05)',
    padding: 12,
    borderRadius: 8,
    marginBottom: 20,
    borderLeftWidth: 3,
    borderLeftColor: '#00B0FF',
  },
  textoInfoBloqueados: {
    fontSize: 12,
    color: '#6B7280',
    lineHeight: 16,
  },
  seccionInfo: {
    backgroundColor: 'rgba(0, 176, 255, 0.05)',
    borderRadius: 12,
    padding: 20,
    marginTop: 10,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(0, 176, 255, 0.1)',
  },
  tituloInfo: {
    fontSize: 16,
    fontWeight: '600',
    color: '#00B0FF',
    marginBottom: 16,
    letterSpacing: 0.5,
  },
  itemInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 12,
  },
  textoInfo: {
    fontSize: 14,
    color: '#E5E7EB',
    flex: 1,
    lineHeight: 20,
    letterSpacing: 0.3,
  },
  botonEnviar: {
    marginTop: 10,
    shadowColor: '#00B0FF',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  botonEnviarTeclado: {
    marginTop: 8,
  },
  botonEnviarInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#00B0FF',
    padding: 16,
    borderRadius: 12,
    gap: 8,
    minHeight: 52,
  },
  botonEnviarDisabled: {
    backgroundColor: '#6B7280',
    opacity: 0.6,
  },
  textoBotonEnviar: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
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
    backdropFilter: 'blur(20px)',
  },
  contenedorIconoModal: {
    marginBottom: 20,
  },
  iconoExitoBackground: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(0, 176, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0, 176, 255, 0.3)',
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
  textoRedireccion: {
    fontSize: 12,
    color: '#6B7280',
    fontStyle: 'italic',
    letterSpacing: 0.3,
  },
  contenedorEscanner: {
    flex: 1,
    backgroundColor: '#0A1429',
  },
  headerEscanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#0A1429',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  botonCerrar: {
    padding: 8,
  },
  tituloEscanner: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  pasoContenido: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  iconoEscanner: {
    marginBottom: 24,
  },
  tituloPaso: {
    fontSize: 24,
    fontWeight: '600',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 12,
  },
  descripcionPaso: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 22,
  },
  listaInstrucciones: {
    alignSelf: 'stretch',
    marginBottom: 32,
  },
  itemInstruccion: {
    fontSize: 16,
    color: '#E5E7EB',
    marginBottom: 8,
  },
  contenedorBotonesOpciones: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    gap: 16,
  },
  botonOpcion: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  botonCamara: {
    borderColor: 'rgba(0, 176, 255, 0.3)',
  },
  botonGaleria: {
    borderColor: 'rgba(0, 176, 255, 0.3)',
  },
  textoBotonOpcion: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 8,
    textAlign: 'center',
  },
  iconoGaleriaPlaceholder: {
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconoGaleriaText: {
    fontSize: 24,
  },
  vistaPreviaImagen: {
    width: 200,
    height: 150,
    borderRadius: 8,
    marginTop: 16,
  },
  iconoExito: {
    marginBottom: 24,
  },
  placaResultado: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#10B981',
    marginBottom: 24,
  },
  textoPlaca: {
    color: '#10B981',
    fontSize: 24,
    fontWeight: 'bold',
    letterSpacing: 2,
  },
  // Estilos para validaciones en tiempo real
  contenedorValidacion: {
    marginTop: 6,
    padding: 8,
    borderRadius: 6,
  },
  contenedorValidacionValido: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderLeftWidth: 3,
    borderLeftColor: '#10B981',
  },
  contenedorValidacionError: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderLeftWidth: 3,
    borderLeftColor: '#EF4444',
  },
  textoValidacion: {
    fontSize: 12,
    fontWeight: '500',
    letterSpacing: 0.3,
  },
  textoValidacionValido: {
    color: '#10B981',
  },
  textoValidacionError: {
    color: '#EF4444',
  },
  iconoValidacion: {
    padding: 8,
    marginRight: 8,
  },
  botonEscanearGrande: {
    backgroundColor: 'rgba(0, 176, 255, 0.1)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: 'rgba(0, 176, 255, 0.3)',
    borderStyle: 'dashed',
  },
  contenidoBotonEscanear: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  textosBotonEscanear: {
    flex: 1,
    marginHorizontal: 12,
  },
  textoPrincipalBoton: {
    color: '#00B0FF',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  textoSecundarioBoton: {
    color: '#6B7280',
    fontSize: 12,
  },
  contenedorContenidoScroll: {
    flexGrow: 1,
    paddingBottom: 40, // Espacio extra para cuando aparece el teclado
  },
});