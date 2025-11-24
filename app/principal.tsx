import { useNavigation } from "@react-navigation/native";
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { equalTo, onValue, orderByChild, query, ref } from "firebase/database";
import { deleteObject, getDownloadURL, getStorage, ref as storageRef, uploadBytes } from "firebase/storage";
import {
  AlertTriangle,
  Building,
  Calendar,
  Car,
  Clock,
  DollarSign,
  Edit3,
  Home,
  Info,
  LogOut,
  MapPin,
  Navigation,
  Plus,
  Search,
  Star,
  Trash2,
  User,
  Users,
  X
} from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  Image,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { db } from "../firebase/db";
import { Almacenamiento, Usuario } from '../utils/almacenamiento';



const { width, height } = Dimensions.get('window');

// Servicio mejorado de OpenRouteService (de V2)
class OpenRouteService {
  private static instance: OpenRouteService;
  private apiKey: string = 'eyJvcmciOiI1YjNjZTM1OTc4NTExMTAwMDFjZjYyNDgiLCJpZCI6IjZjNTNlNzQyYTkxNzRkYjM4Y2IwYjlkYjIxMjQyNmU1IiwiaCI6Im11cm11cjY0In0=';
  private baseURL: string = 'https://api.openrouteservice.org/v2/directions';
  private cache: Map<string, any> = new Map();

  static getInstance(): OpenRouteService {
    if (!OpenRouteService.instance) {
      OpenRouteService.instance = new OpenRouteService();
    }
    return OpenRouteService.instance;
  }

  async obtenerRuta(origen: [number, number], destino: [number, number], perfil: string = 'driving-car') {
    const cacheKey = `${origen[0]},${origen[1]}-${destino[0]},${destino[1]}`;
    
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }

    try {
      const url = `${this.baseURL}/${perfil}?api_key=${this.apiKey}&start=${origen[0]},${origen[1]}&end=${destino[0]},${destino[1]}`;
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Accept': 'application/json, application/geo+json, application/gpx+xml, img/png; charset=utf-8',
        },
      });

      if (!response.ok) throw new Error(`Error HTTP: ${response.status}`);
      
      const data = await response.json();
      if (data.features && data.features[0]) {
        const feature = data.features[0];
        const coordinates = feature.geometry.coordinates.map((coord: [number, number]) => ({
          latitude: coord[1],
          longitude: coord[0]
        }));
        
        const properties = feature.properties;
        const result = {
          coordinates,
          distance: properties.segments[0].distance,
          duration: properties.segments[0].duration
        };

        this.cache.set(cacheKey, result);
        return result;
      }
      
      throw new Error('No se pudo obtener la ruta');
    } catch (error) {
      console.warn('Error obteniendo ruta de ORS:', error);
      return this.generarRutaFallback(origen, destino);
    }
  }

  private generarRutaFallback(origen: [number, number], destino: [number, number]) {
    const puntosIntermedios = this.calcularPuntosIntermedios(origen, destino, 5);
    const coordinates = [origen, ...puntosIntermedios, destino].map(coord => ({
      latitude: coord[1],
      longitude: coord[0]
    }));

    const distance = this.calcularDistancia(origen, destino);
    const duration = distance / 13.89;

    return { coordinates, distance, duration };
  }

  private calcularPuntosIntermedios(inicio: [number, number], fin: [number, number], numPuntos: number): [number, number][] {
    const puntos: [number, number][] = [];
    for (let i = 1; i <= numPuntos; i++) {
      const factor = i / (numPuntos + 1);
      const lat = inicio[1] + (fin[1] - inicio[1]) * factor;
      const lon = inicio[0] + (fin[0] - inicio[0]) * factor;
      puntos.push([lon, lat]);
    }
    return puntos;
  }

  private calcularDistancia(punto1: [number, number], punto2: [number, number]): number {
    const R = 6371000;
    const lat1 = punto1[1] * Math.PI / 180;
    const lat2 = punto2[1] * Math.PI / 180;
    const deltaLat = (punto2[1] - punto1[1]) * Math.PI / 180;
    const deltaLon = (punto2[0] - punto1[0]) * Math.PI / 180;

    const a = Math.sin(deltaLat/2) * Math.sin(deltaLat/2) +
              Math.cos(lat1) * Math.cos(lat2) *
              Math.sin(deltaLon/2) * Math.sin(deltaLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

    return R * c;
  }
}

const ORService = OpenRouteService.getInstance();

export default function PantallaPrincipal() {
  const router = useRouter();
  
  // ESTADOS DE LA VERSIÓN 1 (FUNCIONALIDAD)
  const [pestañaActiva, setPestañaActiva] = useState<'rutas' | 'perfil' | 'conductor' | 'reservas'>('rutas');
  const [conductorRegistrado, setConductorRegistrado] = useState(false);
  const [infoConductor, setInfoConductor] = useState<any>(null);
  const [mostrarModalReserva, setMostrarModalReserva] = useState(false);
  const [mostrarModalCerrarSesion, setMostrarModalCerrarSesion] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [rutasDisponibles, setRutasDisponibles] = useState<any[]>([]);
  const [animacionModal] = useState(new Animated.Value(0));
  const [mostrarBannerConductor, setMostrarBannerConductor] = useState(true);
  const [rutaSeleccionada, setRutaSeleccionada] = useState<any>(null);
  const navigation: any = useNavigation();
  const [usuarioActual, setUsuarioActual] = useState<any>(null);
  const [mostrarModalEditarConductor, setMostrarModalEditarConductor] = useState(false);
  const [mostrarModalMapa, setMostrarModalMapa] = useState(false);
  const [misRutas, setMisRutas] = useState<any[]>([]);
  const [rutasHistorial, setRutasHistorial] = useState<any[]>([]);
  const [cargando, setCargando] = useState(false);
  const [rutasCargando, setRutasCargando] = useState<number[]>([]);
  const [fotosConductores, setFotosConductores] = useState<{[key: string]: string}>({});
  
  // NUEVOS ESTADOS PARA FOTO Y RESERVAS
  const [fotoPerfil, setFotoPerfil] = useState<string | null>(null);
  const [subiendoFoto, setSubiendoFoto] = useState<boolean>(false);
  const [misReservas, setMisReservas] = useState<any[]>([]);
  const [rutaParaReservar, setRutaParaReservar] = useState<any>(null);;

  const mapRef = useRef<MapView>(null);
  const mapRefs = useRef<Record<number, MapView | null>>({});

  // Inicializar verificación de rutas expiradas
  useEffect(() => {
    const intervalo = Almacenamiento.inicializarVerificacionRutas();
    
    return () => {
      if (intervalo) clearInterval(intervalo);
    };
  }, []);

  const formatarDistancia = (metros: number): string => {
    if (metros < 1000) return `${Math.round(metros)} m`;
    return `${(metros / 1000).toFixed(1)} km`;
  };

  const formatarDuracion = (segundos: number): string => {
    const minutos = Math.round(segundos / 60);
    if (minutos < 60) return `${minutos} min`;
    const horas = Math.floor(minutos / 60);
    const minsRestantes = minutos % 60;
    return minsRestantes > 0 ? `${horas}h ${minsRestantes}min` : `${horas}h`;
  };
  
  const rutasEjemplo = [
    {
      id: 1,
      conductor: 'Ana María López García',
      modeloCarro: 'Toyota Yaris 2023', 
      colorCarro: 'Blanco',
      placa: 'ABC-1234',
      origen: 'Centro Histórico',
      destino: 'Campus PUCE',
      horaSalida: '07:30 AM',
      asientosDisponibles: 3,
      precio: '$2.50',
      rating: 4.8,
      telefono: '0912345678',
      coordenadas: {
        origen: { latitude: -0.21939870949280618, longitude: -78.51907786560669 },
        destino: { latitude:-0.20943686739860418 , longitude: -78.49134827685326 },
      },
      ruta: null,
      distancia: 0,
      duracion: 0,
      distanciaTexto: '',
      duracionTexto: ''
    },
    {
      id: 2,
      conductor: 'Carlos Andrés Mendoza Torres',
      modeloCarro: 'Hyundai Accent 2022',
      colorCarro: 'Gris',
      placa: 'DEF-5678',
      origen: 'Quitumbe',
      destino: 'Campus PUCE',
      horaSalida: '08:00 AM',
      asientosDisponibles: 2,
      precio: '$3.00',
      rating: 4.9,
      telefono: '0912345679',
      coordenadas: {
        origen: { latitude: -0.2900, longitude: -78.5400 },
        destino: { latitude:-0.20943686739860418 , longitude: -78.49134827685326 },
      },
      ruta: null,
      distancia: 0,
      duracion: 0,
      distanciaTexto: '',
      duracionTexto: ''
    }
  ];

  // NUEVAS FUNCIONES PARA FOTO DE PERFIL
  const cargarFotoPerfil = async () => {
    try {
      console.log('🔄 Intentando cargar foto de perfil...');
      const usuario = await Almacenamiento.obtenerUsuarioActual();
      
      if (!usuario || !usuario.uid) {
        console.log('❌ No hay usuario logueado');
        setFotoPerfil(null);
        return;
      }

      console.log('👤 Usuario encontrado:', usuario.uid);

      // ✅ PRIMERO: Intentar cargar desde la propiedad del usuario (Base64)
      if (usuario.fotoPerfil) {
        console.log('✅ Foto encontrada en objeto usuario (Base64)');
        setFotoPerfil(usuario.fotoPerfil);
        return;
      }

      // ✅ SEGUNDO: Si no está en el usuario, intentar desde Realtime Database
      console.log('🔍 Foto no encontrada en usuario, buscando en Realtime Database...');
      const fotoBase64 = await Almacenamiento.obtenerFotoPerfil(usuario.uid);
      
      if (fotoBase64) {
        console.log('✅ Foto encontrada en Realtime Database (Base64)');
        
        // Actualizar el usuario con la Base64 obtenida
        const usuarioActualizado = {
          ...usuario,
          fotoPerfil: fotoBase64
        };
        
        await Almacenamiento.actualizarUsuario(usuarioActualizado);
        setUsuarioActual(usuarioActualizado);
        setFotoPerfil(fotoBase64);
      } else {
        console.log('📸 No se encontró foto en Realtime Database');
        setFotoPerfil(null);
      }
      
    } catch (error: any) {
      console.log('❌ Error cargando foto de perfil:', error.message);
      setFotoPerfil(null);
    }
  };

  const seleccionarFoto = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permiso necesario', 'Necesitas permitir el acceso a la galería para cambiar tu foto.');
        return;
      }

      const resultado = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!resultado.canceled && resultado.assets && resultado.assets[0]) {
        await subirFotoPerfil(resultado.assets[0].uri);
      }
    } catch (error) {
      console.error('Error seleccionando foto:', error);
      Alert.alert('Error', 'No se pudo seleccionar la imagen');
    }
  };

  const tomarFoto = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permiso necesario', 'Necesitas permitir el acceso a la cámara para tomar una foto.');
        return;
      }

      const resultado = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!resultado.canceled && resultado.assets && resultado.assets[0]) {
        await subirFotoPerfil(resultado.assets[0].uri);
      }
    } catch (error) {
      console.error('Error tomando foto:', error);
      Alert.alert('Error', 'No se pudo tomar la foto');
    }
  };  

  

  const subirFotoPerfil = async (uri: string) => {
    try {
      setSubiendoFoto(true);
      console.log('📸 Iniciando subida de foto a Realtime Database...');
      
      // Usar la nueva función que guarda en Realtime Database
      await Almacenamiento.subirFotoPerfil(uri);
      
      // Recargar la foto
      await cargarFotoPerfil();
      
      Alert.alert('✅ Éxito', 'Foto de perfil actualizada correctamente');
      
    } catch (error: any) {
      console.error('❌ Error subiendo foto:', error);
      
      let mensajeError = 'No se pudo subir la foto';
      
      if (error.message) {
        mensajeError = error.message;
      }
      
      Alert.alert('❌ Error', mensajeError);
    } finally {
      setSubiendoFoto(false);
    }
  };

const eliminarFotoPerfil = async () => {
  try {
    const usuario = await Almacenamiento.obtenerUsuarioActual();
    if (!usuario?.uid) return;

    const storage = getStorage();
    const fotoRef = storageRef(storage, `perfiles/${usuario.uid}/foto-perfil.jpg`);
    
    // Eliminar de Storage
    await deleteObject(fotoRef);
    
    // Actualizar usuario (eliminar fotoPerfil)
    const usuarioActualizado = {
      ...usuario,
      fotoPerfil: undefined
    };
    
    await Almacenamiento.actualizarUsuario(usuarioActualizado);
    setUsuarioActual(usuarioActualizado);
    setFotoPerfil(null);
    
    Alert.alert('✅ Foto eliminada');
  } catch (error: any) {
    if (error.code === 'storage/object-not-found') {
      // La foto ya no existe, pero igual actualizamos el usuario
      const usuario = await Almacenamiento.obtenerUsuarioActual();
      if (usuario?.uid) {
        const usuarioActualizado = { ...usuario, fotoPerfil: undefined };
        await Almacenamiento.actualizarUsuario(usuarioActualizado);
        setUsuarioActual(usuarioActualizado);
        setFotoPerfil(null);
      }
      Alert.alert('✅ Foto eliminada');
    } else {
      console.error('Error eliminando foto:', error);
      Alert.alert('Error', 'No se pudo eliminar la foto');
    }
  }
};
  const mostrarOpcionesFoto = () => {
    Alert.alert(
      'Cambiar foto de perfil',
      'Selecciona una opción',
      [
        {
          text: 'Tomar foto',
          onPress: tomarFoto,
        },
        {
          text: 'Elegir de galería',
          onPress: seleccionarFoto,
        },
        {
          text: 'Cancelar',
          style: 'cancel',
        },
      ]
    );
  };

  // NUEVAS FUNCIONES PARA RESERVAS
  const manejarReservar = (ruta: any) => {
    const nombreUsuarioCompleto = obtenerNombreCompletoConductor();
    if (ruta.conductor === nombreUsuarioCompleto) {
      Alert.alert(
        'Acción no permitida',
        'No puedes reservar tu propia ruta. Esta es una ruta que tú publicaste.',
        [{ text: 'Entendido', style: 'cancel' }]
      );
      return;
    }

    const tieneReservaActiva = misReservas.some(reserva => 
      reserva.rutaId === ruta.id && reserva.estado === 'confirmada'
    );

    if (tieneReservaActiva) {
      Alert.alert(
        'Reserva Duplicada',
        `Ya tienes una reserva activa para:\n\n` +
        `${ruta.origen} hacia ${ruta.destino}\n` +
        `Conductor: ${ruta.conductor}\n` +
        `Hora: ${ruta.horaSalida}\n\n` +
        `Puedes gestionar tu reserva en la pestaña "Mis Reservas".`,
        [
          { 
            text: 'Ver Mis Reservas', 
            onPress: () => setPestañaActiva('reservas')
          },
          { 
            text: 'Entendido', 
            style: 'cancel' 
          }
        ]
      );
      return;
    }

    setRutaParaReservar(ruta);
    setMostrarModalReserva(true);
    animarModal();
  };
  
  const confirmarReserva = async () => {
    try {
      if (!rutaParaReservar) {
        Alert.alert('Error', 'No se pudo encontrar la información de la ruta');
        return;
      }
      
      if (rutaParaReservar.asientosDisponibles <= 0) {
        Alert.alert('Error', 'No hay asientos disponibles en esta ruta');
        return;
      }

      const reserva = {
        id: Date.now().toString(),
        rutaId: rutaParaReservar.id,
        conductor: rutaParaReservar.conductor,
        origen: rutaParaReservar.origen,
        destino: rutaParaReservar.destino,
        horaSalida: rutaParaReservar.horaSalida,
        precio: rutaParaReservar.precio,
        fechaReserva: new Date().toISOString(),
        estado: 'confirmada',
        telefonoConductor: rutaParaReservar.telefono,
        modeloCarro: rutaParaReservar.modeloCarro,
        colorCarro: rutaParaReservar.colorCarro,
        placa: rutaParaReservar.placa,
        asientosDisponibles: rutaParaReservar.asientosDisponibles,
        rating: rutaParaReservar.rating,
        pasajeroId: usuarioActual?.uid,
        pasajeroEmail: usuarioActual?.email
      };

      await Almacenamiento.guardarReserva(reserva);
      
      const nuevosAsientos = rutaParaReservar.asientosDisponibles - 1;
      await Almacenamiento.actualizarAsientosRuta(rutaParaReservar.id, nuevosAsientos);

      setMisReservas(prev => [reserva, ...prev]);
      
      setRutasDisponibles(prev => 
        prev.map(ruta => 
          ruta.id === rutaParaReservar.id 
            ? { ...ruta, asientosDisponibles: nuevosAsientos }
            : ruta
        )
      );

      setMostrarModalReserva(false);
      setRutaParaReservar(null);
      
      Alert.alert(
        '¡Reserva Confirmada!', 
        `Has reservado exitosamente tu viaje. Asientos restantes: ${nuevosAsientos}`,
        [
          { 
            text: 'Ver Mis Reservas', 
            onPress: () => setPestañaActiva('reservas')
          },
        ]
      );
    } catch (error: any) {
      console.error('Error confirmando reserva:', error);
      
      if (error.message.includes('Ya tienes una reserva activa')) {
        Alert.alert(
          'Reserva Duplicada',
          error.message,
          [
            { 
              text: 'Ver Mis Reservas', 
              onPress: () => {
                setMostrarModalReserva(false);
                setRutaParaReservar(null);
                setPestañaActiva('reservas');
              }
            },
            { 
              text: 'Entendido', 
              style: 'cancel' 
            }
          ]
        );
      } else {
        Alert.alert('Error', 'No se pudo completar la reserva');
      }
    }
  };

  const cargarMisReservas = async () => {
    try {
      const reservas = await Almacenamiento.obtenerMisReservas();
      setMisReservas(reservas);
      console.log('Reservas cargadas:', reservas.length);
      
      reservas.forEach(reserva => {
        console.log(`Reserva: ${reserva.rutaId} - ${reserva.origen} → ${reserva.destino}`);
      });
    } catch (error) {
      console.error('Error cargando reservas:', error);
    }
  };

  const cancelarReserva = async (reservaId: string) => {
    Alert.alert(
      'Cancelar Reserva',
      '¿Estás seguro de que deseas cancelar esta reserva?',
      [
        { text: 'Mantener', style: 'cancel' },
        { 
          text: 'Cancelar Reserva', 
          style: 'destructive',
          onPress: async () => {
            try {
              const reserva = misReservas.find(r => r.id === reservaId);
              
              await Almacenamiento.eliminarReserva(reservaId);
              
              if (reserva) {
                const rutaActual = rutasDisponibles.find(r => r.id === reserva.rutaId);
                if (rutaActual) {
                  const nuevosAsientos = rutaActual.asientosDisponibles + 1;
                  
                  // Actualizar en Firebase
                  await Almacenamiento.actualizarAsientosRuta(reserva.rutaId, nuevosAsientos);
                  
                  // Actualizar estado local
                  setRutasDisponibles(prev => 
                    prev.map(ruta => 
                      ruta.id === reserva.rutaId 
                        ? { ...ruta, asientosDisponibles: nuevosAsientos }
                        : ruta
                    )
                  );
                }
              }
              
              setMisReservas(prev => prev.filter(r => r.id !== reservaId));
              
              Alert.alert('Reserva Cancelada', 'Tu reserva ha sido cancelada exitosamente');
            } catch (error) {
              console.error('Error cancelando reserva:', error);
              Alert.alert('Error', 'No se pudo cancelar la reserva');
            }
          }
        }
      ]
    );
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setMostrarBannerConductor(false);
    }, 5000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (pestañaActiva === 'conductor' && conductorRegistrado) {
      cargarRutasDelConductor();
    }
    if (pestañaActiva === 'reservas') {
      cargarMisReservas();
    }
  }, [pestañaActiva, conductorRegistrado]);

  const recargarTodo = async () => {
    await cargarDatosUsuario();
    await inicializarRutas(true);
  };

  // Cargar datos del usuario y rutas
  const cargarDatosUsuario = async () => {
    try {
      setCargando(true);

      const usuario = await Almacenamiento.obtenerUsuarioActual();
      setUsuarioActual(usuario);
      if (!usuario) {
        setCargando(false);
        return;
      }

      const conductor = await Almacenamiento.obtenerConductor();
      if (!conductor) {
        setConductorRegistrado(false);
        setInfoConductor(null);
        setMisRutas([]);
        setRutasHistorial([]);
        setCargando(false);
        return;
      }
      setConductorRegistrado(true);
      setInfoConductor(conductor);

      const { activas, historial } = await Almacenamiento.obtenerRutasConductor();
      setMisRutas(activas);
      setRutasHistorial(historial);

      const unsubscribe = Almacenamiento.escucharRutasDisponibles((rutasFirebase: any[]) => {
        let rutasProcesadas: any[] = [];

        if (rutasFirebase && rutasFirebase.length > 0) {
          rutasProcesadas = rutasFirebase.map((ruta: any) => ({
            ...ruta,
            distanciaTexto: ruta.distanciaTexto || formatarDistancia(ruta.distancia || 0),
            duracionTexto: ruta.duracionTexto || formatarDuracion(ruta.duracion || 0),
            horaSalida: ruta.horaSalida || (ruta.hora_salida ? 
              new Date(ruta.hora_salida).toLocaleTimeString('en-US', {
                hour: '2-digit', minute: '2-digit', hour12: true
              }) : '07:30 AM'
            )
          }));
        } else {
          rutasProcesadas = rutasEjemplo.map(ruta => ({
            ...ruta,
            distanciaTexto: formatarDistancia(ruta.distancia || 3500),
            duracionTexto: formatarDuracion(ruta.duracion || 900)
          }));
        }

        setRutasDisponibles(rutasProcesadas);

        rutasProcesadas.forEach((ruta: any) => {
          if (!ruta.ruta) {
            cargarRuta(ruta.id).catch(() => {});
          }
        });
      });

      return unsubscribe;

    } catch (error) {
      console.error('Error cargando datos usuario:', error);
      const rutasError = rutasEjemplo.map(ruta => ({
        ...ruta,
        distanciaTexto: formatarDistancia(3500),
        duracionTexto: formatarDuracion(900)
      }));
      setRutasDisponibles(rutasError);
    } finally {
      setCargando(false);
    }
  };

  const cargarRutasDelConductor = async () => {
    try {
      const { activas, historial } = await Almacenamiento.obtenerRutasConductor();
      setMisRutas(activas);
      setRutasHistorial(historial);
    } catch (error) {
      console.error('Error cargando rutas del conductor:', error);
      setMisRutas([]);
      setRutasHistorial([]);
    }
  };

  const inicializarRutas = async (forzarRecarga: boolean = false) => {
    setCargando(true);
    try {
      console.log('🔄 Inicializando rutas...');
      
      if (forzarRecarga) {
        await Almacenamiento.cacheRutas.limpiar();
      }

      const rutasFirebase = await Almacenamiento.obtenerRutasDisponibles();
      console.log('📊 Rutas desde Firebase:', rutasFirebase.length);

      let rutasProcesadas: any[] = [];

      if (rutasFirebase.length > 0) {
        rutasProcesadas = rutasFirebase.map((ruta: any) => ({
          ...ruta,
          distanciaTexto: ruta.distanciaTexto || formatarDistancia(ruta.distancia || 0),
          duracionTexto: ruta.duracionTexto || formatarDuracion(ruta.duracion || 0),
          horaSalida: ruta.horaSalida || (ruta.hora_salida ? 
            new Date(ruta.hora_salida).toLocaleTimeString('en-US', {
              hour: '2-digit', minute: '2-digit', hour12: true
            }) : '07:30 AM'
          )
        }));
        console.log('✅ Rutas Firebase procesadas');
      } else {
        console.log('🔄 No hay rutas en Firebase, usando ejemplos');
        rutasProcesadas = rutasEjemplo.map(ruta => ({
          ...ruta,
          distanciaTexto: formatarDistancia(ruta.distancia || 3500),
          duracionTexto: formatarDuracion(ruta.duracion || 900)
        }));
      }

      setRutasDisponibles(rutasProcesadas);
      
      setTimeout(() => {
        rutasProcesadas.forEach(ruta => {
          if (!ruta.ruta) {
            cargarRuta(ruta.id);
          }
        });
      }, 100);

    } catch (error) {
      console.error('❌ Error cargando rutas:', error);
      const rutasError = rutasEjemplo.map(ruta => ({
        ...ruta,
        distanciaTexto: formatarDistancia(3500),
        duracionTexto: formatarDuracion(900)
      }));
      setRutasDisponibles(rutasError);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    const unsubscribe = Almacenamiento.escucharRutasDisponibles((rutasFirebase) => {
      const rutasProcesadas = rutasFirebase.map(ruta => ({
        ...ruta,
        distanciaTexto: ruta.distanciaTexto || formatarDistancia(ruta.distancia || 0),
        duracionTexto: ruta.duracionTexto || formatarDuracion(ruta.duracion || 0),
      }));

      setRutasDisponibles(rutasProcesadas);

      rutasProcesadas.forEach(ruta => {
        if (!ruta.ruta) cargarRuta(ruta.id);
      });
    });

    return () => unsubscribe();
  }, []);

  const cargarRuta = async (rutaId: any): Promise<any> => {
    if (rutasCargando.includes(rutaId)) return null;
    
    setRutasCargando(prev => [...prev, rutaId]);
    
    try {
      const ruta = rutasDisponibles.find(r => r.id === rutaId);
      if (!ruta) {
        setRutasCargando(prev => prev.filter(id => id !== rutaId));
        return null;
      }

      if (ruta.ruta) {
        setRutasCargando(prev => prev.filter(id => id !== rutaId));
        return ruta;
      }

      const origen: [number, number] = [ruta.coordenadas.origen.longitude, ruta.coordenadas.origen.latitude];
      const destino: [number, number] = [ruta.coordenadas.destino.longitude, ruta.coordenadas.destino.latitude];
      
      const resultado = await ORService.obtenerRuta(origen, destino);
      
      const rutaActualizada = {
        ...ruta,
        ruta: resultado.coordinates,
        distancia: resultado.distance,
        duracion: resultado.duration,
        distanciaTexto: formatarDistancia(resultado.distance),
        duracionTexto: formatarDuracion(resultado.duration)
      };
      
      setRutasDisponibles(prev => prev.map(r => 
        r.id === rutaId ? rutaActualizada : r
      ));
      
      return rutaActualizada;
      
    } catch (error) {
      console.error(`Error cargando ruta ${rutaId}:`, error);
      return null;
    } finally {
      setRutasCargando(prev => prev.filter(id => id !== rutaId));
    }
  };

  const escucharMisRutas = async () => {
    try {
      const conductor = await Almacenamiento.obtenerConductor();
      if (!conductor) return;

      const rutasQuery = query(
        ref(db, "rutas"),
        orderByChild("conductor_id"),
        equalTo(conductor.id)
      );

      const unsubscribe = onValue(rutasQuery, (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.val();

          const rutas = Object.entries(data).map(([id, ruta]) => ({
            id,
            ...(typeof ruta === "object" && ruta !== null ? ruta : {})
          }));

          setMisRutas(rutas);
        } else {
          setMisRutas([]);
        }
      });

      return unsubscribe;

    } catch (error) {
      console.error("Error escuchando mis rutas:", error);
    }
  };

  const animarModal = () => {
    animacionModal.setValue(0);
    Animated.spring(animacionModal, {
      toValue: 1,
      tension: 50,
      friction: 7,
      useNativeDriver: true,
    }).start();
  };

  const [cargandoUsuario, setCargandoUsuario] = useState(true);
  const [cargandoRutas, setCargandoRutas] = useState(true);

  useEffect(() => {
    (async () => {
      setCargandoUsuario(true);
      await cargarDatosUsuario();
      await cargarFotoPerfil();
      await cargarMisReservas();
      setCargandoUsuario(false);
    })();
  }, []);

  useEffect(() => {
    (async () => {
      setCargandoRutas(true);
      await inicializarRutas();
      setCargandoRutas(false);
    })();
  }, []);

  const cargandoTotal = cargandoUsuario || cargandoRutas;

  const manejarCerrarSesion = () => {
    setMostrarModalCerrarSesion(true);
    animarModal();
  };

  const manejarEditarConductor = () => {
    setMostrarModalEditarConductor(true);
    animarModal();
  };

  const cerrarSesion = async () => {
    try {
      await Almacenamiento.cerrarSesion();
      setMostrarModalCerrarSesion(false);
      setConductorRegistrado(false);
      setInfoConductor(null);
      setUsuarioActual(null); 
      router.replace('/login');
    } catch (error) {
      console.error('Error al cerrar sesión:', error);
      setMostrarModalCerrarSesion(false);
      setConductorRegistrado(false);
      setInfoConductor(null);
      setUsuarioActual(null);
      router.replace('/login');
    }
  };

  const cerrarModal = () => {
    setMostrarModalReserva(false);
    setMostrarModalCerrarSesion(false);
    setMostrarModalEditarConductor(false);
    setMostrarModalMapa(false);
    setRutaParaReservar(null);
  };

  // FUNCIONES DE MAPAS
  const verRutaCompleta = async (ruta: any) => {
    if (ruta.ruta) {
      setRutaSeleccionada(ruta);
      setMostrarModalMapa(true);
      animarModal();
      return;
    }

    await cargarRuta(ruta.id);
    
    const rutaActualizada = rutasDisponibles.find(r => r.id === ruta.id) || ruta;
    
    setRutaSeleccionada(rutaActualizada);
    setMostrarModalMapa(true);
    animarModal();

    setTimeout(() => {
      if (mapRef.current && rutaActualizada?.ruta && rutaActualizada.ruta.length > 0) {
        try {
          (mapRef.current as any).fitToCoordinates(rutaActualizada.ruta, {
            edgePadding: { top: 50, right: 50, bottom: 50, left: 50 },
            animated: true,
          });
        } catch (e) {
          console.warn('fitToCoordinates modal map falló:', e);
        }
      }
    }, 700);
  };

  const abrirNavegacionExterna = (ruta: any) => {
    const url = `https://www.google.com/maps/dir/?api=1&origin=${ruta.coordenadas.origen.latitude},${ruta.coordenadas.origen.longitude}&destination=${ruta.coordenadas.destino.latitude},${ruta.coordenadas.destino.longitude}&travelmode=driving`;
    Linking.openURL(url);
  };

  // ✅ FUNCIONES DE BÚSQUEDA V1
  const filtrarRutas = () => {
    if (!busqueda.trim()) return rutasDisponibles;
    return rutasDisponibles.filter(ruta => 
      ruta.origen.toLowerCase().includes(busqueda.toLowerCase()) ||
      ruta.destino.toLowerCase().includes(busqueda.toLowerCase())
    );
  };

  //OBTENER NOMBRE CONDUCTOR
  const obtenerNombreCompletoConductor = () => {
    if (!infoConductor) return "";
    return `${infoConductor.nombres ?? ""} ${infoConductor.apellidos ?? ""}`;
  };

  const renderStars = (rating: number) => {
    return (
      <View style={styles.starsContainer}>
        <Star size={14} color="#ffd900ff" fill="#ffd900ff" />
        <Text style={styles.ratingText}>({rating})</Text>
      </View>
    );
  };

  const abrirWhatsApp = (numero: string) => {
    try {
      console.log('Número original:', numero);
      
      let numeroLimpio = numero.replace(/\D/g, '');
      console.log('Número limpio:', numeroLimpio);
      
      const transformaciones = [
        { condicion: (n: string) => n.length === 13 && n.startsWith('5930'), accion: (n: string) => '593' + n.substring(4) },
        { condicion: (n: string) => n.length === 9 && n.startsWith('9'), accion: (n: string) => '593' + n },
        { condicion: (n: string) => n.length === 10 && n.startsWith('0'), accion: (n: string) => '593' + n.substring(1) },
        { condicion: (n: string) => n.length === 10 && n.startsWith('9'), accion: (n: string) => '593' + n.substring(0, 9) },
        { condicion: (n: string) => n.length === 12 && n.startsWith('5939'), accion: (n: string) => n },
      ];
      
      let numeroTransformado = numeroLimpio;
      for (const transform of transformaciones) {
        if (transform.condicion(numeroLimpio)) {
          numeroTransformado = transform.accion(numeroLimpio);
          console.log('Transformación aplicada:', numeroLimpio, '→', numeroTransformado);
          break;
        }
      }
      
      const regexValidacion = /^5939\d{8}$/;
      if (!regexValidacion.test(numeroTransformado)) {
        Alert.alert(
          'Número inválido', 
          `No se pudo convertir a formato válido.\n\nOriginal: ${numero}\nLimpio: ${numeroLimpio}\nTransformado: ${numeroTransformado}\n\nFormato esperado: 593912345678`
        );
        return;
      }
      
      console.log('Número final para WhatsApp:', numeroTransformado);
      
      const url = `https://wa.me/${numeroTransformado}`;
      console.log('URL de WhatsApp:', url);
      
      Linking.openURL(url).catch(err => {
        console.error('Error al abrir WhatsApp:', err);
        Alert.alert('Error', 'No se pudo abrir WhatsApp. Verifica que esté instalado.');
      });
      
    } catch (error) {
      console.error('Error en abrirWhatsApp:', error);
      Alert.alert('Error', 'Ocurrió un error inesperado al intentar abrir WhatsApp');
    }
  };

  const editarRuta = (ruta: any) => {
    router.push({
      pathname: '/crear-ruta',
      params: { id: ruta.id },
    });
  };

  const eliminarRuta = (idRuta: string) => {
    Alert.alert(
      'Eliminar Ruta',
      '¿Estás seguro de que deseas eliminar esta ruta?',
      [
        { text: 'Cancelar', style: 'cancel' },
        { 
          text: 'Eliminar', 
          style: 'destructive', 
          onPress: async () => {
            try {
              await Almacenamiento.eliminarRuta(idRuta);
              await cargarRutasDelConductor();
            } catch (error) {
              console.error('Error eliminando ruta:', error);
            }
          } 
        }
      ]
    );
  };

  const rutasFiltradas = filtrarRutas();

  // RENDERIZADO 
  return (
    <View style={styles.contenedor}>
      {/* Fondo con gradiente V2 */}
      <View style={styles.fondoGradiente}>
        <View style={styles.particula1} />
        <View style={styles.particula2} />
        <View style={styles.particula3} />
      </View>
      
      {/* Banner Elegante de Conductor V1 + V2 */}
      {!conductorRegistrado && mostrarBannerConductor && (
        <View style={styles.bannerConductorElegante}>
          <View style={styles.contenidoBanner}>
            <View style={styles.iconoBannerContainer}>
              <Car size={24} color="#00B0FF" />
            </View>
            <View style={styles.textoBannerContainer}>
              <Text style={styles.tituloBanner}>¿Quieres ser conductor?</Text>
              <Text style={styles.subtituloBanner}>Gana dinero extra compartiendo tus rutas</Text>
            </View>
            <TouchableOpacity 
              style={styles.botonBanner}
              onPress={() => router.push('/registro-conductor')}
            >
              <Text style={styles.textoBotonBanner}>Únete aquí</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Encabezado Principal V2 */}
      <View style={styles.encabezado}>
        <View style={styles.logoContainer}>
          <Image 
            source={require('../assets/images/logopucecar.png')}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>
        <Text style={styles.textoSubtitulo}>Viajes compartidos seguros</Text>
      </View>

      {/* Buscador V1 + V2 */}
      {pestañaActiva === 'rutas' && (
        <View style={styles.contenedorBuscador}>
          <Search size={20} color="#6B7280" style={styles.iconoBuscar} />
          <TextInput
            style={styles.inputBuscar}
            placeholder="Buscar por origen o destino..."
            placeholderTextColor="#6B7280"
            value={busqueda}
            onChangeText={setBusqueda}
          />
          {cargando && (
            <View style={styles.cargandoBuscador}>
              <ActivityIndicator size="small" color="#00B0FF" />
              <Text style={styles.textoCargando}>Cargando rutas...</Text>
            </View>
          )}
        </View>
      )}

      {/* Contenido Principal */}
      <View style={styles.contenido}>
        {pestañaActiva === 'rutas' && (
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.encabezadoSeccion}>
              <Text style={styles.tituloSeccion}>Rutas Disponibles</Text>
              <TouchableOpacity 
                style={styles.botonRecargar}
                onPress={() => inicializarRutas(true)}
                disabled={cargando}
              >
                <Text style={styles.textoBotonRecargar}>
                  {cargando ? 'Cargando...' : 'Actualizar'}
                </Text>
              </TouchableOpacity>
            </View>
            
            {rutasFiltradas.map((ruta) => (
              <TouchableOpacity
                key={ruta.id || `ruta-${ruta.conductor}-${ruta.origen}`}
                onPress={() => setRutaSeleccionada(ruta)}
                style={styles.tarjetaRuta}
              >
                {/* Información del Conductor V1 + V2 */}
                <View style={styles.encabezadoRuta}>
                  <View style={styles.infoConductor}>
                    <View style={styles.avatarConductor}>
                        <Car size={18} color="#FFFFFF" />
                    </View>
                    <View>
                      <Text style={styles.nombreConductor}>{ruta.conductor}</Text>
                      <Text style={styles.infoVehiculo}>
                        {ruta.modeloCarro} • {ruta.colorCarro} • {ruta.placa}
                      </Text>

                      <TouchableOpacity 
                        style={styles.whatsappButton}
                        onPress={() => abrirWhatsApp(ruta.telefono)}
                      >
                        <Text style={styles.whatsappText}>💬 Contactar por WhatsApp</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View style={styles.ratingContainer}>
                    {renderStars(ruta.rating)}
                  </View>
                </View>

                {/* Ruta */}
                <View style={styles.rutaContainer}>
                  <View style={styles.puntoRuta}>
                    <Home size={20} color="#2196F3" /> 
                    <View style={styles.textoRutaContainer}>
                      <Text style={styles.textoRuta}>{ruta.origen}</Text>
                    </View>
                  </View>

                  <View style={styles.lineaRuta} />

                  <View style={styles.puntoRuta}>
                    <Building size={20} color="#f32121ff" /> 
                    <View style={styles.textoRutaContainer}>
                      <Text style={styles.textoRuta}>{ruta.destino}</Text>
                    </View>
                  </View>
                </View>

                {/* Detalles de la Ruta */}
                <View style={styles.detallesRuta}>
                  <View style={styles.filaDetalle}>
                    <Clock size={16} color="#00B0FF" />
                    <Text style={styles.textoDetalle}>{ruta.horaSalida}</Text>
                    {ruta.duracionTexto && (
                      <Text style={styles.textoInfoRuta}>• {ruta.duracionTexto}</Text>
                    )}
                  </View>

                  <View style={styles.filaDetalle}>
                    <Users size={16} color="#00B0FF" />
                    <Text style={[
                      styles.textoDetalle,
                      ruta.asientosDisponibles <= 0 && styles.textoSinCupos
                    ]}>
                      {ruta.asientosDisponibles <= 0 
                        ? 'Sin cupos disponibles' 
                        : `${ruta.asientosDisponibles} asientos disponibles`
                      }
                    </Text>
                  </View>
                  <View style={styles.filaDetalle}>
                    <DollarSign size={16} color="#00B0FF" />
                    <Text style={styles.textoDetalle}>{ruta.precio} por persona</Text>
                    {ruta.distanciaTexto && (
                      <Text style={styles.textoInfoRuta}>• {ruta.distanciaTexto}</Text>
                    )}
                  </View>
                </View>
                

                {/* Mapa Interactivo  */}
                <View style={styles.contenedorMapa}>
                  {rutasCargando.includes(ruta.id) ? (
                    <View style={styles.mapaCargando}>
                      <ActivityIndicator size="large" color="#00B0FF" />
                      <Text style={styles.textoMapaCargando}>Calculando ruta óptima...</Text>
                    </View>
                  ) : (
                    <MapView
                      ref={ref => { mapRefs.current[ruta.id] = ref; }}
                      style={styles.mapaReal}
                      initialRegion={{
                        latitude: ruta.coordenadas.origen.latitude,
                        longitude: ruta.coordenadas.origen.longitude,
                        latitudeDelta: 0.05,
                        longitudeDelta: 0.05,
                      }}
                      scrollEnabled={true}
                      zoomEnabled={true}
                      onLayout={async () => {
                        if (!ruta.ruta && !rutasCargando.includes(ruta.id)) {
                          await cargarRuta(ruta.id);
                        }
                      }}
                    >
                      <Marker coordinate={ruta.coordenadas.origen} title="Origen">
                        <View style={styles.marcadorOrigen}>
                          <Home size={20} color="#FFFFFF" />
                        </View>
                      </Marker>
                      <Marker coordinate={ruta.coordenadas.destino} title="Destino">
                        <View style={styles.marcadorDestino}>
                          <Building size={20} color="#FFFFFF" />
                        </View>
                      </Marker>
                      {ruta.ruta && (
                        <Polyline coordinates={ruta.ruta} strokeColor="#00B0FF" strokeWidth={4} />
                      )}
                    </MapView>
                  )}
                  
                  <View style={styles.botonOverlay}>
                    <TouchableOpacity 
                      style={styles.botonVerRuta}
                      onPress={() => verRutaCompleta(ruta)}
                    >
                      <Info size={16} color="#FFFFFF" />
                      <Text style={styles.textoBotonVerRuta}>Ver ruta completa</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Botones de Acción  */}
                <View style={styles.contenedorBotones}>
                  <TouchableOpacity 
                    style={styles.botonSecundario}
                    onPress={() => abrirNavegacionExterna(ruta)}
                  >
                    <Navigation size={16} color="#00B0FF" />
                    <Text style={styles.textoBotonSecundario}>Abrir en Maps</Text>
                  </TouchableOpacity>
                  
                  {/* SOLO MOSTRAR BOTÓN RESERVAR SI NO ES SU PROPIA RUTA */}
                  {ruta.conductor !== obtenerNombreCompletoConductor() && (
                    <TouchableOpacity 
                    style={[
                      styles.botonReservar,
                      (misReservas.some(reserva => reserva.rutaId === ruta.id && reserva.estado === 'confirmada') || 
                      ruta.asientosDisponibles <= 0) && 
                      styles.botonReservarDeshabilitado
                    ]}
                    onPress={() => manejarReservar(ruta)}
                    disabled={misReservas.some(reserva => reserva.rutaId === ruta.id && reserva.estado === 'confirmada') || 
                              ruta.asientosDisponibles <= 0}
                  >
                    <Text style={[
                      styles.textoBotonReservar,
                      (misReservas.some(reserva => reserva.rutaId === ruta.id && reserva.estado === 'confirmada') || 
                      ruta.asientosDisponibles <= 0) && 
                      styles.textoBotonReservarDeshabilitado
                    ]}>
                      {misReservas.some(reserva => reserva.rutaId === ruta.id && reserva.estado === 'confirmada') 
                        ? 'Ya Reservado' 
                        : ruta.asientosDisponibles <= 0
                          ? 'Sin Cupos'
                          : 'Reservar Viaje'
                      }
                    </Text>
                  </TouchableOpacity>
                  )}
                  
                  {/* MOSTRAR MENSAJE SI ES SU PROPIA RUTA */}
                  {ruta.conductor === obtenerNombreCompletoConductor() && (
                    <View style={styles.botonTuRuta}>
                      <Text style={styles.textoBotonTuRuta}>Tu Ruta</Text>
                    </View>
                  )}
                </View>
                
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {/* Pestaña Perfil */}
        {pestañaActiva === 'perfil' && (
          <ScrollView style={styles.contenidoPerfil} showsVerticalScrollIndicator={false}>
            <Text style={styles.tituloSeccion}>Mi Perfil</Text>
            
            <View style={styles.tarjetaPerfil}>
              {/* Avatar con opción de cambiar foto */}
              <TouchableOpacity 
                onPress={mostrarOpcionesFoto}
                disabled={subiendoFoto}
              >
                <View style={styles.avatar}>
                  {subiendoFoto ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : fotoPerfil ? (
                    <Image 
                      source={{ uri: fotoPerfil }} 
                      style={styles.avatarImagen}
                    />
                  ) : (
                    <User size={40} color="#FFFFFF" />
                  )}

                  {!subiendoFoto && (
                    <View style={styles.badgeEditarFotoContainer}>
                      <View style={styles.badgeEditarFoto}>
                        <Edit3 size={12} color="#FFFFFF" />
                      </View>
                    </View>
                  )}
                </View>
              </TouchableOpacity>
              
              <Text style={styles.nombreUsuario}>
                {usuarioActual?.email || 'Usuario PUCE'}
              </Text>
              <Text style={styles.correoUsuario}>
                {usuarioActual?.email}
              </Text>

              {/* Badge Conductor */}
              {conductorRegistrado && (
                <View style={styles.badgeConductor}>
                  <Car size={16} color="#FFFFFF" />
                  <Text style={styles.textoBadge}>Conductor Verificado</Text>
                </View>
              )}
            </View>


            {/* Botón Cerrar Sesión */}
            <TouchableOpacity 
              style={styles.botonCerrarSesion}
              onPress={manejarCerrarSesion}
            >
              <LogOut size={20} color="#FF5252" />
              <Text style={styles.textoBotonCerrarSesion}>Cerrar Sesión</Text>
            </TouchableOpacity>

            {/* HISTORIAL DE RUTAS */}
              <View style={styles.seccion}>
                <Text style={styles.tituloSeccion}>Historial de Rutas</Text>
                {rutasHistorial.length > 0 ? (
                  rutasHistorial.map((ruta) => (
                    <View key={ruta.id} style={styles.tarjetaRutaConductor}>
                      <View style={styles.encabezadoRutaConductor}>
                        <View style={styles.rutaInfo}>
                          <Text style={styles.rutaTitulo}>{ruta.origen} hacia {ruta.destino}</Text>
                          <Text style={styles.rutaHora}>{ruta.hora_salida}</Text>
                          {ruta.fecha_desactivacion && (
                            <Text style={styles.fechaDesactivacion}>
                              Finalizada: {new Date(ruta.fecha_desactivacion).toLocaleDateString()}
                            </Text>
                          )}
                        </View>
                        <View style={styles.estadoRuta}>
                          <View style={styles.badgeCompletado} />
                          <Text style={styles.textoEstado}>Completado</Text>
                        </View>
                      </View>
                    </View>
                  ))
                ) : (
                  <View style={styles.tarjetaVacia}>
                    <MapPin size={48} color="#6B7280" />
                    <Text style={styles.textoTarjetaVacia}>No hay rutas en el historial</Text>
                  </View>
                )}
              </View>
          </ScrollView>
        )}

        {/* Pestaña Conductor V1 + V2 */}
        {pestañaActiva === 'conductor' && (
          <ScrollView showsVerticalScrollIndicator={false}>
            {!conductorRegistrado ? (
              
              <View style={styles.tarjetaRegistroConductor}>
                <Car size={64} color="#00B0FF" />
                <Text style={styles.tituloConductor}>Conviértete en Conductor</Text>
                <Text style={styles.descripcionConductor}>
                  Gana dinero extra compartiendo tus rutas diarias a la PUCE. 
                  Llena tu vehículo y reduce tus costos de transporte.
                </Text>
                <TouchableOpacity 
                  style={styles.botonRegistroConductor}
                  onPress={() => router.push('/registro-conductor')}
                >
                  <Text style={styles.textoBotonRegistro}>Registrarse como Conductor</Text>
                </TouchableOpacity>
              </View>
            ) : (
              
              <View>
                <View style={styles.tarjetaPerfilConductor}>
                  <View style={styles.encabezadoPerfilConductor}>
                    <View style={styles.avatarConductorGrande}>
                      {fotoPerfil ? (
                        <Image 
                          source={{ uri: fotoPerfil }} 
                          style={styles.avatarImagenGrande}
                        />
                      ) : (
                        <Car size={32} color="#FFFFFF" />
                      )}
                    </View>
                    <View style={styles.infoPrincipalConductor}>
                      <Text style={styles.nombreConductorPrincipal}>
                        {obtenerNombreCompletoConductor()}
                      </Text>
                      <Text style={styles.estadoConductor}>Conductor Activo</Text>
                    </View>
                    <TouchableOpacity 
                      style={styles.botonEditarConductor}
                      onPress={manejarEditarConductor}
                    >
                      <Edit3 size={20} color="#00B0FF" />
                    </TouchableOpacity>
                  </View>

                  <View style={styles.detallesVehiculo}>
                    <Text style={styles.tituloDetallesVehiculo}>Información del Vehículo</Text>
                    <View style={styles.filaDetalleVehiculo}>
                      <Text style={styles.etiquetaDetalle}>Marca:</Text>
                      <Text style={styles.valorDetalle}>{infoConductor?.marca_auto}</Text>
                    </View>
                    <View style={styles.filaDetalleVehiculo}>
                      <Text style={styles.etiquetaDetalle}>Color:</Text>
                      <Text style={styles.valorDetalle}>{infoConductor?.color_auto}</Text>
                    </View>
                    <View style={styles.filaDetalleVehiculo}>
                      <Text style={styles.etiquetaDetalle}>Placa:</Text>
                      <Text style={styles.valorDetalle}>{infoConductor?.placa}</Text>
                    </View>
                    <View style={styles.filaDetalleVehiculo}>
                      <Text style={styles.etiquetaDetalle}>Teléfono:</Text>
                      <Text style={styles.valorDetalle}>
                        {infoConductor?.telefono?.replace('593 ', '')}
                      </Text>
                    </View>
                  </View>
                </View>

                <TouchableOpacity 
                  style={styles.botonCrearRuta}
                  onPress={() => router.push('/crear-ruta')}
                >
                  <Plus size={24} color="#FFFFFF" />
                  <Text style={styles.textoBotonCrearRuta}>Crear Nueva Ruta</Text>
                </TouchableOpacity>

                <Text style={styles.tituloSeccion}>Mis Rutas Activas</Text>

                  {misRutas.length > 0 ? (
                    misRutas.map((ruta) => (
                      <View key={ruta.id} style={styles.tarjetaRutaConductor}>
                        <View style={styles.encabezadoRutaConductor}>
                          <View style={styles.rutaInfo}>
                            <Text style={styles.rutaTitulo}>{ruta.origen} hacia {ruta.destino}</Text>
                            <Text style={styles.rutaHora}>{ruta.horaSalida}</Text>
                          </View>
                          <View style={styles.estadoRuta}>
                            <View style={styles.badgeActivo} />
                            <Text style={styles.textoEstado}>Activa</Text>
                          </View>
                        </View>

                        <View style={styles.botonesRuta}>
                          <TouchableOpacity
                            style={styles.botonEditar}
                            onPress={() => editarRuta(ruta)}
                          >
                            <Text style={styles.textoBoton}>Editar</Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={styles.botonEliminar}
                            onPress={() => eliminarRuta(ruta.id)}
                          >
                            <Text style={styles.textoBoton}>Eliminar</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ))
                  ) : (
                    <View style={styles.tarjetaVacia}>
                      <MapPin size={48} color="#6B7280" />
                      <Text style={styles.textoTarjetaVacia}>No tienes rutas activas</Text>
                    </View>
                  )}
              </View>
              )}
          </ScrollView>
        )}

        {/* NUEVA PESTAÑA DE RESERVAS */}
        {pestañaActiva === 'reservas' && (
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.encabezadoSeccion}>
              <Text style={styles.tituloSeccion}>Mis Reservas</Text>
              <TouchableOpacity 
                style={styles.botonRecargar}
                onPress={cargarMisReservas}
              >
                <Text style={styles.textoBotonRecargar}>Actualizar</Text>
              </TouchableOpacity>
            </View>

            {misReservas.length > 0 ? (
              misReservas.map((reserva) => (
                <View key={reserva.id} style={styles.tarjetaReserva}>
                  <View style={styles.encabezadoReserva}>
                    <View style={styles.infoReserva}>
                      <Text style={styles.rutaTitulo}>{reserva.origen} hacia {reserva.destino}</Text>
                      <Text style={styles.conductorReserva}>Conductor: {reserva.conductor}</Text>

                      <View style={styles.infoAutoContainer}>
                        <Car size={14} color="#00B0FF" />
                        <Text style={styles.infoAuto}>
                          {reserva.modeloCarro} • {reserva.colorCarro} • {reserva.placa}
                        </Text>
                      </View>
                      <View style={styles.detallesReserva}>
                        <View style={styles.filaDetalleReserva}>
                          <Calendar size={14} color="#00B0FF" />
                          <Text style={styles.textoDetalleReserva}>{reserva.horaSalida}</Text>
                        </View>
                        <View style={styles.filaDetalleReserva}>
                          <DollarSign size={14} color="#00B0FF" />
                          <Text style={styles.textoDetalleReserva}>{reserva.precio}</Text>
                        </View>
                      </View>
                      <Text style={styles.fechaReserva}>
                        Reservado: {new Date(reserva.fechaReserva).toLocaleDateString()}
                      </Text>
                    </View>
                    <View style={styles.estadoReserva}>
                      <View style={[
                        styles.badgeEstadoReserva,
                        reserva.estado === 'confirmada' ? styles.badgeConfirmada : styles.badgeCancelada
                      ]} />
                      <Text style={styles.textoEstadoReserva}>
                        {reserva.estado === 'confirmada' ? 'Confirmada' : 'Cancelada'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.botonesReserva}>
                    <TouchableOpacity 
                      style={styles.botonWhatsAppReserva}
                      onPress={() => abrirWhatsApp(reserva.telefonoConductor)}
                    >
                      <Text style={styles.textoBotonWhatsApp}>Contactar Conductor</Text>
                    </TouchableOpacity>
                    
                    <TouchableOpacity 
                      style={styles.botonCancelarReserva}
                      onPress={() => cancelarReserva(reserva.id)}
                    >
                      <Trash2 size={16} color="#FF5252" />
                      <Text style={styles.textoBotonCancelar}>Cancelar</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            ) : (
              <View style={styles.tarjetaVacia}>
                <Calendar size={48} color="#6B7280" />
                <Text style={styles.textoTarjetaVacia}>No tienes reservas activas</Text>
                <Text style={styles.subtextoTarjetaVacia}>
                  Encuentra rutas disponibles y haz tu primera reserva
                </Text>
              </View>
            )}
          </ScrollView>
        )}
      </View>

      {/* Menú Inferior ACTUALIZADO*/}
      <View style={styles.menuInferior}>
        <TouchableOpacity 
          style={[styles.botonMenu, pestañaActiva === 'rutas' && styles.botonMenuActivo]}
          onPress={() => {
            setRutaSeleccionada(null);   
            setPestañaActiva('rutas');   
          }}
        >
          <MapPin size={24} color={pestañaActiva === 'rutas' ? '#00B0FF' : '#6B7280'} />
          <Text style={[styles.textoMenu, pestañaActiva === 'rutas' && styles.textoMenuActivo]}>
            Rutas
          </Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.botonMenu, pestañaActiva === 'reservas' && styles.botonMenuActivo]}
          onPress={() => setPestañaActiva('reservas')}
        >
          <Calendar size={24} color={pestañaActiva === 'reservas' ? '#00B0FF' : '#6B7280'} />
          <Text style={[styles.textoMenu, pestañaActiva === 'reservas' && styles.textoMenuActivo]}>
            Mis Reservas
          </Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.botonMenu, pestañaActiva === 'perfil' && styles.botonMenuActivo]}
          onPress={() => setPestañaActiva('perfil')}
        >
          <User size={24} color={pestañaActiva === 'perfil' ? '#00B0FF' : '#6B7280'} />
          <Text style={[styles.textoMenu, pestañaActiva === 'perfil' && styles.textoMenuActivo]}>
            Mi Perfil
          </Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.botonMenu, pestañaActiva === 'conductor' && styles.botonMenuActivo]}
          onPress={() => setPestañaActiva('conductor')}
        >
          <Car size={24} color={pestañaActiva === 'conductor' ? '#00B0FF' : '#6B7280'} />
          <Text style={[styles.textoMenu, pestañaActiva === 'conductor' && styles.textoMenuActivo]}>
            Perfil Driver
          </Text>
        </TouchableOpacity>
      </View>

      {/* Modal de Mapa */}
      <Modal visible={mostrarModalMapa} transparent={true} animationType="slide">
        <View style={styles.overlayModal}>
          <Animated.View style={[styles.modalMapa, { transform: [{ scale: animacionModal }] }]}>
            <View style={styles.encabezadoModalMapa}>
              <View style={styles.infoRutaModal}>
                <Text style={styles.tituloModalMapa}>
                  {rutaSeleccionada?.origen} hacia {rutaSeleccionada?.destino}
                </Text>
                {rutaSeleccionada?.distanciaTexto && rutaSeleccionada?.duracionTexto && (
                  <Text style={styles.subtituloModalMapa}>
                    {rutaSeleccionada.distanciaTexto} • {rutaSeleccionada.duracionTexto}
                  </Text>
                )}
              </View>
              <TouchableOpacity style={styles.botonCerrarModal} onPress={cerrarModal}>
                <X size={24} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            {rutaSeleccionada && (
              <View style={styles.contenedorMapaCompleto}>
                {!rutaSeleccionada.ruta ? (
                  <View style={styles.mapaCargandoCompleto}>
                    <ActivityIndicator size="large" color="#00B0FF" />
                    <Text style={styles.textoMapaCargando1}>Calculando ruta detallada...</Text>
                  </View>
                ) : (
                  <MapView
                    ref={mapRef}
                    style={styles.mapaCompleto}
                    initialRegion={{
                      latitude: rutaSeleccionada.coordenadas.origen.latitude,
                      longitude: rutaSeleccionada.coordenadas.origen.longitude,
                      latitudeDelta: 0.1,
                      longitudeDelta: 0.1,
                    }}
                    scrollEnabled={true}
                    zoomEnabled={true}
                    onMapReady={() => {
                      if (rutaSeleccionada?.ruta && mapRef.current) {
                        (mapRef.current as any).fitToCoordinates(rutaSeleccionada.ruta, {
                          edgePadding: { top: 50, right: 50, bottom: 50, left: 50 },
                          animated: true,
                        });
                      }
                    }}
                  >
                    <Marker coordinate={rutaSeleccionada.coordenadas.origen}>
                      <View style={styles.marcadorOrigenGrande}>
                        <Home size={24} color="#FFFFFF" />
                      </View>
                    </Marker>
                    <Marker coordinate={rutaSeleccionada.coordenadas.destino}>
                      <View style={styles.marcadorDestinoGrande}>
                        <Building size={24} color="#FFFFFF" />
                      </View>
                    </Marker>
                    <Polyline coordinates={rutaSeleccionada.ruta} strokeColor="#00B0FF" strokeWidth={6} />
                  </MapView>
                )}
              </View>
            )}
          </Animated.View>
        </View>
      </Modal>

    {/* Modal de Pantalla Inicio */}
      <Modal
        visible={cargando}
        transparent
        animationType="fade"
      >
        <View style={styles.overlayModal}>
          <View style={styles.modalElegante}>
            <Text style={styles.tituloModal}>Cargando...</Text>
            <Text style={styles.mensajeModal}>Por favor espera mientras se cargan los datos.</Text>
            <ActivityIndicator size="large" color="#00B0FF" />
          </View>
        </View>
      </Modal>

      {/* Modal de Reserva ACTUALIZADO */}
      <Modal visible={mostrarModalReserva} transparent={true} animationType="fade">
        <View style={styles.overlayModal}>
          <Animated.View style={[styles.modalElegante, { transform: [{ scale: animacionModal }] }]}>
            <TouchableOpacity style={styles.botonCerrarModal} onPress={cerrarModal}>
              <X size={20} color="#6B7280" />
            </TouchableOpacity>
            <View style={styles.contenedorIconoModal}>
              <Calendar size={32} color="#00B0FF" />
            </View>
            <Text style={styles.tituloModal}>Confirmar Reserva</Text>
            {rutaParaReservar && (
              <>
                <Text style={styles.mensajeModal}>
                  ¿Quieres reservar el viaje con {rutaParaReservar?.conductor}?
                </Text>
                <View style={styles.detallesReservaModal}>
                    <View style={[styles.filaDetalleModal, { flexDirection: 'column' }]}>
                    <Text style={styles.etiquetaModal}>Ruta:</Text>
                    <Text style={styles.valorModal}>
                      {rutaParaReservar.origen} hacia {rutaParaReservar.destino}
                    </Text>
                  </View>

                  <View style={styles.filaDetalleModal}>
                    <Text style={styles.etiquetaModal}>Vehículo:</Text>
                    <Text style={styles.valorModal}>{rutaParaReservar.modeloCarro} - {rutaParaReservar.colorCarro}</Text>
                  </View>

                  <View style={styles.filaDetalleModal}>
                    <Text style={styles.etiquetaModal}>Placa:</Text>
                    <Text style={styles.valorModal}>{rutaParaReservar.placa}</Text>
                  </View>

                  <View style={styles.filaDetalleModal}>
                    <Text style={styles.etiquetaModal}>Hora:</Text>
                    <Text style={styles.valorModal}>{rutaParaReservar.horaSalida}</Text>
                  </View>

                  <View style={styles.filaDetalleModal}>
                    <Text style={styles.etiquetaModal}>Precio:</Text>
                    <Text style={styles.valorModal}>{rutaParaReservar.precio}</Text>
                  </View>
                </View>
              </>
            )}
            {rutaParaReservar && rutaParaReservar.asientosDisponibles <= 0 && (
              <Text style={styles.textoErrorModal}>
                Ya no hay asientos disponibles en esta ruta
              </Text>
            )}
            <View style={styles.contenedorBotonesModal}>
              <TouchableOpacity style={styles.botonSecundarioModal} onPress={cerrarModal}>
                <Text style={styles.textoBotonSecundarioModal}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.botonPrincipalModal} onPress={confirmarReserva}>
                <Text style={styles.textoBotonEntendido}>Confirmar Reserva</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </View>
      </Modal>

      {/* Modal de Editar Conductor V2 */}
      <Modal visible={mostrarModalEditarConductor} transparent={true} animationType="fade">
        <View style={styles.overlayModal}>
          <Animated.View style={[styles.modalElegante, { transform: [{ scale: animacionModal }] }]}>
            <TouchableOpacity style={styles.botonCerrarModal} onPress={cerrarModal}>
              <X size={20} color="#6B7280" />
            </TouchableOpacity>
            <View style={styles.contenedorIconoModal}>
              <Edit3 size={32} color="#00B0FF" />
            </View>
            <Text style={styles.tituloModal}>Editar Perfil de Conductor</Text>
            <Text style={styles.descripcionModal}>
              Para editar tu información de conductor, visita la sección de registro
            </Text>
            <View style={styles.contenedorBotonesModal}>
              <TouchableOpacity style={styles.botonSecundarioModal} onPress={cerrarModal}>
                <Text style={styles.textoBotonSecundarioModal}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.botonPrincipalModal} onPress={() => {
                cerrarModal();
                router.push('/registro-conductor');
              }}>
                <Text style={styles.textoBotonEntendido}>Editar Perfil</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </View>
      </Modal>

      {/* Modal de Cerrar Sesión */}
      <Modal visible={mostrarModalCerrarSesion} transparent={true} animationType="fade">
        <View style={styles.overlayModal}>
          <Animated.View style={[styles.modalElegante, { transform: [{ scale: animacionModal }] }]}>
            <TouchableOpacity style={styles.botonCerrarModal} onPress={cerrarModal}>
              <X size={20} color="#6B7280" />
            </TouchableOpacity>
            <View style={[styles.contenedorIconoModal, styles.contenedorIconoError]}>
              <AlertTriangle size={32} color="#FF5252" />
            </View>
            <Text style={styles.tituloModal}>Cerrar Sesión</Text>
            <Text style={styles.mensajeModal}>¿Estás seguro de que quieres cerrar sesión?</Text>
            <Text style={styles.descripcionModal}>Volverás a la pantalla de inicio de sesión</Text>
            <View style={styles.contenedorBotonesModal}>
              <TouchableOpacity style={styles.botonSecundarioModal} onPress={cerrarModal}>
                <Text style={styles.textoBotonSecundarioModal}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.botonPrincipalModalCerrarSesion} onPress={cerrarSesion}>
                <Text style={styles.textoBotonEntendido}>Sí, cerrar sesión</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}

// ESTILOS CORREGIDOS Y ACTUALIZADOS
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
  bannerConductorElegante: {
    backgroundColor: 'rgba(0, 176, 255, 0.1)',
    margin: 18,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0, 176, 255, 0.2)',
    padding: 16,
    shadowColor: '#00B0FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    marginTop: 70,
  },
  contenidoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconoBannerContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 176, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  textoBannerContainer: {
    flex: 1,
  },
  tituloBanner: {
    fontSize: 16,
    fontWeight: '600',
    color: '#00B0FF',
    marginBottom: 2,
  },
  subtituloBanner: {
    fontSize: 12,
    color: '#6B7280',
  },
  botonBanner: {
    backgroundColor: '#00B0FF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  textoBotonBanner: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  encabezado: {
    alignItems: 'center',
    paddingTop: 20,
    paddingBottom: 20,
    backgroundColor: 'rgba(39, 73, 245, 0.1)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(185, 185, 185, 0.39)',
  },
  logoContainer: {
    padding: 8,
  },
  logo: {
    width: 100,
    height: 100,
  },
  textoSubtitulo: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: -10,
  },
  contenedorBuscador: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(17, 25, 40, 0.95)',
    margin: 16,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  iconoBuscar: {
    marginRight: 12,
  },
  inputBuscar: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 16,
    color: '#FFFFFF',
  },
  cargandoBuscador: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  textoCargando: {
    fontSize: 12,
    color: '#00B0FF',
  },
  contenido: {
    flex: 1,
    paddingHorizontal: 16,
  },
  contenidoPerfil: {
    flex: 1,
  },
  encabezadoSeccion: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    marginTop: 8,
  },
  tituloSeccion: {
    fontSize: 20,
    fontWeight: '600',
    color: '#FFFFFF',
    marginTop: 15,
  },
  botonRecargar: {
    backgroundColor: 'rgba(0, 176, 255, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(0, 176, 255, 0.3)',
  },
  textoBotonRecargar: {
    color: '#00B0FF',
    fontSize: 12,
    fontWeight: '600',
  },
  tarjetaRuta: {
    backgroundColor: 'rgba(17, 25, 40, 0.95)',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  encabezadoRuta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  infoConductor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  avatarConductor: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#00B0FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  nombreConductor: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  infoVehiculo: {
    fontSize: 12,
    color: '#6B7280',
  },
  ratingContainer: {
    alignItems: 'flex-end',
  },
  starsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 6,
    borderRadius: 8,
    marginTop: 40,
  },
  ratingText: {
    marginLeft: 4,
    fontSize: 12,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  contenedorMapa: {
    marginBottom: 16,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    height: 150,
  },
  mapaReal: {
    height: 150,
    width: '100%',
    borderRadius: 12,
  },
  mapaCargando: {
    height: 150,
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
    gap: 8,
  },
  textoMapaCargando: {
    color: '#6B7280',
    fontSize: 14,
  },
  botonOverlay: {
    position: 'absolute',
    top: 8,
    right: 8,
  },
  botonVerRuta: {
    backgroundColor: 'rgba(0, 176, 255, 0.9)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    gap: 6,
  },
  textoBotonVerRuta: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  marcadorOrigen: {
    backgroundColor: '#00B0FF',
    padding: 6,
    borderRadius: 12,
  },
  marcadorDestino: {
    backgroundColor: '#FF5252',
    padding: 6,
    borderRadius: 12,
  },
  contenedorBotones: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
  },
  botonSecundario: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 176, 255, 0.08)',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0, 176, 255, 0.3)',
    gap: 6,
  },
  textoBotonSecundario: {
    color: '#00B0FF',
    fontSize: 14,
    fontWeight: '600',
  },
  botonReservar: {
    flex: 1,
    backgroundColor: '#00B0FF',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#00B0FF',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  textoBotonReservar: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  tarjetaPerfil: {
    backgroundColor: 'rgba(17, 25, 40, 0.95)',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    position: 'relative',
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#00B0FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarImagen: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  badgeEditarFoto: {
    position: 'absolute',
    bottom: 10,
    right: '35%',
    backgroundColor: '#00B0FF',
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#0A1429',
  },
  nombreUsuario: {
    fontSize: 20,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  correoUsuario: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 16,
  },
  badgeConductor: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#00B0FF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 6,
  },
  textoBadge: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: 'rgba(17, 25, 40, 0.95)',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  stat: {
    alignItems: 'center',
  },
  statNumero: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#00B0FF',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#6B7280',
  },
  botonCerrarSesion: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 82, 82, 0.1)',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 82, 82, 0.3)',
    gap: 8,
  },
  textoBotonCerrarSesion: {
    color: '#FF5252',
    fontSize: 16,
    fontWeight: '600',
  },
  tarjetaRegistroConductor: {
    backgroundColor: 'rgba(17, 25, 40, 0.95)',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(0, 176, 255, 0.3)',
    borderStyle: 'dashed',
    marginTop: 30,
  },
  tituloConductor: {
    fontSize: 20,
    fontWeight: '600',
    color: '#FFFFFF',
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  descripcionConductor: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  botonRegistroConductor: {
    backgroundColor: '#00B0FF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  textoBotonRegistro: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  tarjetaPerfilConductor: {
    backgroundColor: 'rgba(17, 25, 40, 0.95)',
    borderRadius: 20,
    padding: 24,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(0, 176, 255, 0.3)',
    shadowColor: '#00B0FF',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 8,
    marginTop: 30
  },
  encabezadoPerfilConductor: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  avatarConductorGrande: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#00B0FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  avatarConductorPequeña: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#00B0FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  avatarImagenGrande: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  infoPrincipalConductor: {
    flex: 1,
  },
  nombreConductorPrincipal: {
    fontSize: 20,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  estadoConductor: {
    fontSize: 14,
    color: '#00B0FF',
    fontWeight: '600',
  },
  botonEditarConductor: {
    padding: 8,
    backgroundColor: 'rgba(0, 176, 255, 0.1)',
    borderRadius: 8,
  },
  detallesVehiculo: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.05)',
    paddingTop: 16,
  },
  tituloDetallesVehiculo: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 12,
  },
  filaDetalleVehiculo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  etiquetaDetalle: {
    fontSize: 14,
    color: '#6B7280',
  },
  valorDetalle: {
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  botonCrearRuta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#00B0FF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
    gap: 8,
  },
  textoBotonCrearRuta: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  tarjetaRutaConductor: {
    backgroundColor: 'rgba(17, 25, 40, 0.95)',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  encabezadoRutaConductor: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  rutaInfo: {
    flex: 1,
  },
  rutaTitulo: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  rutaHora: {
    fontSize: 14,
    color: '#00B0FF',
  },
  estadoRuta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  badgeActivo: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#00B0FF',
  },
  badgeCompletado: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10B981',
  },
  textoEstado: {
    fontSize: 12,
    color: '#00B0FF',
    fontWeight: '600',
  },
  tarjetaVacia: {
    backgroundColor: 'rgba(17, 25, 40, 0.95)',
    padding: 32,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  textoTarjetaVacia: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginTop: 16,
    marginBottom: 8,
  },
  subtextoTarjetaVacia: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
  },
  menuInferior: {
    flexDirection: 'row',
    backgroundColor: 'rgba(17, 25, 40, 0.95)',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.05)',
  },
  botonMenu: {
    flex: 1,
    alignItems: 'center',
    padding: 8,
  },
  botonMenuActivo: {},
  textoMenu: {
    fontSize: 10,
    color: '#6B7280',
    marginTop: 4,
    textAlign: 'center'
  },
  textoMenuActivo: {
    color: '#00B0FF',
    fontWeight: '600',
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
  },
  modalMapa: {
    backgroundColor: 'rgba(17, 25, 40, 0.98)',
    borderRadius: 24,
    overflow: 'hidden',
    width: '100%',
    height: '90%',
    borderWidth: 1,
    borderColor: 'rgba(0, 176, 255, 0.2)',
  },
  encabezadoModalMapa: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: 20,
    backgroundColor: 'rgba(17, 25, 40, 0.98)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  infoRutaModal: {
    flex: 1,
  },
  tituloModalMapa: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  subtituloModalMapa: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 4,
  },
  contenedorMapaCompleto: {
    flex: 1,
  },
  mapaCompleto: {
    flex: 1,
    width: '100%',
  },
  mapaCargandoCompleto: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  textoMapaCargando1: {
    color: '#6B7280',
    fontSize: 14,
  },
  botonCerrarModal: {
    position: 'absolute',
    top: 10,
    right: 10,
    padding: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 8,
  },
  contenedorIconoModal: {
    marginBottom: 20,
  },
  contenedorIconoError: {
    backgroundColor: 'rgba(255, 82, 82, 0.1)',
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 82, 82, 0.3)',
  },
  tituloModal: {
    fontSize: 20,
    fontWeight: '600',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 12,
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
  contenedorBotonesModal: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  botonPrincipalModal: {
    backgroundColor: '#00B0FF',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    flex: 1,
  },
  botonPrincipalModalCerrarSesion: {
    backgroundColor: '#FF5252',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    flex: 1,
  },
  botonSecundarioModal: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    flex: 1,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  textoBotonSecundarioModal: {
    color: '#6B7280',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  textoBotonEntendido: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  marcadorOrigenGrande: {
    backgroundColor: '#00B0FF',
    padding: 8,
    borderRadius: 16,
  },
  marcadorDestinoGrande: {
    backgroundColor: '#FF5252',
    padding: 8,
    borderRadius: 16,
  },
  whatsappButton: {
    backgroundColor: '#25D366',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginTop: 4,
    alignSelf: 'flex-start',
  },
  whatsappText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  rutaContainer: {
    marginBottom: 16,
  },
  puntoRuta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 0,
    marginTop: -5,
  },
  textoRutaContainer: {
    flex: 1,
  },
  lineaRuta: {
    width: 2,
    height: 15,
    backgroundColor: '#FFFFFF',
    marginLeft: 10,
    marginBottom: 4,
  },
  textoRuta: {
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  detallesRuta: {
    gap: 8,
    marginBottom: 16,
  },
  filaDetalle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  textoDetalle: {
    fontSize: 14,
    color: '#6B7280',
    letterSpacing: 0.3,
  },
  textoInfoRuta: {
    fontSize: 12,
    color: '#00B0FF',
    fontWeight: '600',
    marginLeft: 4,
    letterSpacing: 0.3,
  },
  botonesRuta: { 
    flexDirection: 'row', 
    justifyContent: 'flex-end', 
    gap: 12, 
    marginTop: 8 
  },
  botonEditar: { 
    backgroundColor: '#00B0FF', 
    padding: 8, 
    borderRadius: 8 
  },
  botonEliminar: { 
    backgroundColor: '#EF4444', 
    padding: 8, 
    borderRadius: 8 
  },
  textoBoton: { 
    color: '#FFF', 
    fontWeight: '600' 
  },
  fechaDesactivacion: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 4,
  },
  seccion: {
    marginTop: 24,
    marginBottom: 16,
  },

  // NUEVOS ESTILOS PARA RESERVAS

  infoAutoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
    marginTop: 4,
  },

  infoAuto: {
    fontSize: 13,
    color: '#6B7280',
    fontWeight: '500',
  },
  tarjetaReserva: {
    backgroundColor: 'rgba(17, 25, 40, 0.95)',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  encabezadoReserva: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  infoReserva: {
    flex: 1,
  },
  conductorReserva: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 8,
  },
  detallesReserva: {
    gap: 6,
    marginBottom: 8,
  },
  filaDetalleReserva: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  textoDetalleReserva: {
    fontSize: 13,
    color: '#6B7280',
  },
  fechaReserva: {
    fontSize: 12,
    color: '#6B7280',
    fontStyle: 'italic',
  },
  estadoReserva: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  badgeEstadoReserva: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  badgeConfirmada: {
    backgroundColor: '#00B0FF',
  },
  badgeCancelada: {
    backgroundColor: '#FF5252',
  },
  textoEstadoReserva: {
    fontSize: 12,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  botonesReserva: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  botonWhatsAppReserva: {
    backgroundColor: '#25D366',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    flex: 2,
    alignItems: 'center',
  },
  textoBotonWhatsApp: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  botonCancelarReserva: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 82, 82, 0.1)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 82, 82, 0.3)',
    gap: 6,
    flex: 1,
  },
  textoBotonCancelar: {
    color: '#FF5252',
    fontSize: 14,
    fontWeight: '600',
  },
  detallesReservaModal: {
    width: '100%',
    marginBottom: 20,
    padding: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
  },
  filaDetalleModal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  etiquetaModal: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '600',
  },
  valorModal: {
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  
  botonReservarDeshabilitado: {
    backgroundColor: '#10B981',
    opacity: 0.7,
  },


  textoBotonReservarDeshabilitado: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  botonTuRuta: {
    flex: 1,
    backgroundColor: 'rgba(255, 193, 7, 0.1)',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 193, 7, 0.3)',
  },
  textoBotonTuRuta: {
    color: '#FFC107',
    fontSize: 14,
    fontWeight: '600',
  },

  textoSinCupos: {
    color: '#FF5252',
    fontWeight: '600',
  },

  textoErrorModal: {
    color: '#FF5252',
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 16,
  },
badgeEditarFotoContainer: {
  position: 'absolute',
  bottom: -5, 
  right: 1,  
},
 avatarImagenConductor: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
}); 