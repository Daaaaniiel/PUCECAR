<<<<<<< HEAD
// crear-ruta.tsx - VERSIÓN COMPLETA CORREGIDA

=======
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
import { Stack } from "expo-router";
import DateTimePicker from '@react-native-community/datetimepicker';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { useLocalSearchParams } from 'expo-router';
<<<<<<< HEAD
import { 
  ArrowLeft, 
  Calendar, 
  CalendarCheck, 
  Car, 
  Check, 
  Clock, 
  Locate, 
  MapPin, 
  Navigation, 
  Repeat2, 
  Search, 
  X 
} from 'lucide-react-native';
import React, { useEffect, useRef, useState, useCallback } from 'react';
=======
import { ArrowLeft, Calendar, Car, Clock, Locate, MapPin, Navigation, Repeat2, Save, Search, X } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  Easing,
  Keyboard,
  Modal,
<<<<<<< HEAD
  PanResponder,
=======
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
<<<<<<< HEAD
import { CacheService } from '../utils/cache';
import { Almacenamiento } from '@/utils/almacenamiento';

export const screenOptions = {
  headerShown: false,
};

interface Ruta {
  id?: string;
  conductor_id: string;
  conductor: string;
  origen: string;
  destino: string;
  hora_salida: string;
  horaSalida?: string;
  precio: string;
  precio_numero: number;
  activo: boolean;
  fecha_creacion?: string;
  placa: string;
  ruta?: any;
  distancia?: number;
  duracion?: number;
  distanciaTexto?: string;
  duracionTexto?: string;
  notas?: string;
  estado?: string;
  asientosDisponibles?: number;
  modeloCarro?: string;
  colorCarro?: string;
  telefono?: string;
  rating?: number;
  coordenadas?: {
    origen: { lat: number; lng: number };
    destino: { lat: number; lng: number };
  };
}
=======
import { Almacenamiento } from '@/utils/almacenamiento'; // Importar el almacenamiento
import { useSearchParams } from 'expo-router/build/hooks';
export const screenOptions = {
  headerShown: false, // Esto quita el header automático
};
  interface Ruta {
    id?: string; // el id de Firebase
    conductor_id: string;
    conductor: string;
    origen: string;
    destino: string;
    hora_salida: string;
    horaSalida?: string;
    precio: string;
    precio_numero: number;
    activo: boolean;
    fecha_creacion?: string;
    placa: string;
    ruta?: any; // puedes afinar el tipo si quieres
    distancia?: number;
    duracion?: number;
    distanciaTexto?: string;
    duracionTexto?: string;
    notas?: string;
    estado?: string;
    asientosDisponibles?: number;
    modeloCarro?: string;
    colorCarro?: string;
    telefono?: string;
    rating?: number;
    coordenadas?: {
      origen: { lat: number; lng: number };
      destino: { lat: number; lng: number };
    };
  }
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

// CLASE NavigationService - FUERA del componente
class NavigationService {
  private static instance: NavigationService;
  private apiKey: string = 'eyJvcmciOiI1YjNjZTM1OTc4NTExMTAwMDFjZjYyNDgiLCJpZCI6IjZjNTNlNzQyYTkxNzRkYjM4Y2IwYjlkYjIxMjQyNmU1IiwiaCI6Im11cm11cjY0In0=';
  private baseURL: string = 'https://api.openrouteservice.org/v2';

  static getInstance(): NavigationService {
    if (!NavigationService.instance) {
      NavigationService.instance = new NavigationService();
    }
    return NavigationService.instance;
  }

  private _searchCache: Record<string, any[]> = {};

  async buscarLugares(query: string, ubicacionActual?: { latitude: number; longitude: number }) {
    if (!query || query.trim().length === 0) return [];

    const key = query.trim().toLowerCase();
    if (this._searchCache[key]) {
      return this._searchCache[key];
    }

    try {
      let url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(query)}&addressdetails=1&limit=8&extratags=1&namedetails=1&countrycodes=ec&accept-language=es`;

      if (ubicacionActual) {
        const delta = 0.12;
        const left = ubicacionActual.longitude - delta;
        const top = ubicacionActual.latitude + delta;
        const right = ubicacionActual.longitude + delta;
        const bottom = ubicacionActual.latitude - delta;
        url += `&viewbox=${left},${top},${right},${bottom}&bounded=0`;
      }

      const response = await fetch(url, {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'pucecar-app/1.0'
        }
      });

      if (!response.ok) {
        console.warn('Nominatim status:', response.status);
        return this.busquedaFallback(query);
      }

      const data = await response.json();

      const resultados = data.map((item: any, idx: number) => {
        const nombre = item.namedetails?.name || (item.display_name?.split(',')[0]) || `Lugar ${idx+1}`;
        const direccion = [
          item.address?.road,
          item.address?.neighbourhood,
          item.address?.suburb,
          item.address?.city || item.address?.town || item.address?.village,
          item.address?.state,
          item.address?.country
        ].filter(Boolean).slice(0,4).join(', ');

        return {
          id: item.place_id || `nom-${idx}`,
          nombre,
          direccion: direccion || item.display_name,
          coordenadas: {
            latitude: parseFloat(item.lat),
            longitude: parseFloat(item.lon)
          },
          tipo: item.type || item.class || 'unknown',
          raw: item
        };
      });

      this._searchCache[key] = resultados;
      setTimeout(() => { delete this._searchCache[key]; }, 120000);

      return resultados;
    } catch (err) {
      console.warn('Error buscando lugares con Nominatim:', err);
      return this.busquedaFallback(query);
    }
  }

  private busquedaFallback(query: string) {
    const lugaresComunes = [
      { 
        id: '1', 
        nombre: 'PUCE - Pontificia Universidad Católica', 
        direccion: 'Av. 12 de Octubre y Roca, Quito',
        coordenadas: { latitude: -0.1990, longitude: -78.4833 }
      },
      { 
        id: '2', 
        nombre: 'Centro Histórico de Quito', 
        direccion: 'Plaza de la Independencia, Quito',
        coordenadas: { latitude: -0.2200, longitude: -78.5125 }
      },
      { 
        id: '3', 
        nombre: 'Terminal Quitumbe', 
        direccion: 'Quitumbe, Quito',
        coordenadas: { latitude: -0.2900, longitude: -78.5400 }
      },
      { 
        id: '4', 
        nombre: 'Terminal Carcelén', 
        direccion: 'Carcelén, Quito',
        coordenadas: { latitude: -0.1500, longitude: -78.4500 }
      },
      { 
        id: '5', 
        nombre: 'Plaza Foch - La Mariscal', 
        direccion: 'La Mariscal, Quito',
        coordenadas: { latitude: -0.2050, longitude: -78.4950 }
      },
      { 
        id: '6', 
        nombre: 'CCI - Centro Comercial Iñaquito', 
        direccion: 'Iñaquito, Quito',
        coordenadas: { latitude: -0.1800, longitude: -78.4800 }
      },
      { 
        id: '7', 
        nombre: 'Mitad del Mundo', 
        direccion: 'San Antonio de Pichincha',
        coordenadas: { latitude: -0.0022, longitude: -78.4558 }
      },
      { 
        id: '8', 
        nombre: 'Teleférico de Quito', 
        direccion: 'Volcán Pichincha, Quito',
        coordenadas: { latitude: -0.2083, longitude: -78.5319 }
      },
      { 
        id: '9', 
        nombre: 'Parque La Carolina', 
        direccion: 'La Carolina, Quito',
        coordenadas: { latitude: -0.1756, longitude: -78.4806 }
      },
      { 
        id: '10', 
        nombre: 'Aeropuerto Mariscal Sucre', 
        direccion: 'Tababela, Quito',
        coordenadas: { latitude: -0.1139, longitude: -78.3575 }
      },
    ];

    return lugaresComunes.filter(lugar =>
      lugar.nombre.toLowerCase().includes(query.toLowerCase()) ||
      lugar.direccion.toLowerCase().includes(query.toLowerCase())
    );
  }
  
  async obtenerRuta(origen: {latitude: number, longitude: number}, destino: {latitude: number, longitude: number}) {
    try {
      const urlBase = `${this.baseURL}/directions/driving-car/geojson`;

      const body = {
        coordinates: [
          [origen.longitude, origen.latitude],
          [destino.longitude, destino.latitude]
        ],
        instructions: false,
        preference: 'recommended',
        units: 'm'
      };

      const headers = {
        'Accept': 'application/json, application/geo+json, application/gpx+xml, img/png; charset=utf-8',
        'Content-Type': 'application/json',
        'Authorization': this.apiKey
      };

      let response = await fetch(urlBase, {
        method: 'POST',
        headers,
        body: JSON.stringify(body)
      });

      if (response.status === 403 || response.status === 401) {
        const urlWithKey = `${urlBase}?api_key=${encodeURIComponent(this.apiKey)}`;
        response = await fetch(urlWithKey, {
          method: 'POST',
          headers: {
            'Accept': headers.Accept,
            'Content-Type': headers['Content-Type']
          },
          body: JSON.stringify(body)
        });
      }

      if (!response.ok) {
        const errorText = await response.text();
        console.warn('Error de ORS:', response.status, errorText);
        throw new Error(`Error HTTP: ${response.status} - ${errorText}`);
      }

      const data = await response.json();
      if (data.features && data.features[0]) {
        const geometry = data.features[0].geometry;
        const coordinates = geometry.coordinates.map((coord: [number, number]) => ({
          latitude: coord[1],
          longitude: coord[0]
        }));

        const properties = data.features[0].properties || {};
        const summary = properties.summary || {};

        return {
          coordinates,
          distance: summary.distance ?? 0,
          duration: summary.duration ?? 0
        };
      }

      throw new Error('No se pudo obtener la ruta de la respuesta ORS');
    } catch (error) {
      console.warn('Error obteniendo ruta, usando fallback:', error);
      return this.generarRutaFallback(origen, destino);
    }
  }

  private generarRutaFallback(origen: {latitude: number, longitude: number}, destino: {latitude: number, longitude: number}) {
    const coordinates = this.calcularRutaRealista(origen, destino);
    const distance = this.calcularDistancia(origen, destino);
    const duration = distance / 12.5;

    return {
      coordinates,
      distance,
      duration
    };
  }

  private calcularRutaRealista(origen: {latitude: number, longitude: number}, destino: {latitude: number, longitude: number}) {
    const coordinates = [];
    const numSegmentos = 15;
    
    coordinates.push(origen);
    
    for (let i = 1; i < numSegmentos; i++) {
      const factor = i / numSegmentos;
      
      const lat = origen.latitude + (destino.latitude - origen.latitude) * factor;
      const lon = origen.longitude + (destino.longitude - origen.longitude) * factor;
      
      const curvatura = Math.sin(factor * Math.PI) * 0.005;
      const variacionLat = curvatura * Math.cos(factor * Math.PI * 2);
      const variacionLon = curvatura * Math.sin(factor * Math.PI * 2);
      
      coordinates.push({
        latitude: lat + variacionLat,
        longitude: lon + variacionLon
      });
    }
    
    coordinates.push(destino);
    
    return coordinates;
  }

  private calcularDistancia(punto1: {latitude: number, longitude: number}, punto2: {latitude: number, longitude: number}): number {
    const R = 6371000;
    const lat1 = punto1.latitude * Math.PI / 180;
    const lat2 = punto2.latitude * Math.PI / 180;
    const deltaLat = (punto2.latitude - punto1.latitude) * Math.PI / 180;
    const deltaLon = (punto2.longitude - punto1.longitude) * Math.PI / 180;

    const a = Math.sin(deltaLat/2) * Math.sin(deltaLat/2) +
              Math.cos(lat1) * Math.cos(lat2) *
              Math.sin(deltaLon/2) * Math.sin(deltaLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

    return R * c;
  }

<<<<<<< HEAD
=======
  // Nuevo método para obtener dirección a partir de coordenadas
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
  async obtenerDireccionDesdeCoordenadas(lat: number, lon: number): Promise<string> {
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1&accept-language=es`;
      
      const response = await fetch(url, {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'pucecar-app/1.0'
        }
      });

      if (!response.ok) {
        return 'Dirección no disponible';
      }

      const data = await response.json();
      
      if (data.address) {
        const address = data.address;
<<<<<<< HEAD
=======
        // Construir dirección legible
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
        const partesDireccion = [
          address.road,
          address.neighbourhood,
          address.suburb,
          address.city || address.town || address.village,
          address.state,
          address.country
        ].filter(Boolean);
        
        return partesDireccion.slice(0, 3).join(', ') || data.display_name || 'Dirección no disponible';
      }
      
      return 'Dirección no disponible';
    } catch (error) {
      console.warn('Error obteniendo dirección:', error);
      return 'Dirección no disponible';
    }
  }
}

const NavService = NavigationService.getInstance();

// COMPONENTE ModalUnificado - FUERA del componente principal
const ModalUnificado = ({ 
  visible, 
  titulo, 
  mensaje, 
  icono, 
  onClose, 
  onContinuar, 
  onSalir 
}: {
  visible: boolean;
  titulo: string;
  mensaje: string;
  icono: 'exito' | 'error';
  onClose: () => void;
  onContinuar?: () => void;
  onSalir?: () => void;
}) => (
  <Modal
    visible={visible}
    transparent
    animationType="fade"
    onRequestClose={onClose}
  >
    <View style={styles.modalOverlay}>
      <View style={styles.modalCard}>
        <View style={[
          styles.iconoModalContainer,
          icono === 'error' ? styles.iconoError : styles.iconoExito
        ]}>
          {icono === 'error' ? (
            <X size={48} color="#EF4444" />
          ) : (
            <Check size={48} color="#10B981" />
          )}
        </View>
        
        <Text style={[
          styles.modalTitle,
          icono === 'error' && styles.modalTitleError
        ]}>
          {titulo}
        </Text>
        
        <Text style={styles.modalMessage}>{mensaje}</Text>
        
        <View style={styles.botonesModalContainer}>
          {onContinuar && (
            <TouchableOpacity
              style={[styles.botonModal, styles.botonModalSecundario]}
              onPress={onContinuar}
            >
              <Text style={styles.textoBotonModalSecundario}>Continuar</Text>
            </TouchableOpacity>
          )}
          
          <TouchableOpacity
            style={[styles.botonModal, styles.botonModalPrincipal]}
            onPress={onSalir || onClose}
          >
            <Text style={styles.textoBotonModalPrincipal}>
              {icono === 'error' ? 'Entendido' : 'Aceptar'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  </Modal>
);

// COMPONENTE PRINCIPAL - AQUÍ SÍ se pueden usar hooks
export default function PantallaCrearRuta() {
  const router = useRouter();
  const mapRef = useRef<MapView>(null);
  const panelAnim = useRef(new Animated.Value(0)).current;
  const panResponderRef = useRef<any>(null);
  const scrollViewRef = useRef<ScrollView>(null);
  
  const params = useLocalSearchParams();
  const rutaId = params.id as string;
  
  // Estados principales
  const [origen, setOrigen] = useState<any>(null);
  const [destino, setDestino] = useState<any>(null);
  
  const [fechaHoraSalida, setFechaHoraSalida] = useState(new Date());
  const [mostrarTimePicker, setMostrarTimePicker] = useState(false);
  const [asientos, setAsientos] = useState('4');
  const [precio, setPrecio] = useState('2.50');
  const [notas, setNotas] = useState('');
  const [rutaCoordenadas, setRutaCoordenadas] = useState<any[]>([]);
  const [distancia, setDistancia] = useState(0);
  const [duracion, setDuracion] = useState(0);
  const [mapCenter, setMapCenter] = useState<{ latitude: number; longitude: number }>({
    latitude: -0.1806,
    longitude: -78.4678,
  });
  
  // Estados de UI
  const [mostrarBuscador, setMostrarBuscador] = useState(false);
  const [tipoBuscador, setTipoBuscador] = useState<'origen' | 'destino'>('origen');
  const [textoBusqueda, setTextoBusqueda] = useState('');
  const [cargandoRuta, setCargandoRuta] = useState(false);
  const [panelExpandido, setPanelExpandido] = useState(true);
  const [ubicacionActual, setUbicacionActual] = useState<any>(null);
  const [cargandoUbicacion, setCargandoUbicacion] = useState(false);
  const [resultadosBusqueda, setResultadosBusqueda] = useState<any[]>([]);
  const [buscandoLugares, setBuscandoLugares] = useState(false);
  const [mostrarErrorRuta, setMostrarErrorRuta] = useState(false);
<<<<<<< HEAD
  const [puntoSeleccionado, setPuntoSeleccionado] = useState<any>(null);
  const [modoSeleccion, setModoSeleccion] = useState<'origen' | 'destino' | null>(null);
  const [cargandoDireccion, setCargandoDireccion] = useState(false);
  const [tecladoVisible, setTecladoVisible] = useState(false);
  const [alturaContenidoAnim] = useState(new Animated.Value(1));
  const [mostrarModalExito, setMostrarModalExito] = useState(false);
  const [modalMensaje, setModalMensaje] = useState('');
  const [accionModal, setAccionModal] = useState<any>(null);
  const [gestoDeslizado, setGestoDeslizado] = useState(false);
  const [panelSeleccionVisible, setPanelSeleccionVisible] = useState(false);
  type TimeoutType = ReturnType<typeof setTimeout>;
  const [timeoutBusqueda, setTimeoutBusqueda] = useState<TimeoutType | null>(null);
  
  // Estados para control de guardado y bloqueo
  const [rutaEditando, setRutaEditando] = useState<Ruta | null>(null);
  const [guardandoRuta, setGuardandoRuta] = useState(false);
  const [bloqueadoPorGuardado, setBloqueadoPorGuardado] = useState(false);
  const [modoCreacion, setModoCreacion] = useState(!rutaId);
=======
  const [mensajeErrorRuta, setMensajeErrorRuta] = useState("");
  const [ruta, setRuta] = useState<Ruta | null>(null);
  const [guardandoRuta, setGuardandoRuta] = useState(false); // Nuevo estado para guardar ruta
  const params = useLocalSearchParams();
  const rutaId = params.id as string;

  // Nuevos estados para selección de puntos en el mapa
  const [modoSeleccion, setModoSeleccion] = useState<'origen' | 'destino' | null>(null);
  const [puntoTemporal, setPuntoTemporal] = useState<any>(null);
  const [cargandoDireccion, setCargandoDireccion] = useState(false);

  // Estados para animaciones del panel
  const [contenidoDesplazado] = useState(new Animated.Value(0));
  const [tecladoVisible, setTecladoVisible] = useState(false);
  const [alturaContenidoAnim] = useState(new Animated.Value(1));
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e

  // Referencias para evitar dependencias en useEffect
  const activeInputYRef = useRef(0);
  const panelExpandidoRef = useRef(panelExpandido);

  // Actualizar referencia cuando cambia el estado
  useEffect(() => {
    panelExpandidoRef.current = panelExpandido;
  }, [panelExpandido]);

  // Funciones para expandir/contraer el panel
  const expandirPanel = useCallback(() => {
    if (!panelExpandidoRef.current) {
      Animated.spring(alturaContenidoAnim, {
        toValue: 1,
        tension: 50,
        friction: 10,
        useNativeDriver: false,
      }).start();
      setPanelExpandido(true);
      Keyboard.dismiss();
    }
  }, []);

  const contraerPanel = useCallback(() => {
    if (panelExpandidoRef.current) {
      Animated.spring(alturaContenidoAnim, {
        toValue: 0,
        tension: 50,
        friction: 10,
        useNativeDriver: false,
      }).start();
      setPanelExpandido(false);
      Keyboard.dismiss();
    }
  }, []);

  const alternarPanel = useCallback(() => {
    if (!gestoDeslizado) {
      if (panelExpandidoRef.current) {
        contraerPanel();
      } else {
        expandirPanel();
      }
    }
    setGestoDeslizado(false);
  }, [gestoDeslizado]);

  // Función para determinar si un campo debe estar bloqueado
  const campoEstaBloqueado = useCallback((): boolean => {
    return bloqueadoPorGuardado || guardandoRuta;
  }, [bloqueadoPorGuardado, guardandoRuta]);

  // Función para mostrar alerta de bloqueo
  const mostrarAlertaBloqueado = useCallback(() => {
    Alert.alert(
      'Guardando...',
      'Por favor espera mientras se guarda la ruta. Los campos están temporalmente bloqueados.',
      [{ text: 'Entendido' }]
    );
  }, []);

  // Función para manejar selección con verificación de bloqueo
  const manejarSeleccionOrigen = useCallback(() => {
    if (campoEstaBloqueado()) {
      mostrarAlertaBloqueado();
      return;
    }
    abrirBuscador('origen');
  }, [campoEstaBloqueado, mostrarAlertaBloqueado]);

  const manejarSeleccionDestino = useCallback(() => {
    if (campoEstaBloqueado()) {
      mostrarAlertaBloqueado();
      return;
    }
    abrirBuscador('destino');
  }, [campoEstaBloqueado, mostrarAlertaBloqueado]);

  const manejarSeleccionMapa = useCallback((tipo: 'origen' | 'destino') => {
    if (campoEstaBloqueado()) {
      mostrarAlertaBloqueado();
      return;
    }
    activarSeleccionMapa(tipo);
  }, [campoEstaBloqueado, mostrarAlertaBloqueado]);

  // Efecto principal para inicialización
  useEffect(() => {
<<<<<<< HEAD
    obtenerUbicacionActual();
    animarPanelEntrada();
    cargarDatosIniciales();
    
    // Configurar pan responder optimizado para deslizar panel
    panResponderRef.current = PanResponder.create({
      onStartShouldSetPanResponder: (evt, gestureState) => {
        const { locationY } = evt.nativeEvent;
        // Permitir responder en el área del header (primeros 60px)
        return locationY < 60;
      },
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        const { locationY } = evt.nativeEvent;
        // Solo activar si el usuario está en el header y deslizando verticalmente
        return locationY < 60 && Math.abs(gestureState.dy) > 5;
      },
      onPanResponderGrant: () => {
        setGestoDeslizado(false);
      },
      onPanResponderMove: (evt, gestureState) => {
        if (Math.abs(gestureState.dy) > 10) {
          setGestoDeslizado(true);
        }
      },
      onPanResponderRelease: (evt, gestureState) => {
        const threshold = 40;
        const velocidad = Math.abs(gestureState.vy);
        
        // Detectar gestos claros
        if (gestureState.dy > threshold || velocidad > 0.7) {
          if (gestureState.dy > 0 && panelExpandidoRef.current) {
            contraerPanel();
          }
        } else if (gestureState.dy < -threshold || velocidad > 0.7) {
          if (gestureState.dy < 0 && !panelExpandidoRef.current) {
            expandirPanel();
          }
        }
      },
    });
    
    // Configurar listeners de teclado optimizados
    const keyboardDidShow = Keyboard.addListener('keyboardDidShow', (e) => {
      setTecladoVisible(true);
      if (scrollViewRef.current && activeInputYRef.current > 0) {
        const keyboardHeight = e.endCoordinates.height;
        const scrollPosition = Math.max(0, activeInputYRef.current - (screenHeight - keyboardHeight) / 3);
        
        if (scrollPosition > 0) {
          setTimeout(() => {
            scrollViewRef.current?.scrollTo({
              y: scrollPosition,
              animated: true
            });
          }, 100);
        }
      }
    });

    const keyboardDidHide = Keyboard.addListener('keyboardDidHide', () => {
      setTecladoVisible(false);
    });

    return () => {
      keyboardDidShow.remove();
      keyboardDidHide.remove();
      if (timeoutBusqueda) {
        clearTimeout(timeoutBusqueda);
      }
      // Limpiar animaciones
      alturaContenidoAnim.stopAnimation();
      panelAnim.stopAnimation();
    };
  }, []);

  // Cargar datos iniciales (edición o creación)
  const cargarDatosIniciales = async () => {
    try {
      if (rutaId) {
        console.log('📥 Modo EDICIÓN - Cargando ruta:', rutaId);
        setModoCreacion(false);
        
        // Verificar caché primero
        const cacheKey = `ruta_editar_${rutaId}`;
        const cachedData = await CacheService.get(cacheKey);
        
        if (cachedData) {
          console.log('✅ Datos cargados desde caché');
          procesarDatosRuta(cachedData);
          return;
        }
        
        // Cargar desde Firebase
        const rutaExistente = await Almacenamiento.obtenerRutaPorId(rutaId);
        
        if (!rutaExistente) {
          Alert.alert('Error', 'Ruta no encontrada', [
            { text: 'OK', onPress: () => router.back() }
          ]);
          return;
        }
        
        setRutaEditando(rutaExistente);
        procesarDatosRuta(rutaExistente);
        
        // Guardar en caché
        await CacheService.set(cacheKey, rutaExistente, 10);
        
      } else {
        console.log('🆕 Modo CREACIÓN - Nueva ruta');
        setModoCreacion(true);
      }
      
    } catch (error) {
      console.error('❌ Error cargando datos:', error);
      Alert.alert('Error', 'No se pudieron cargar los datos', [
        { text: 'Reintentar', onPress: () => cargarDatosIniciales() },
        { text: 'Cancelar', onPress: () => router.back() }
      ]);
    }
  };

  // Procesar datos de la ruta
  const procesarDatosRuta = (rutaData: any) => {
    console.log('🔄 Procesando datos de ruta:', rutaData);
    
    // Origen
    if (rutaData.origen && rutaData.coordenadas?.origen) {
      const origenFormateado = {
        id: 'origen-' + rutaData.id,
        nombre: rutaData.origen,
        direccion: rutaData.origen,
        coordenadas: rutaData.coordenadas.origen
      };
      setOrigen(origenFormateado);
    }
    
    // Destino
    if (rutaData.destino && rutaData.coordenadas?.destino) {
      const destinoFormateado = {
        id: 'destino-' + rutaData.id,
        nombre: rutaData.destino,
        direccion: rutaData.destino,
        coordenadas: rutaData.coordenadas.destino
      };
      setDestino(destinoFormateado);
    }
    
    // Hora de salida
    if (rutaData.hora_salida) {
      try {
        let horaDate: Date;
        
        if (typeof rutaData.hora_salida === 'string') {
          if (rutaData.hora_salida.includes('T')) {
            horaDate = new Date(rutaData.hora_salida);
          } else {
            const [horaStr, minutoStr] = rutaData.hora_salida.split(':');
            const ahora = new Date();
            horaDate = new Date(ahora);
            const hora = parseInt(horaStr) || 0;
            const minutos = parseInt(minutoStr) || 0;
            horaDate.setHours(hora, minutos, 0, 0);
          }
          setFechaHoraSalida(horaDate);
        }
      } catch (error) {
        console.warn('Error parseando hora:', error);
      }
    }
    
    // Asientos
    if (rutaData.asientosDisponibles) {
      setAsientos(rutaData.asientosDisponibles.toString());
    }
    
    // Precio
    if (rutaData.precio_numero || rutaData.precio) {
      const precioNum = rutaData.precio_numero || 
                       parseFloat(rutaData.precio?.replace(/[^0-9.]/g, '') || '2.50');
      setPrecio(precioNum.toFixed(2));
    }
    
    // Notas
    if (rutaData.notas) {
      setNotas(rutaData.notas);
    }
    
    // Ruta en mapa
    if (rutaData.ruta && Array.isArray(rutaData.ruta)) {
      setRutaCoordenadas(rutaData.ruta);
    }
    
    // Distancia y duración
    if (rutaData.distancia) setDistancia(rutaData.distancia);
    if (rutaData.duracion) setDuracion(rutaData.duracion);
    
    // Centrar mapa en la ruta existente
    setTimeout(() => {
      if (rutaData.coordenadas?.origen && rutaData.coordenadas?.destino && mapRef.current) {
        const todasCoordenadas = [
          rutaData.coordenadas.origen,
          rutaData.coordenadas.destino,
          ...(rutaData.ruta || []).slice(1, -1)
        ];
        
        mapRef.current.fitToCoordinates(todasCoordenadas, {
          edgePadding: { top: 100, right: 50, bottom: 400, left: 50 },
          animated: true,
        });
      }
    }, 800);
  };

  // Obtener ubicación actual
=======
      obtenerUbicacionActual();
      animarPanelEntrada();
      
      const keyboardDidShow = Keyboard.addListener('keyboardDidShow', (e) => {
        setTecladoVisible(true);
        const keyboardHeight = e.endCoordinates.height;
        
        let desplazamiento = 0;
        if (Platform.OS === 'ios') {
          desplazamiento = -Math.min(keyboardHeight * 0.4, 180);
        } else {
          desplazamiento = -Math.min(keyboardHeight * 0.3, 150);
        }
        
        Animated.timing(contenidoDesplazado, {
          toValue: desplazamiento,
          duration: 250,
          useNativeDriver: true,
          easing: Easing.out(Easing.cubic),
        }).start();
      });

      const keyboardDidHide = Keyboard.addListener('keyboardDidHide', () => {
        setTecladoVisible(false);
        Animated.timing(contenidoDesplazado, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
          easing: Easing.out(Easing.cubic),
        }).start();
      });

      return () => {
        keyboardDidShow.remove();
        keyboardDidHide.remove();
      };
  }, []);


>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
  const obtenerUbicacionActual = async () => {
    try {
      setCargandoUbicacion(true);
      
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permiso denegado', 'Se necesita permiso de ubicación para usar esta función');
        return;
      }

      let location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const ubicacion = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      };

      setUbicacionActual(ubicacion);
      
      if (mapRef.current) {
        mapRef.current.animateToRegion(ubicacion, 1000);
      }

    } catch (error) {
      console.error('Error obteniendo ubicación:', error);
    } finally {
      setCargandoUbicacion(false);
    }
  };

<<<<<<< HEAD
  // Manejar toque en el mapa
  const manejarToqueMapa = useCallback((event: any) => {
    if (!modoSeleccion || campoEstaBloqueado()) return;

    const { coordinate } = event.nativeEvent;
    
=======
  // Nueva función para manejar el toque en el mapa
  const manejarToqueMapa = async (event: any) => {
    if (!modoSeleccion) return;

    const { coordinate } = event.nativeEvent;
    
    // Crear punto temporal
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
    const punto = {
      id: `punto-${Date.now()}`,
      nombre: 'Ubicación seleccionada',
      direccion: 'Obteniendo dirección...',
      coordenadas: coordinate
<<<<<<< HEAD
    };

    setPuntoSeleccionado(punto);
    
    if (mapRef.current) {
      mapRef.current.animateToRegion({
        ...coordinate,
        latitudeDelta: 0.005,
        longitudeDelta: 0.005,
      }, 250);
    }
    
    setPanelSeleccionVisible(true);
  }, [modoSeleccion, campoEstaBloqueado]);

  // Activar selección en mapa
  const activarSeleccionMapa = (tipo: 'origen' | 'destino') => {
    if (campoEstaBloqueado()) {
      mostrarAlertaBloqueado();
      return;
    }
    
    if (panelExpandido) {
      contraerPanel();
    }
    
    Keyboard.dismiss();
    setModoSeleccion(tipo);
    setPuntoSeleccionado(null);
    setPanelSeleccionVisible(true);
  };

  // Cancelar selección en mapa
  const cancelarSeleccionMapa = useCallback(() => {
    setModoSeleccion(null);
    setPuntoSeleccionado(null);
    setPanelSeleccionVisible(false);
    
    if (!panelExpandido) {
      expandirPanel();
    }
  }, []);

  // Usar ubicación actual
  const usarUbicacionActual = async () => {
    if (!ubicacionActual || campoEstaBloqueado()) return;

    setCargandoDireccion(true);

    try {
      const direccion = await NavService.obtenerDireccionDesdeCoordenadas(
        ubicacionActual.latitude,
        ubicacionActual.longitude
      );

      const lugarUbicacionActual = {
        id: 'ubicacion-actual',
        nombre: direccion.split(',')[0] || 'Mi ubicación',
        direccion: direccion,
        coordenadas: {
          latitude: ubicacionActual.latitude,
          longitude: ubicacionActual.longitude
        }
      };

      if (tipoBuscador === 'origen') {
        setOrigen(lugarUbicacionActual);
      } else {
        setDestino(lugarUbicacionActual);
      }
      setMostrarBuscador(false);

    } catch (error) {
      console.error('Error obteniendo dirección de ubicación actual:', error);
    } finally {
      setCargandoDireccion(false);
    }
  };

  // Confirmar punto seleccionado en mapa
  const confirmarPuntoSeleccionado = useCallback(async () => {
    if (!modoSeleccion || !puntoSeleccionado || campoEstaBloqueado()) {
      return;
    }

    setCargandoDireccion(true);
    
    const obtenerDireccion = async () => {
      try {
        const direccion = await NavService.obtenerDireccionDesdeCoordenadas(
          puntoSeleccionado.coordenadas.latitude, 
          puntoSeleccionado.coordenadas.longitude
        );

        const puntoConDireccion = {
          ...puntoSeleccionado,
          direccion,
          nombre: direccion.split(',')[0] || 'Ubicación seleccionada'
        };

        if (modoSeleccion === 'origen') {
          setOrigen(puntoConDireccion);
        } else {
          setDestino(puntoConDireccion);
        }

      } catch (error) {
        console.error('Error obteniendo dirección:', error);
        const puntoSinDireccion = {
          ...puntoSeleccionado,
          direccion: 'Ubicación en el mapa'
        };

        if (modoSeleccion === 'origen') {
          setOrigen(puntoSinDireccion);
        } else {
          setDestino(puntoSinDireccion);
        }
      } finally {
        setCargandoDireccion(false);
        
        // Cerrar modos de selección
        setPanelSeleccionVisible(false);
        setModoSeleccion(null);
        setPuntoSeleccionado(null);
        
        // Expandir panel suavemente
        if (!panelExpandido) {
          requestAnimationFrame(() => {
            expandirPanel();
          });
        }
      }
    };

    obtenerDireccion();
  }, [modoSeleccion, puntoSeleccionado, campoEstaBloqueado, panelExpandido]);
=======
    };

    setPuntoTemporal(punto);
    setCargandoDireccion(true);

    try {
      // Obtener dirección desde las coordenadas
      const direccion = await NavService.obtenerDireccionDesdeCoordenadas(
        coordinate.latitude, 
        coordinate.longitude
      );

      const puntoConDireccion = {
        ...punto,
        direccion: direccion,
        nombre: direccion.split(',')[0] || 'Ubicación seleccionada'
      };

      // Asignar el punto según el modo de selección
      if (modoSeleccion === 'origen') {
        setOrigen(puntoConDireccion);
      } else {
        setDestino(puntoConDireccion);
      }

      // Centrar el mapa en el punto seleccionado
      if (mapRef.current) {
        mapRef.current.animateToRegion({
          ...coordinate,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        }, 500);
      }

    } catch (error) {
      console.error('Error obteniendo dirección:', error);
      const puntoSinDireccion = {
        ...punto,
        direccion: 'Ubicación en el mapa'
      };

      if (modoSeleccion === 'origen') {
        setOrigen(puntoSinDireccion);
      } else {
        setDestino(puntoSinDireccion);
      }
    } finally {
      setCargandoDireccion(false);
      setModoSeleccion(null);
      setPuntoTemporal(null);
    }
  };

  // Función para activar la selección de punto en el mapa
  const activarSeleccionMapa = (tipo: 'origen' | 'destino') => {
    setModoSeleccion(tipo);
    Alert.alert(
      `Seleccionar ${tipo === 'origen' ? 'Origen' : 'Destino'}`,
      `Toca en cualquier parte del mapa para establecer el ${tipo === 'origen' ? 'origen' : 'destino'}`,
      [{ text: 'Entendido' }]
    );
  };

  const usarUbicacionActual = async () => {
    if (!ubicacionActual) return;

    setCargandoDireccion(true);

    try {
      const direccion = await NavService.obtenerDireccionDesdeCoordenadas(
        ubicacionActual.latitude,
        ubicacionActual.longitude
      );

      const lugarUbicacionActual = {
        id: 'ubicacion-actual',
        nombre: direccion.split(',')[0] || 'Mi ubicación',
        direccion: direccion,
        coordenadas: {
          latitude: ubicacionActual.latitude,
          longitude: ubicacionActual.longitude
        }
      };

      if (tipoBuscador === 'origen') {
        setOrigen(lugarUbicacionActual);
      } else {
        setDestino(lugarUbicacionActual);
      }
      setMostrarBuscador(false);

    } catch (error) {
      console.error('Error obteniendo dirección de ubicación actual:', error);
    } finally {
      setCargandoDireccion(false);
    }
  };
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e

  // Animación del panel
  const animarPanelEntrada = () => {
    Animated.spring(panelAnim, {
      toValue: 1,
      tension: 50,
      friction: 7,
      useNativeDriver: true,
    }).start();
  };

<<<<<<< HEAD
  // Búsqueda de lugares con debounce
=======
  const togglePanel = () => {
    Keyboard.dismiss();
    
    if (panelExpandido) {
      // Contraer panel - mostrar solo header
      Animated.timing(alturaContenidoAnim, {
        toValue: 0,
        duration: 400,
        useNativeDriver: false,
        easing: Easing.out(Easing.cubic),
      }).start();
    } else {
      // Expandir panel - mostrar todo el contenido
      Animated.timing(alturaContenidoAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: false,
        easing: Easing.out(Easing.cubic),
      }).start();
    }
    
    setPanelExpandido(!panelExpandido);
  };

>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
  useEffect(() => {
    if (timeoutBusqueda) {
      clearTimeout(timeoutBusqueda);
    }
    
    if (textoBusqueda.length > 2) {
      const nuevoTimeout = setTimeout(() => {
        buscarLugares();
      }, 300);
      
      setTimeoutBusqueda(nuevoTimeout);
    } else {
      setResultadosBusqueda([]);
    }
    
    return () => {
      if (timeoutBusqueda) {
        clearTimeout(timeoutBusqueda);
      }
    };
  }, [textoBusqueda]);

  const buscarLugares = async () => {
    try {
      setBuscandoLugares(true);
      const resultados = await NavService.buscarLugares(textoBusqueda);
      setResultadosBusqueda(resultados);
    } catch (error) {
      console.error('Error buscando lugares:', error);
      setResultadosBusqueda([]);
    } finally {
      setBuscandoLugares(false);
    }
  };

  // Calcular ruta cuando hay origen y destino
  useEffect(() => {
    if (origen && destino) {
      calcularRuta();
    }
  }, [origen, destino]);

  const calcularRuta = useCallback(async () => {
    if (!origen || !destino || campoEstaBloqueado()) return;
    
    // Verificar caché
    const cacheKey = `ruta_${origen.id}_${destino.id}`;
    const rutaCacheada = await CacheService.get(cacheKey);
    
    if (rutaCacheada) {
      console.log('🔄 Usando ruta desde caché');
      setRutaCoordenadas(rutaCacheada.coordinates);
      setDistancia(rutaCacheada.distance);
      setDuracion(rutaCacheada.duration);
      
      setTimeout(() => {
        if (mapRef.current && rutaCacheada.coordinates.length > 0) {
          mapRef.current.fitToCoordinates(rutaCacheada.coordinates, {
            edgePadding: { 
              top: 100, 
              right: 50, 
              bottom: panelExpandido ? 400 : 150, 
              left: 50 
            },
            animated: true,
          });
        }
      }, 100);
      
      return;
    }
    
    setCargandoRuta(true);
    try {
      const resultado = await NavService.obtenerRuta(origen.coordenadas, destino.coordenadas);
      
      setRutaCoordenadas(resultado.coordinates);
      setDistancia(resultado.distance);
      setDuracion(resultado.duration);
      
      await CacheService.set(cacheKey, resultado, 60);
      
      setTimeout(() => {
        if (mapRef.current && resultado.coordinates.length > 0) {
          mapRef.current.fitToCoordinates(resultado.coordinates, {
            edgePadding: { 
              top: 100, 
              right: 50, 
              bottom: panelExpandido ? 400 : 150, 
              left: 50 
            },
            animated: true,
          });
        }
      }, 1000);
    } catch (error) {
      console.error('Error calculando ruta:', error);
    } finally {
      setCargandoRuta(false);
    }
  }, [origen, destino, panelExpandido, campoEstaBloqueado]);

  // Abrir buscador
  const abrirBuscador = (tipo: 'origen' | 'destino') => {
    if (campoEstaBloqueado()) {
      mostrarAlertaBloqueado();
      return;
    }
    
    setTipoBuscador(tipo);
    setMostrarBuscador(true);
    setTextoBusqueda('');
    setResultadosBusqueda([]);
    Keyboard.dismiss();
  };

  // Seleccionar lugar del buscador
  const seleccionarLugar = (lugar: any) => {
    if (campoEstaBloqueado()) {
      mostrarAlertaBloqueado();
      return;
    }
    
    if (tipoBuscador === 'origen') {
      setOrigen(lugar);
    } else {
      setDestino(lugar);
    }
    setMostrarBuscador(false);
  };

  // Manejar cambio de hora
  const manejarCambioHora = (event: any, fechaSeleccionada?: Date) => {
    if (campoEstaBloqueado()) {
      mostrarAlertaBloqueado();
      return;
    }
    
    setMostrarTimePicker(Platform.OS === 'ios');
    if (fechaSeleccionada) {
      setFechaHoraSalida(fechaSeleccionada);
    }
  };

  // Formatear hora
  const formatarHora = (fecha: Date) => {
    return fecha.toLocaleTimeString('es-ES', { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: false 
    });
  };

  // Formatear distancia
  const formatarDistancia = (metros: number) => {
    if (metros < 1000) {
      return `${Math.round(metros)} m`;
    }
    return `${(metros / 1000).toFixed(1)} km`;
  };

  // Formatear duración
  const formatarDuracion = (segundos: number) => {
    const minutos = Math.round(segundos / 60);
    if (minutos < 60) {
      return `${minutos} min`;
    }
    const horas = Math.floor(minutos / 60);
    const minsRestantes = minutos % 60;
    return minsRestantes > 0 ? `${horas}h ${minsRestantes}min` : `${horas}h`;
  };

  // Validar formulario
  const validarFormulario = () => {
    const errores: string[] = [];

    if (!origen) {
      errores.push('• Selecciona el origen de la ruta');
    }
    if (!destino) {
      errores.push('• Selecciona el destino de la ruta');
    }
    if (origen && destino && origen.id === destino.id) {
      errores.push('• El origen y destino deben ser diferentes');
    }
    if (parseInt(asientos) < 1 || parseInt(asientos) > 8) {
      errores.push('• El número de asientos debe ser entre 1 y 8');
    }
    if (!precio || parseFloat(precio) <= 0 || parseFloat(precio) > 50) {
      errores.push('• El precio debe ser entre $0.50 y $50.00');
    }

    return errores;
  };

<<<<<<< HEAD
  // GUARDAR RUTA - Función principal
  const guardarRuta = async () => {
    console.log('💾 Iniciando guardado...', {
      modo: modoCreacion ? 'CREACIÓN' : 'EDICIÓN',
      rutaId,
      origen: !!origen,
      destino: !!destino
    });
    
    const errores = validarFormulario();
    if (errores.length > 0) {
      Alert.alert('Completa los campos', errores.join('\n'), [{ text: 'Entendido' }]);
      return;
    }
    
    const conductor = await Almacenamiento.obtenerConductor();
    if (!conductor) {
      Alert.alert('Error', 'Debes ser conductor para crear o editar rutas', [{ text: 'OK' }]);
      return;
    }
    
    // ✅ BLOQUEAR CAMPOS MIENTRAS SE GUARDA
    setGuardandoRuta(true);
    setBloqueadoPorGuardado(true);
    Keyboard.dismiss();
    
    try {
      const rutaData = {
        conductor_id: conductor.usuario_id,
        conductor: `${conductor.nombres} ${conductor.apellidos}`,
        placa: conductor.placa,
        modeloCarro: conductor.marca_auto || 'Vehículo',
        colorCarro: conductor.color_auto,
        telefono: conductor.telefono,
        rating: conductor.rating || 5,
        
        origen: origen!.nombre,
        destino: destino!.nombre,
        hora_salida: fechaHoraSalida.toISOString(),
        precio: `$${parseFloat(precio).toFixed(2)}`,
        precio_numero: parseFloat(precio),
        
        coordenadas: { 
          origen: origen!.coordenadas, 
          destino: destino!.coordenadas 
=======
  //Guarda en Firebase más rápido
  const crearRuta = async () => {
    const errores = validarFormulario();
    if (errores.length > 0) {
      Alert.alert('Error en el formulario', errores.join('\n'), [{ text: 'Entendido' }]);
      return;
    }

    setGuardandoRuta(true);

    try {
      const conductor = await Almacenamiento.obtenerConductor();
      if (!conductor) {
        Alert.alert('Error', 'Debes ser un conductor registrado para crear rutas.', [{ text: 'Entendido' }]);
        return;
      }

      // 🔹 PREPARAR DATOS EN EL FORMATO EXACTO
      const rutaData = {
        // Campos básicos de la ruta
        origen: origen.nombre,
        destino: destino.nombre,
        hora_salida: fechaHoraSalida.toISOString(),
        precio_numero: parseFloat(precio),
        
        // Campos que se mapearán correctamente en guardarRuta
        coordenadas: { 
          origen: origen.coordenadas, 
          destino: destino.coordenadas 
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
        },
        asientosDisponibles: parseInt(asientos),
        notas: notas || '',
        
<<<<<<< HEAD
=======
        // Campos de ruta calculada
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
        ruta: rutaCoordenadas,
        distancia: distancia,
        duracion: duracion,
        distanciaTexto: formatarDistancia(distancia),
<<<<<<< HEAD
        duracionTexto: formatarDuracion(duracion),
        activo: true,
        estado: 'activa',
        fecha_creacion: rutaEditando?.fecha_creacion || new Date().toISOString()
      };
      
      console.log('📦 Datos a guardar:', rutaData);
      
      let resultado;
      let mensajeExito = '';
      
      if (modoCreacion) {
        // 🔄 CREAR NUEVA RUTA
        console.log('🆕 Creando NUEVA ruta...');
        resultado = await Almacenamiento.guardarRuta(rutaData);
        mensajeExito = '✅ Ruta creada exitosamente';
        
        CacheService.invalidate('mis_rutas');
        CacheService.invalidate('rutas_disponibles');
        
      } else {
        // 🔧 EDITAR RUTA EXISTENTE
        console.log('🔧 Editando ruta existente:', rutaId);
        
        if (rutaEditando && rutaEditando.conductor_id !== conductor.usuario_id) {
          throw new Error('No tienes permiso para editar esta ruta');
        }
        
        const datosActualizados = {
          ...rutaData,
          id: rutaId,
          fecha_modificacion: new Date().toISOString()
        };
        
        resultado = await Almacenamiento.actualizarRuta(rutaId, datosActualizados);
        mensajeExito = '✅ Ruta actualizada correctamente';
        
        CacheService.invalidate(`ruta_editar_${rutaId}`);
        CacheService.invalidate('mis_rutas');
      }
      
      console.log('🎉 Guardado exitoso:', resultado);
      
      // ✅ DESBLOQUEAR CAMPOS DESPUÉS DE GUARDAR EXITOSAMENTE
      setTimeout(() => {
        setBloqueadoPorGuardado(false);
      }, 300);
      
      setModalMensaje(mensajeExito);
      setAccionModal(() => () => {
        setMostrarModalExito(false);
      });
      
      setMostrarModalExito(true);
      
    } catch (error: any) {
     
      
      // ❌ DESBLOQUEAR CAMPOS EN CASO DE ERROR
      setBloqueadoPorGuardado(false);
      
      if (error.message.includes("Ya existe una ruta activa")) {
        setModalMensaje('Ya tienes una ruta activa. Solo puedes tener una ruta activa a la vez. Por favor, espera a que tu ruta actual finalice o elimínala antes de crear una nueva.');
        setMostrarErrorRuta(true);
      } else if (error.message.includes("No tienes permiso")) {
        Alert.alert('Permiso denegado', 'No puedes editar una ruta que no hayas creado');
      } else if (error.message.includes("No se encontró la ruta")) {
        Alert.alert('Ruta no encontrada', 'La ruta que intentas editar ya no existe');
      } else {
        Alert.alert('Error', 'No se pudo guardar la ruta. Revisa tu conexión e intenta de nuevo.');
      }
      
=======
        duracionTexto: formatarDuracion(duracion)
      };

      // Si hay rutaId, es edición. Si no, es creación nueva
      if (rutaId) {
        await Almacenamiento.actualizarRuta(rutaId, rutaData);
        Alert.alert(
          '¡Ruta Actualizada! ',
          'La ruta se ha actualizado correctamente.',
          [{ text: 'Continuar', onPress: () => router.back() }]
        );
      } else {
        await Almacenamiento.guardarRuta(rutaData);
        Alert.alert(
          '¡Ruta Creada! ',
          'Tu ruta ha sido publicada exitosamente.',
          [{ text: 'Continuar', onPress: () => router.back() }]
        );
      }

    } catch (error: any) {
      ;
      
      if (error.message.includes("Ya existe una ruta activa")) {
        setMostrarErrorRuta(true);
      } else if (error.message.includes("No tienes permiso")) {
        Alert.alert('Error de permiso', 'No puedes editar una ruta que no hayas creado.');
      } else if (error.message.includes("No se encontró la ruta a editar")) {
        Alert.alert('Error', 'La ruta que intentas editar no existe.');
      } else {
        Alert.alert('Error', 'No se pudo guardar la ruta. Verifica tu conexión e intenta de nuevo.');
      }
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
    } finally {
      setGuardandoRuta(false);
    }
  };
<<<<<<< HEAD
=======

>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e

  // Intercambiar origen y destino
  const intercambiarOrigenDestino = () => {
    if (campoEstaBloqueado()) {
      mostrarAlertaBloqueado();
      return;
    }
    
    const temp = origen;
    setOrigen(destino);
    setDestino(temp);
  };

<<<<<<< HEAD
  // Manejar focus en input
  const manejarFocusInput = (event: any) => {
    if (campoEstaBloqueado()) {
      mostrarAlertaBloqueado();
      return;
    }
    
    if (modoSeleccion) {
      cancelarSeleccionMapa();
    }
    
    if (!panelExpandido) {
      expandirPanel();
    }
    
    if (event && event.target) {
      const target = event.target;
      setTimeout(() => {
        target.measureInWindow((x: number, y: number) => {
          activeInputYRef.current = y;
        });
      }, 100);
    }
=======
  const manejarFocusInput = () => {
    // Expandir panel si está contraído
    if (!panelExpandido) {
      setPanelExpandido(true);
      Animated.timing(alturaContenidoAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: false,
        easing: Easing.out(Easing.cubic),
      }).start();
    }
    
    // Ajustar el mapa para que los campos sean visibles
    setTimeout(() => {
      if (mapRef.current && rutaCoordenadas.length > 0) {
        mapRef.current.fitToCoordinates(rutaCoordenadas, {
          edgePadding: { 
            top: 100, 
            right: 50, 
            bottom: 450, // Padding aumentado para el teclado
            left: 50 
          },
          animated: true,
        });
      }
    }, 200);
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
  };
  return (
    <View style={styles.contenedor}>
      <StatusBar backgroundColor="#0A1429" barStyle="light-content" />
      
      <View style={styles.fondoGradiente}>
        <View style={styles.particula1} />
        <View style={styles.particula2} />
        <View style={styles.particula3} />
      </View>
      
      {/* ENCABEZADO */}
      <View style={styles.encabezado}>
        <TouchableOpacity 
          style={styles.botonVolver}
          onPress={() => router.back()}
          disabled={campoEstaBloqueado()}
        >
          <ArrowLeft size={24} color="#FFFFFF" />
        </TouchableOpacity>
        
        <View style={styles.tituloContainer}>
          <View style={styles.tituloFila}>
            <Text style={styles.tituloEncabezado}>
              {modoCreacion ? 'Crear Nueva Ruta' : 'Editar Ruta'}
            </Text>
            
            {campoEstaBloqueado() && (
              <View style={styles.badgeEstado}>
                <Clock size={12} color="#FFFFFF" />
                <Text style={styles.badgeEstadoTexto}>Guardando...</Text>
              </View>
            )}
          </View>
          
          <Text style={styles.subtituloEncabezado}>
<<<<<<< HEAD
            {modoCreacion 
              ? 'Completa los datos de tu nueva ruta'
              : `Editando: ${origen?.nombre || 'Cargando...'} → ${destino?.nombre || 'Cargando...'}`
            }
            {guardandoRuta && ' • Guardando...'}
=======
            {origen && destino ? `${origen.nombre} → ${destino.nombre}` : 'Configura tu ruta'}
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
          </Text>
        </View>
        
        <View style={styles.espacioVacio} />
      </View>

      {/* CONTENEDOR DEL MAPA */}
      <View style={styles.contenedorMapa}>
        <MapView
          ref={mapRef}
          style={styles.mapa}
          provider={PROVIDER_GOOGLE}
          initialRegion={{
            latitude: -0.1806,
            longitude: -78.4678,
            latitudeDelta: 0.1,
            longitudeDelta: 0.1,
          }}
          showsUserLocation={true}
          showsMyLocationButton={false}
          showsCompass={true}
<<<<<<< HEAD
          zoomEnabled={!campoEstaBloqueado()}
          scrollEnabled={!campoEstaBloqueado()}
          rotateEnabled={!campoEstaBloqueado()}
          onPress={manejarToqueMapa}
          onRegionChangeComplete={(region) => setMapCenter({ 
            latitude: region.latitude, 
            longitude: region.longitude 
          })}
          pointerEvents="auto"
=======
          zoomEnabled={true}
          scrollEnabled={true}
          rotateEnabled={true}
          onPress={manejarToqueMapa}
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
        >
          {origen && (
            <Marker 
              coordinate={origen.coordenadas} 
              title="Origen" 
              description={origen.nombre}
            >
              <View style={styles.marcadorOrigen}>
                <View style={styles.puntoOrigen} />
                <Text style={styles.marcadorTexto}>A</Text>
              </View>
            </Marker>
          )}
          
          {destino && (
            <Marker 
              coordinate={destino.coordenadas} 
              title="Destino" 
              description={destino.nombre}
            >
              <View style={styles.marcadorDestino}>
                <View style={styles.puntoDestino} />
                <Text style={styles.marcadorTexto}>B</Text>
              </View>
            </Marker>
          )}

          {/* Punto temporal durante selección */}
          {puntoTemporal && (
            <Marker 
              coordinate={puntoTemporal.coordenadas} 
              title="Nueva ubicación"
            >
              <View style={[
                styles.marcadorTemporal,
                modoSeleccion === 'origen' ? styles.marcadorTemporalOrigen : styles.marcadorTemporalDestino
              ]}>
                <View style={styles.puntoTemporal} />
                <Text style={styles.marcadorTextoTemporal}>
                  {modoSeleccion === 'origen' ? 'A' : 'B'}
                </Text>
              </View>
            </Marker>
          )}
          
          {rutaCoordenadas.length > 0 && (
            <Polyline
              coordinates={rutaCoordenadas}
              strokeColor="#00B0FF"
              strokeWidth={6}
              lineCap="round"
              lineJoin="round"
            />
          )}
        </MapView>

        {/* SELECTOR DE HORA */}
        {mostrarTimePicker && (
          <DateTimePicker
            value={fechaHoraSalida}
            mode="time"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onChange={manejarCambioHora}
            style={styles.timePicker}
          />
        )}

        {/* BOTÓN DE UBICACIÓN */}
        <TouchableOpacity 
          style={[
            styles.botonUbicacion,
            campoEstaBloqueado() && styles.botonDeshabilitado
          ]}
          onPress={obtenerUbicacionActual}
          disabled={cargandoUbicacion || campoEstaBloqueado()}
        >
          {cargandoUbicacion ? (
            <ActivityIndicator size="small" color="#00B0FF" />
          ) : (
            <Locate size={20} color={campoEstaBloqueado() ? "#6B7280" : "#00B0FF"} />
          )}
        </TouchableOpacity>

<<<<<<< HEAD
        {/* PIN DE SELECCIÓN (modo selección) */}
        {modoSeleccion && (
          <>
            <View style={styles.pinContainer} pointerEvents="none">
              <View style={[
                styles.pinIconContainer,
                modoSeleccion === 'origen' ? styles.pinIconOrigen : styles.pinIconDestino
              ]}>
                <MapPin size={30} color="#FFFFFF" />
              </View>
              <View style={styles.pinShadow} />
            </View>
          </>
        )}

        {/* PUNTO TEMPORAL DURANTE SELECCIÓN */}
        {puntoSeleccionado && (
          <Marker 
            coordinate={puntoSeleccionado.coordenadas} 
            title="Ubicación seleccionada"
          >
            <View style={[
              styles.marcadorTemporal,
              modoSeleccion === 'origen' ? styles.marcadorTemporalOrigen : styles.marcadorTemporalDestino
            ]}>
              <View style={styles.puntoTemporal} />
              <Text style={styles.marcadorTextoTemporal}>
                {modoSeleccion === 'origen' ? 'A' : 'B'}
              </Text>
            </View>
          </Marker>
        )}

        {/* PANEL DE CONFIRMACIÓN FLOTANTE */}
        {panelSeleccionVisible && modoSeleccion && (
          <Animated.View 
            style={[
              styles.panelConfirmacionFlotante,
              {
                transform: [{
                  translateY: panelAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [100, 0]
                  })
                }]
              }
            ]}
          >
            <Text style={styles.panelConfirmacionTitulo}>
              Presiona en el mapa para marcar {modoSeleccion === 'origen' ? 'origen' : 'destino'}
            </Text>
            
            <View style={styles.botonesConfirmacion}>
              <TouchableOpacity 
                style={[
                  styles.botonConfirmar,
                  (!puntoSeleccionado || campoEstaBloqueado()) && styles.botonConfirmarDeshabilitado
                ]}
                onPress={confirmarPuntoSeleccionado}
                disabled={!puntoSeleccionado || campoEstaBloqueado()}
              >
                <Check size={18} color="#FFFFFF" />
                <Text style={styles.textoBotonConfirmar}>Confirmar</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.botonCancelarSeleccion}
                onPress={cancelarSeleccionMapa}
                disabled={campoEstaBloqueado()}
              >
                <X size={18} color="#FFFFFF" />
                <Text style={styles.textoBotonCancelar}>Cancelar</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        )}
        
        {/* ÁREA SENSIBLE PARA GESTOS DEL PANEL */}
        <View 
          style={styles.panResponderContainer}
          pointerEvents="box-none"
        />

        {/* PANEL PRINCIPAL DE CONTROLES */}
=======
        {/* Indicador de modo selección */}
        {modoSeleccion && (
          <View style={styles.indicadorSeleccion}>
            <View style={[
              styles.indicadorPunto,
              modoSeleccion === 'origen' ? styles.indicadorOrigen : styles.indicadorDestino
            ]}>
              <Text style={styles.indicadorTexto}>
                {modoSeleccion === 'origen' ? 'A' : 'B'}
              </Text>
            </View>
            <Text style={styles.indicadorInstrucciones}>
              Toca en el mapa para establecer el {modoSeleccion === 'origen' ? 'origen' : 'destino'}
            </Text>
            <TouchableOpacity 
              style={styles.botonCancelarSeleccion}
              onPress={() => setModoSeleccion(null)}
            >
              <X size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        )}

        {/* Panel de Control Mejorado */}
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
        <Animated.View 
          style={[
            styles.panelControl,
            {
              transform: [
                { 
                  translateY: panelAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [400, 0]
                  })
                }
              ],
            }
          ]}
        >
<<<<<<< HEAD
          {/* HEADER DEL PANEL */}
          <View 
            style={[
              styles.panelHeader,
              panelExpandido ? styles.panelHeaderExpandido : styles.panelHeaderContraido
            ]} 
            {...(panResponderRef.current?.panHandlers || {})}
          >
            {/* Indicador visual del deslizamiento */}
                <TouchableOpacity
                  style={styles.handleContainer}
                  onPress={alternarPanel}
                  activeOpacity={0.8}
                >
                  <View style={styles.handle} />
                  <Text style={styles.handleText}>
                    {panelExpandido
                      ? 'Desliza hacia abajo para ocultar'
                      : 'Desliza hacia arriba para ver más'}
                  </Text>
                </TouchableOpacity>

            
            {/* Contenido del header - Click para alternar */}
            <TouchableOpacity 
              style={styles.panelHeaderContent}
              onPress={alternarPanel}
              activeOpacity={0.8}
            >
              <Text style={styles.panelTitle}>
                {modoCreacion ? 'Crear Ruta' : 'Editar Ruta'}
              </Text>
              <Text style={styles.panelSubtitle}>
                {origen && destino ? `${origen.nombre} → ${destino.nombre}` : 'Configura tu viaje'}
              </Text>
              
              {!panelExpandido && origen && destino && (
                <View style={styles.resumenRuta}>
                  <View style={styles.resumenItem}>
                    <Clock size={14} color="#00B0FF" />
                    <Text style={styles.resumenTexto}>
                      {formatarDuracion(duracion)}
                    </Text>
                  </View>
                  <View style={styles.resumenItem}>
                    <Navigation size={14} color="#00B0FF" />
                    <Text style={styles.resumenTexto}>
                      {formatarDistancia(distancia)}
                    </Text>
                  </View>
                  <View style={styles.resumenItem}>
                    <Car size={14} color="#00B0FF" />
                    <Text style={styles.resumenTexto}>
                      {asientos} asientos
                    </Text>
                  </View>
                </View>
              )}
            </TouchableOpacity>
          </View>

          {/* CONTENIDO ANIMADO */}
=======
          {/* Header del Panel Mejorado */}
            <TouchableOpacity 
              style={[
                styles.panelHeader,
                panelExpandido ? styles.panelHeaderExpandido : styles.panelHeaderContraido
              ]} 
              onPress={togglePanel}
              activeOpacity={0.8}
            >
              <View style={styles.handleContainer}>
                <View style={styles.handle} />
              </View>
              
              {/* ELIMINAMOS EL CONTENIDO DEL TÍTULO */}
              <View style={styles.panelHeaderContent}>
                {/* SOLO MOSTRAMOS EL RESUMEN CUANDO ESTÉ CONTRAÍDO */}
                {!panelExpandido && origen && destino && (
                  <View style={styles.resumenRuta}>
                    <View style={styles.resumenItem}>
                      <Clock size={14} color="#00B0FF" />
                      <Text style={styles.resumenTexto}>
                        {formatarDuracion(duracion)}
                      </Text>
                    </View>
                    <View style={styles.resumenItem}>
                      <Navigation size={14} color="#00B0FF" />
                      <Text style={styles.resumenTexto}>
                        {formatarDistancia(distancia)}
                      </Text>
                    </View>
                    <View style={styles.resumenItem}>
                      <Car size={14} color="#00B0FF" />
                      <Text style={styles.resumenTexto}>
                        {asientos} asientos
                      </Text>
                    </View>
                  </View>
                )}
              </View>
              
              <View style={[
                styles.iconoExpandir,
                panelExpandido && styles.iconoContraer
              ]}>
                <Text style={styles.iconoExpandirTexto}>
                  {panelExpandido ? '▲' : '▼'}
                </Text>
              </View>
            </TouchableOpacity>

          {/* Contenido del Panel - Animado con escala */}
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
          <Animated.View 
            style={[
              styles.contenidoAnimado,
              {
                transform: [{
                  scaleY: alturaContenidoAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, 1]
                  })
                }],
                opacity: alturaContenidoAnim,
                height: alturaContenidoAnim.interpolate({
                  inputRange: [0, 1],
<<<<<<< HEAD
                  outputRange: [0, 500]
=======
                  outputRange: [0, 350]
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
                })
              }
            ]}
          >
            <ScrollView 
<<<<<<< HEAD
              ref={scrollViewRef}
              style={styles.panelContent}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ 
                paddingBottom: tecladoVisible ? 100 : 20,
=======
              style={styles.panelContent}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ 
                paddingBottom: tecladoVisible ? 40 : 20,
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
              }}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="interactive"
            >
<<<<<<< HEAD
              {/* SECCIÓN: ORIGEN Y DESTINO */}
=======
              {/* Selector de Puntos */}
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
              <View style={styles.seccion}>
                <Text style={styles.seccionTitulo}>¿A dónde quieres ir?</Text>
                
                <View style={styles.botonPuntoContainer}>
<<<<<<< HEAD
                  {/* BOTÓN ORIGEN */}
                  <TouchableOpacity 
                    style={[
                      styles.botonPunto,
                      campoEstaBloqueado() && styles.inputBloqueadoTemporal
                    ]}
                    onPress={manejarSeleccionOrigen}
                    disabled={campoEstaBloqueado()}
                  >
                    <View style={[styles.circuloPunto, styles.circuloOrigen]} />
                    <View style={styles.textoPuntoContainer}>
                      <Text style={[
                        styles.etiquetaPunto, 
                        campoEstaBloqueado() && styles.textoBloqueadoTemporal
                      ]}>
                        Origen
                      </Text>
                      <Text style={[
                        styles.valorPunto, 
                        campoEstaBloqueado() && styles.textoBloqueadoTemporal
                      ]} numberOfLines={1}>
                        {origen ? origen.nombre : '¿Desde dónde partes?'}
                        {campoEstaBloqueado() && ' ⏳'}
                      </Text>
                      {origen && (
                        <Text style={[
                          styles.direccionPunto, 
                          campoEstaBloqueado() && styles.textoBloqueadoTemporal
                        ]}>
                          {origen.direccion}
                        </Text>
                      )}
                    </View>
                    {campoEstaBloqueado() ? (
                      <Clock size={20} color="#6B7280" />
                    ) : (
                      <MapPin size={20} color="#00B0FF" />
                    )}
                  </TouchableOpacity>
                  
                  {/* BOTÓN MAPA ORIGEN */}
                  <TouchableOpacity 
                    style={[
                      styles.botonMapa,
                      campoEstaBloqueado() && styles.botonMapaBloqueado
                    ]}
                    onPress={() => manejarSeleccionMapa('origen')}
                    disabled={campoEstaBloqueado()}
                  >
                    <Text style={[
                      styles.botonMapaTexto,
                      campoEstaBloqueado() && styles.textoBloqueadoTemporal
                    ]}>
                      {campoEstaBloqueado() ? 'Espera...' : 'Marcar'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* BOTÓN INTERCAMBIAR */}
                {origen && destino && (
                  <TouchableOpacity 
                    style={[
                      styles.botonIntercambiar,
                      campoEstaBloqueado() && styles.botonIntercambiarBloqueado
                    ]}
                    onPress={campoEstaBloqueado() ? undefined : intercambiarOrigenDestino}
                    disabled={campoEstaBloqueado()}
                  >
                    {campoEstaBloqueado() ? (
                      <Clock size={16} color="#FFFFFF" />
                    ) : (
                      <Repeat2 size={16} color="#FFFFFF" />
                    )}
                  </TouchableOpacity>
                )}

                {/* BOTÓN DESTINO */}
                <View style={styles.botonPuntoContainer}>
                  <TouchableOpacity 
                    style={[
                      styles.botonPunto,
                      campoEstaBloqueado() && styles.inputBloqueadoTemporal
                    ]}
                    onPress={manejarSeleccionDestino}
                    disabled={campoEstaBloqueado()}
                  >
                    <View style={[styles.circuloPunto, styles.circuloDestino]} />
                    <View style={styles.textoPuntoContainer}>
                      <Text style={[
                        styles.etiquetaPunto, 
                        campoEstaBloqueado() && styles.textoBloqueadoTemporal
                      ]}>
                        Destino
                      </Text>
                      <Text style={[
                        styles.valorPunto, 
                        campoEstaBloqueado() && styles.textoBloqueadoTemporal
                      ]} numberOfLines={1}>
                        {destino ? destino.nombre : '¿Hacia dónde vas?'}
                        {campoEstaBloqueado() && ' ⏳'}
                      </Text>
                      {destino && (
                        <Text style={[
                          styles.direccionPunto, 
                          campoEstaBloqueado() && styles.textoBloqueadoTemporal
                        ]}>
                          {destino.direccion}
                        </Text>
                      )}
                    </View>
                    {campoEstaBloqueado() ? (
                      <Clock size={20} color="#6B7280" />
                    ) : (
                      <MapPin size={20} color="#FF5252" />
                    )}
                  </TouchableOpacity>
                  
                  {/* BOTÓN MAPA DESTINO */}
                  <TouchableOpacity 
                    style={[
                      styles.botonMapa,
                      campoEstaBloqueado() && styles.botonMapaBloqueado
                    ]}
                    onPress={() => manejarSeleccionMapa('destino')}
                    disabled={campoEstaBloqueado()}
                  >
                    <Text style={[
                      styles.botonMapaTexto,
                      campoEstaBloqueado() && styles.textoBloqueadoTemporal
                    ]}>
                      {campoEstaBloqueado() ? 'Espera...' : 'Marcar'}
                    </Text>
=======
                  <TouchableOpacity 
                    style={styles.botonPunto}
                    onPress={() => abrirBuscador('origen')}
                  >
                    <View style={[styles.circuloPunto, styles.circuloOrigen]} />
                    <View style={styles.textoPuntoContainer}>
                      <Text style={styles.etiquetaPunto}>Origen</Text>
                      <Text style={styles.valorPunto} numberOfLines={1}>
                        {origen ? origen.nombre : '¿Desde dónde partes?'}
                      </Text>
                      {origen && (
                        <Text style={styles.direccionPunto}>{origen.direccion}</Text>
                      )}
                    </View>
                    <MapPin size={20} color="#00B0FF" />
                  </TouchableOpacity>
                  
                  {/* Botón para seleccionar en mapa */}
                  <TouchableOpacity 
                    style={styles.botonMapa}
                    onPress={() => activarSeleccionMapa('origen')}
                  >
                    <Text style={styles.botonMapaTexto}>Marcar</Text>
                  </TouchableOpacity>
                </View>

                {/* Botón para intercambiar */}
                {origen && destino && (
                  <TouchableOpacity 
                    style={styles.botonIntercambiar}
                    onPress={intercambiarOrigenDestino}
                  >
                    <Repeat2 size={16} color="#FFFFFF" />
                  </TouchableOpacity>
                )}

                <View style={styles.botonPuntoContainer}>
                  <TouchableOpacity 
                    style={styles.botonPunto}
                    onPress={() => abrirBuscador('destino')}
                  >
                    <View style={[styles.circuloPunto, styles.circuloDestino]} />
                    <View style={styles.textoPuntoContainer}>
                      <Text style={styles.etiquetaPunto}>Destino</Text>
                      <Text style={styles.valorPunto} numberOfLines={1}>
                        {destino ? destino.nombre : '¿Hacia dónde vas?'}
                      </Text>
                      {destino && (
                        <Text style={styles.direccionPunto}>{destino.direccion}</Text>
                      )}
                    </View>
                    <MapPin size={20} color="#FF5252" />
                  </TouchableOpacity>
                  
                  {/* Botón para seleccionar en mapa */}
                  <TouchableOpacity 
                    style={styles.botonMapa}
                    onPress={() => activarSeleccionMapa('destino')}
                  >
                    <Text style={styles.botonMapaTexto}>Marcar</Text>
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
                  </TouchableOpacity>
                </View>
              </View>

<<<<<<< HEAD
              {/* SECCIÓN: INFORMACIÓN DE LA RUTA */}
=======
              {/* Información de Ruta */}
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
              {origen && destino && (
                <View style={styles.seccion}>
                  <Text style={styles.seccionTitulo}>Información de la Ruta</Text>
                  <View style={styles.tarjetaInfoRuta}>
                    <View style={styles.filaInfo}>
                      <View style={styles.infoItem}>
                        <Clock size={18} color="#00B0FF" />
                        <View>
                          <Text style={styles.infoLabel}>Duración</Text>
                          <Text style={styles.infoValor}>
                            {cargandoRuta ? 'Calculando...' : formatarDuracion(duracion)}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.infoItem}>
                        <Navigation size={18} color="#00B0FF" />
                        <View>
                          <Text style={styles.infoLabel}>Distancia</Text>
                          <Text style={styles.infoValor}>
                            {cargandoRuta ? 'Calculando...' : formatarDistancia(distancia)}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.infoItem}>
                        <Car size={18} color="#00B0FF" />
                        <View>
                          <Text style={styles.infoLabel}>Asientos</Text>
                          <Text style={styles.infoValor}>{asientos} disp.</Text>
                        </View>
                      </View>
                    </View>
                    {cargandoRuta && (
                      <View style={styles.cargandoRuta}>
                        <ActivityIndicator size="small" color="#00B0FF" />
                        <Text style={styles.textoCargando}>Calculando mejor ruta...</Text>
                      </View>
                    )}
                  </View>
                </View>
              )}

<<<<<<< HEAD
              {/* SECCIÓN: DETALLES DEL VIAJE */}
=======
              {/* Formulario de Detalles */}
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
              <View style={styles.seccion}>
                <Text style={styles.seccionTitulo}>Detalles del Viaje</Text>
                
                <View style={styles.gridInputs}>
<<<<<<< HEAD
                  {/* HORA */}
                  <View style={styles.contenedorInput}>
                    <Text style={styles.etiquetaInput}>Hora</Text>
                    <TouchableOpacity 
                      style={[
                        styles.input,
                        campoEstaBloqueado() && styles.inputBloqueadoTemporal
                      ]}
                      onPress={() => {
                        if (!campoEstaBloqueado()) {
                          setMostrarTimePicker(true);
                          Keyboard.dismiss();
                          manejarFocusInput({ target: { measureInWindow: () => {} } });
                        } else {
                          mostrarAlertaBloqueado();
                        }
                      }}
                      disabled={campoEstaBloqueado()}
                    >
                      <Text style={[
                        styles.inputText,
                        campoEstaBloqueado() && styles.textoBloqueadoTemporal
                      ]}>
                        {formatarHora(fechaHoraSalida)}
                        {campoEstaBloqueado() && ' '}
                      </Text>
                      {campoEstaBloqueado() ? (
                        <Clock size={20} color="#6B7280" />
                      ) : (
                        <Calendar size={20} color="#00B0FF" />
                      )}
                    </TouchableOpacity>
                  </View>

                  {/* ASIENTOS */}
                  <View style={styles.contenedorInput}>
                    <Text style={styles.etiquetaInput}>Asientos</Text>
                    <TextInput
                      style={[
                        styles.input,
                        campoEstaBloqueado() && styles.inputBloqueadoTemporal
                      ]}
=======
                  <View style={styles.contenedorInput}>
                    <Text style={styles.etiquetaInput}>Hora</Text>
                    <TouchableOpacity 
                      style={styles.input}
                      onPress={() => {
                        setMostrarTimePicker(true);
                        Keyboard.dismiss();
                        manejarFocusInput();
                      }}
                    >
                      <Text style={styles.inputText}>
                        {formatarHora(fechaHoraSalida)}
                      </Text>
                      <Calendar size={20} color="#00B0FF" />
                    </TouchableOpacity>
                  </View>

                  <View style={styles.contenedorInput}>
                    <Text style={styles.etiquetaInput}>Asientos</Text>
                    <TextInput
                      style={styles.input}
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
                      placeholder="4"
                      placeholderTextColor="#6B7280"
                      value={asientos}
                      onChangeText={setAsientos}
                      keyboardType="numeric"
                      maxLength={1}
<<<<<<< HEAD
                      onFocus={() => {
                        if (!campoEstaBloqueado()) {
                          manejarFocusInput({ target: { measureInWindow: () => {} } });
                        } else {
                          mostrarAlertaBloqueado();
                        }
                      }}
                      editable={!campoEstaBloqueado()}
                      selectTextOnFocus={!campoEstaBloqueado()}
                    />
                  </View>

                  {/* PRECIO */}
                  <View style={styles.contenedorInput}>
                    <Text style={styles.etiquetaInput}>Precio c/u ($)</Text>
                    <TextInput
                      style={[
                        styles.input,
                        campoEstaBloqueado() && styles.inputBloqueadoTemporal
                      ]}
=======
                      onFocus={manejarFocusInput}
                    />
                  </View>

                  <View style={styles.contenedorInput}>
                    <Text style={styles.etiquetaInput}>Precio c/u ($)</Text>
                    <TextInput
                      style={styles.input}
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
                      placeholder="2.50"
                      placeholderTextColor="#6B7280"
                      value={precio}
                      onChangeText={setPrecio}
                      keyboardType="decimal-pad"
<<<<<<< HEAD
                      onFocus={() => {
                        if (!campoEstaBloqueado()) {
                          manejarFocusInput({ target: { measureInWindow: () => {} } });
                        } else {
                          mostrarAlertaBloqueado();
                        }
                      }}
                      editable={!campoEstaBloqueado()}
                      selectTextOnFocus={!campoEstaBloqueado()}
=======
                      onFocus={manejarFocusInput}
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
                    />
                  </View>
                </View>

<<<<<<< HEAD
                {/* NOTAS */}
                <View style={styles.contenedorInput}>
                  <Text style={styles.etiquetaInput}>Notas adicionales (opcional)</Text>
                  <TextInput
                    style={[
                      styles.input,
                      styles.inputArea,
                      campoEstaBloqueado() && styles.inputBloqueadoTemporal
                    ]}
=======
                {/* Campo de notas adicional */}
                <View style={styles.contenedorInput}>
                  <Text style={styles.etiquetaInput}>Notas adicionales (opcional)</Text>
                  <TextInput
                    style={[styles.input, styles.inputArea]}
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
                    placeholder="Ej: Parada en el centro comercial, viaje directo, etc."
                    placeholderTextColor="#6B7280"
                    value={notas}
                    onChangeText={setNotas}
                    multiline={true}
                    numberOfLines={3}
                    textAlignVertical="top"
<<<<<<< HEAD
                    onFocus={() => {
                      if (!campoEstaBloqueado()) {
                        manejarFocusInput({ target: { measureInWindow: () => {} } });
                      } else {
                        mostrarAlertaBloqueado();
                      }
                    }}
                    editable={!campoEstaBloqueado()}
                    selectTextOnFocus={!campoEstaBloqueado()}
=======
                    onFocus={manejarFocusInput}
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
                  />
                </View>
              </View>

<<<<<<< HEAD
              {/* INDICADOR DE BLOQUEO ACTIVO */}
              {bloqueadoPorGuardado && (
                <View style={styles.indicadorBloqueo}>
                  <Clock size={14} color="#3B82F6" />
                  <Text style={styles.textoIndicadorBloqueo}>
                    Guardando ruta... Los campos están temporalmente bloqueados
                  </Text>
                </View>
              )}

              {/* BOTÓN DE GUARDADO PRINCIPAL */}
              <TouchableOpacity 
                style={[
                  styles.botonGuardarPrincipal,
                  (!origen || !destino || guardandoRuta) && styles.botonGuardarDeshabilitado,
                  bloqueadoPorGuardado && styles.botonGuardandoActivo
                ]}
                onPress={guardarRuta}
                disabled={!origen || !destino || guardandoRuta || bloqueadoPorGuardado}
              >
                {guardandoRuta ? (
                  <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 8 }} />
                ) : (
                  <CalendarCheck size={20} color="#FFFFFF" style={{ marginRight: 6 }} />
                )}
                
                <Text style={styles.textoBotonGuardarPrincipal}>
                  {guardandoRuta 
                    ? (bloqueadoPorGuardado 
                        ? (modoCreacion ? 'Creando Ruta...' : 'Actualizando Ruta...')
                        : 'Procesando...')
                    : (modoCreacion ? 'Publicar Ruta' : 'Actualizar Ruta')
                  }
                </Text>
                
                {bloqueadoPorGuardado && !guardandoRuta && (
                  <View style={styles.badgeBloqueado}>
                    <Clock size={12} color="#FFFFFF" />
                  </View>
                )}
=======
              {/* Botón Crear */}
              <TouchableOpacity 
                style={[
                  styles.botonCrear,
                  (!origen || !destino || cargandoRuta || guardandoRuta) && styles.botonCrearDeshabilitado
                ]}
                onPress={crearRuta}
                disabled={!origen || !destino || cargandoRuta || guardandoRuta}
              >
                {(cargandoRuta || guardandoRuta) ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Save size={20} color="#FFFFFF" />
                )}
                <Text style={styles.textoBotonCrear}>
                  {guardandoRuta ? 'Guardando...' : cargandoRuta ? 'Calculando...' : 'Publicar Ruta'}
                </Text>
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
              </TouchableOpacity>
            </ScrollView>
          </Animated.View>
        </Animated.View>
      </View>

      {/* MODALES UNIFICADOS */}
      <ModalUnificado
        visible={mostrarModalExito}
        titulo="¡Perfecto!"
        mensaje={modalMensaje}
        icono="exito"
        onClose={() => setMostrarModalExito(false)}
        onContinuar={() => setMostrarModalExito(false)}
        onSalir={() => {
          setMostrarModalExito(false);
          router.back();
        }}
      />

<<<<<<< HEAD
      <ModalUnificado
        visible={mostrarErrorRuta}
        titulo="No puedes crear esta ruta"
        mensaje="Ya tienes una ruta activa. Solo puedes tener una ruta activa a la vez. Por favor, espera a que tu ruta actual finalice o elimínala antes de crear una nueva."
        icono="error"
        onClose={() => setMostrarErrorRuta(false)}
        onSalir={() => setMostrarErrorRuta(false)}
      />

      {/* MODAL: BUSCADOR */}
=======
      {/* Modal de Error de Ruta Activa Mejorado */}
      <Modal
        visible={mostrarErrorRuta}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setMostrarErrorRuta(false)}
      >
        <View style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.5)',
          justifyContent: 'center',
          alignItems: 'center'
        }}>
          <View style={{
            width: '85%',
            backgroundColor: '#FFFFFF',
            borderRadius: 16,
            padding: 20,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.3,
            shadowRadius: 8,
            elevation: 8,
          }}>
            {/* Encabezado */}
            <View style={{ alignItems: 'center', marginBottom: 15 }}>
              <X size={28} color="#EF4444" />
            </View>

            {/* Título */}
            <Text style={{
              fontSize: 20,
              fontWeight: 'bold',
              textAlign: 'center',
              marginBottom: 10,
              color: '#EF4444'
            }}>
              No puedes crear esta ruta
            </Text>

            {/* Subtítulo */}
            <Text style={{
              fontSize: 16,
              textAlign: 'center',
              color: '#374151',
              marginBottom: 15
            }}>
              Ya tienes una ruta activa. Solo puedes tener una ruta activa a la vez.
            </Text>

            {/* Mensaje adicional */}
            <Text style={{
              fontSize: 14,
              textAlign: 'center',
              color: '#6B7280',
              marginBottom: 25
            }}>
              Por favor, espera a que tu ruta actual finalice o elimínala antes de crear una nueva.
            </Text>

            {/* Botón Cerrar */}
            <TouchableOpacity
              style={{
                backgroundColor: '#00B0FF',
                paddingVertical: 14,
                borderRadius: 12,
                alignItems: 'center'
              }}
              onPress={() => setMostrarErrorRuta(false)}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '600' }}>
                Cerrar
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal de Búsqueda */}
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
      <Modal
        visible={mostrarBuscador}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => !campoEstaBloqueado() && setMostrarBuscador(false)}
      >
        <View style={styles.modalBuscador}>
          <View style={styles.encabezadoModal}>
            <TouchableOpacity 
              style={styles.botonCerrarModal}
              onPress={() => !campoEstaBloqueado() && setMostrarBuscador(false)}
              disabled={campoEstaBloqueado()}
            >
              <X size={24} color="#FFFFFF" />
            </TouchableOpacity>
            <View style={styles.tituloModalContainer}>
              <Text style={styles.tituloModal}>
                {tipoBuscador === 'origen' ? 'Seleccionar Origen' : 'Seleccionar Destino'}
              </Text>
              <Text style={styles.subtituloModal}>
                {tipoBuscador === 'origen' ? '¿Desde dónde partes?' : '¿Hacia dónde vas?'}
              </Text>
            </View>
            <View style={styles.espacioVacio} />
          </View>

          <View style={styles.buscadorContainer}>
            <View style={styles.buscador}>
              <Search size={20} color="#6B7280" />
              <TextInput
                style={styles.inputBuscador}
                placeholder="Buscar dirección o lugar..."
                placeholderTextColor="#6B7280"
                value={textoBusqueda}
                onChangeText={setTextoBusqueda}
                autoFocus={true}
                returnKeyType="search"
                editable={!campoEstaBloqueado()}
              />
              {buscandoLugares && (
                <ActivityIndicator size="small" color="#00B0FF" />
              )}
            </View>
          </View>

          <TouchableOpacity 
            style={[
              styles.botonUbicacionActual,
              campoEstaBloqueado() && styles.botonDeshabilitado
            ]}
            onPress={usarUbicacionActual}
            disabled={campoEstaBloqueado()}
          >
            <Locate size={20} color={campoEstaBloqueado() ? "#6B7280" : "#00B0FF"} />
            <Text style={[
              styles.textoUbicacionActual,
              campoEstaBloqueado() && styles.textoBloqueadoTemporal
            ]}>
              Usar mi ubicación actual
            </Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[
              styles.botonMapaModal,
              campoEstaBloqueado() && styles.botonDeshabilitado
            ]}
            onPress={() => {
              if (!campoEstaBloqueado()) {
                setMostrarBuscador(false);
                setTimeout(() => activarSeleccionMapa(tipoBuscador), 300);
              }
            }}
            disabled={campoEstaBloqueado()}
          >
            <MapPin size={20} color={campoEstaBloqueado() ? "#6B7280" : "#00B0FF"} />
            <Text style={[
              styles.textoMapaModal,
              campoEstaBloqueado() && styles.textoBloqueadoTemporal
            ]}>
              Seleccionar en el mapa
            </Text>
          </TouchableOpacity>

          {/* Botón para seleccionar en mapa desde el modal */}
          <TouchableOpacity 
            style={styles.botonMapaModal}
            onPress={() => {
              setMostrarBuscador(false);
              setTimeout(() => activarSeleccionMapa(tipoBuscador), 300);
            }}
          >
            <MapPin size={20} color="#00B0FF" />
            <Text style={styles.textoMapaModal}>Seleccionar en el mapa</Text>
          </TouchableOpacity>

          <ScrollView style={styles.listaResultados}>
            {resultadosBusqueda.map((lugar) => (
              <TouchableOpacity
                key={lugar.id}
                style={styles.itemLugar}
                onPress={() => seleccionarLugar(lugar)}
                disabled={campoEstaBloqueado()}
              >
                <View style={[
                  styles.iconoLugar,
                  tipoBuscador === 'origen' ? styles.iconoOrigen : styles.iconoDestino
                ]}>
                  <MapPin size={20} color="#FFFFFF" />
                </View>
                <View style={styles.infoLugar}>
                  <Text style={styles.nombreLugar}>{lugar.nombre}</Text>
                  <Text style={styles.direccionLugar}>{lugar.direccion}</Text>
                </View>
              </TouchableOpacity>
            ))}
            
            {textoBusqueda.length > 2 && resultadosBusqueda.length === 0 && !buscandoLugares && (
              <View style={styles.sinResultados}>
                <Search size={48} color="#6B7280" />
                <Text style={styles.textoSinResultados}>No se encontraron lugares</Text>
                <Text style={styles.subtextoSinResultados}>
                  Intenta con otros términos de búsqueda
                </Text>
              </View>
            )}

            {textoBusqueda.length <= 2 && (
              <View style={styles.sinResultados}>
                <Search size={48} color="#6B7280" />
                <Text style={styles.textoSinResultados}>Escribe para buscar</Text>
                <Text style={styles.subtextoSinResultados}>
                  Ingresa al menos 3 caracteres
                </Text>
              </View>
            )}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

// ESTILOS - al final del archivo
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
  encabezado: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 20,
    backgroundColor: 'rgba(17, 25, 40, 0.95)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  botonVolver: {
    padding: 8,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 8,
  },
  tituloContainer: {
    alignItems: 'center',
  },
  tituloFila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tituloEncabezado: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  subtituloEncabezado: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
    letterSpacing: 0.3,
    textAlign: 'center',
  },
  espacioVacio: {
    width: 40,
  },
  badgeEstado: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#3B82F6',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  badgeEstadoTexto: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '600',
  },
  contenedorMapa: {
    flex: 1,
    position: 'relative',
  },
  mapa: {
    width: '100%',
    height: '100%',
  },
  botonUbicacion: {
    position: 'absolute',
    top: 20,
    right: 20,
    width: 50,
    height: 50,
    backgroundColor: 'rgba(17, 25, 40, 0.95)',
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
<<<<<<< HEAD
  botonDeshabilitado: {
    opacity: 0.5,
=======
  // Nuevos estilos para selección en mapa
  indicadorSeleccion: {
    position: 'absolute',
    top: 20,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(17, 25, 40, 0.95)',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  indicadorPunto: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  indicadorOrigen: {
    backgroundColor: '#00B0FF',
  },
  indicadorDestino: {
    backgroundColor: '#FF5252',
  },
  indicadorTexto: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  indicadorInstrucciones: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '500',
  },
  botonCancelarSeleccion: {
    padding: 8,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 8,
  },
  marcadorTemporal: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  marcadorTemporalOrigen: {
    // Usa los mismos estilos que marcadorOrigen
  },
  marcadorTemporalDestino: {
    // Usa los mismos estilos que marcadorDestino
  },
  puntoTemporal: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFD700',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  marcadorTextoTemporal: {
    position: 'absolute',
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: 'bold',
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
  },
  panelControl: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(17, 25, 40, 0.98)',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 20,
    minHeight: 100,
<<<<<<< HEAD
=======
    backdropFilter: 'blur(20px)',
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
    overflow: 'hidden',
  },
  panelHeader: {
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  panelHeaderExpandido: {
    paddingVertical: 12,
  },
  panelHeaderContraido: {
    paddingVertical: 20,
    justifyContent: 'center',
    height: 100,
  },
  handleContainer: {
    alignItems: 'center',
    marginBottom: 8,
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: '#6B7280',
    borderRadius: 2,
  },
<<<<<<< HEAD
  handleText: {
    color: '#747a87ff',
    fontSize: 10,
    marginTop: 4,
    textAlign: 'center',
    letterSpacing: 0.3,
  },
=======
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
  panelHeaderContent: {
    flex: 1,
  },
  panelTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 4,
    letterSpacing: 0.5,
  },
  panelSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
    letterSpacing: 0.3,
  },
  resumenRuta: {
    flexDirection: 'row',
    marginTop: 12,
    gap: 16,
  },
  resumenItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  resumenTexto: {
    fontSize: 12,
    color: '#00B0FF',
    fontWeight: '500',
    letterSpacing: 0.3,
  },
  iconoExpandir: {
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
  },
<<<<<<< HEAD
=======
  iconoContraer: {
    transform: [{ rotate: '180deg' }],
  },
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
  iconoExpandirTexto: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  contenidoAnimado: {
    overflow: 'hidden',
  },
  panelContent: {
    flex: 1,
    paddingHorizontal: 20,
  },
  seccion: {
    marginBottom: 24,
    position: 'relative',
  },
  seccionTitulo: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 16,
    letterSpacing: 0.5,
  },
  botonPuntoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  botonPunto: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  botonMapa: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: 'rgba(0, 176, 255, 0.1)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0, 176, 255, 0.3)',
  },
  botonMapaTexto: {
    color: '#00B0FF',
    fontSize: 14,
    fontWeight: '600',
  },
  circuloPunto: {
    width: 16,
    height: 16,
    borderRadius: 8,
    marginRight: 12,
  },
  circuloOrigen: {
    backgroundColor: '#00B0FF',
  },
  circuloDestino: {
    backgroundColor: '#FF5252',
  },
  textoPuntoContainer: {
    flex: 1,
  },
  etiquetaPunto: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '500',
    marginBottom: 2,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  valorPunto: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  direccionPunto: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
    letterSpacing: 0.3,
  },
  botonIntercambiar: {
    position: 'absolute',
    left: 20,
    top: '50%',
    transform: [{ translateY: -12 }],
    width: 40,
    height: 30,
    backgroundColor: '#ff9d42ff',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
    shadowColor: '#ff8800ff',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
    marginTop: 15,
  },
  tarjetaInfoRuta: {
    backgroundColor: 'rgba(0, 176, 255, 0.05)',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(0, 176, 255, 0.1)',
  },
  filaInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  infoLabel: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '500',
    letterSpacing: 0.3,
  },
  infoValor: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: 'bold',
    marginTop: 2,
    letterSpacing: 0.3,
  },
  cargandoRuta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    gap: 8,
  },
  textoCargando: {
    color: '#00B0FF',
    fontSize: 12,
    letterSpacing: 0.3,
  },
  gridInputs: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  contenedorInput: {
    flex: 1,
    marginBottom: 12,
  },
  etiquetaInput: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '500',
    marginBottom: 8,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  input: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    fontSize: 16,
    color: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inputText: {
    color: '#FFFFFF',
    fontSize: 16,
    letterSpacing: 0.3,
  },
  inputArea: {
    minHeight: 80,
    textAlignVertical: 'top',
    flexDirection: 'column',
    alignItems: 'flex-start',
  },
  botonGuardarPrincipal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#00B0FF',
    padding: 20,
    borderRadius: 16,
    marginTop: 10,
    position: 'relative',
    shadowColor: '#00B0FF',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  botonGuardarDeshabilitado: {
    backgroundColor: 'rgba(107, 114, 128, 0.6)',
    opacity: 0.6,
  },
  botonGuardandoActivo: {
    backgroundColor: '#3B82F6',
    opacity: 0.9,
  },
  textoBotonGuardarPrincipal: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
    letterSpacing: 0.5,
    marginBottom: -5,
  },
  badgeBloqueado: {
    position: 'absolute',
    right: 15,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  marcadorOrigen: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  puntoOrigen: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#00B0FF',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    shadowColor: '#00B0FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  marcadorDestino: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  puntoDestino: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FF5252',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    shadowColor: '#FF5252',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  marcadorTexto: {
    position: 'absolute',
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: 'bold',
  },
  timePicker: {
    backgroundColor: 'rgba(17, 25, 40, 0.95)',
  },
  modalBuscador: {
    flex: 1,
    backgroundColor: '#0A1429',
  },
  encabezadoModal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 20,
    backgroundColor: 'rgba(17, 25, 40, 0.95)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  botonCerrarModal: {
    padding: 8,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 8,
  },
  tituloModalContainer: {
    alignItems: 'center',
  },
  tituloModal: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  subtituloModal: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
    letterSpacing: 0.3,
  },
  buscadorContainer: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    backgroundColor: 'rgba(17, 25, 40, 0.95)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  buscador: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    gap: 12,
  },
  inputBuscador: {
    flex: 1,
    paddingVertical: 16,
    fontSize: 16,
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  botonUbicacionActual: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: 'rgba(0, 176, 255, 0.05)',
    marginHorizontal: 20,
    marginVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0, 176, 255, 0.1)',
    gap: 12,
  },
  textoUbicacionActual: {
    color: '#00B0FF',
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  botonMapaModal: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
    marginHorizontal: 20,
    marginVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.3)',
    gap: 12,
  },
  textoMapaModal: {
    color: '#FFD700',
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  listaResultados: {
    flex: 1,
    paddingHorizontal: 20,
  },
  itemLugar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
    gap: 16,
  },
  iconoLugar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconoOrigen: {
    backgroundColor: 'rgba(0, 176, 255, 0.1)',
  },
  iconoDestino: {
    backgroundColor: 'rgba(255, 82, 82, 0.1)',
  },
  infoLugar: {
    flex: 1,
  },
  nombreLugar: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 4,
    letterSpacing: 0.3,
  },
  direccionLugar: {
    fontSize: 12,
    color: '#6B7280',
    letterSpacing: 0.3,
  },
  sinResultados: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  textoSinResultados: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
    letterSpacing: 0.3,
  },
  subtextoSinResultados: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  // Estilos para modales unificados
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#0A1429',
    borderRadius: 20,
    paddingVertical: 32,
    paddingHorizontal: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 20,
  },
  iconoModalContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  iconoExito: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderWidth: 2,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  iconoError: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderWidth: 2,
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  modalTitle: {
    fontSize: 24,
    color: '#00B0FF',
    fontWeight: '800',
    marginBottom: 12,
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  modalTitleError: {
    color: '#EF4444',
  },
  modalMessage: {
    color: '#E5E7EB',
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 28,
    lineHeight: 22,
    letterSpacing: 0.3,
  },
  botonesModalContainer: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  botonModal: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  botonModalPrincipal: {
    backgroundColor: '#00B0FF',
    shadowColor: '#00B0FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  botonModalSecundario: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  textoBotonModalPrincipal: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 16,
    letterSpacing: 0.3,
  },
  textoBotonModalSecundario: {
    color: '#00B0FF',
    fontWeight: '600',
    fontSize: 16,
    letterSpacing: 0.3,
  },
  panResponderContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 60,
    zIndex: 30,
    pointerEvents: 'box-none',
  },
  pinIconContainer: {
    width: 60,
    height: 60,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  pinIconOrigen: {
      backgroundColor: '#00B0FF',
      width: 36,
      height: 36,
      borderRadius: 18, 
  },
  pinIconDestino: {
      backgroundColor: '#FF5252',
      width: 36,
      height: 36,
      borderRadius: 18, 
  },
  panelConfirmacionFlotante: {
    position: 'absolute',
    bottom: 115,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(10, 20, 41, 0.95)',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 15,
    zIndex: 100,
    alignItems: 'center',
  },
  panelConfirmacionTitulo: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 12,
  },
  botonesConfirmacion: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  botonConfirmar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#00B0FF',
    padding: 10,
    borderRadius: 10,
    gap: 6,
  },
  botonConfirmarDeshabilitado: {
    backgroundColor: 'rgba(0, 176, 255, 0.3)',
    opacity: 0.6,
  },
  textoBotonConfirmar: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  botonCancelarSeleccion: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(244, 15, 15, 0.7)',
    padding: 10,
    borderRadius: 10,
    gap: 6,
  },
  textoBotonCancelar: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '500',
  },
  pinContainer: {
    position: 'absolute',
    top: '45%',
    left: '50%',
    marginLeft: -14,
    marginTop: -28,
    zIndex: 30,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 10,
  },
  pinShadow: {
    width: 8,
    height: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.38)',
    borderRadius: 4,
    marginTop: 4,
    opacity: 0.6,
  },
  marcadorTemporal: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  marcadorTemporalOrigen: {},
  marcadorTemporalDestino: {},
  puntoTemporal: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFD700',
    borderWidth: 4,
    borderColor: '#FFFFFF',
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  marcadorTextoTemporal: {
    position: 'absolute',
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  // Estilos para bloqueo temporal
  inputBloqueadoTemporal: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderColor: 'rgba(255, 255, 255, 0.08)',
    opacity: 0.7,
  },
  textoBloqueadoTemporal: {
    color: '#9CA3AF',
    opacity: 0.8,
  },
  botonIntercambiarBloqueado: {
    backgroundColor: 'rgba(255, 157, 66, 0.6)',
    opacity: 0.7,
  },
  botonMapaBloqueado: {
    backgroundColor: 'rgba(0, 176, 255, 0.1)',
    borderColor: 'rgba(0, 176, 255, 0.2)',
    opacity: 0.7,
  },
  indicadorBloqueo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginTop: 8,
    gap: 6,
  },
  textoIndicadorBloqueo: {
    color: '#3B82F6',
    fontSize: 12,
    fontWeight: '500',
  },
});