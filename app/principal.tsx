import { useRouter } from 'expo-router';
import {
  AlertTriangle,
  Building,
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
import { Almacenamiento } from '../utils/almacenamiento';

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

export default function PantallaPrincipal() {
  const router = useRouter();
  
  // ✅ ESTADOS DE LA VERSIÓN 1 (FUNCIONALIDAD)
  const [pestañaActiva, setPestañaActiva] = useState<'rutas' | 'perfil' | 'conductor'>('rutas');
  const [conductorRegistrado, setConductorRegistrado] = useState(false);
  const [infoConductor, setInfoConductor] = useState<any>(null);
  const [mostrarModalReserva, setMostrarModalReserva] = useState(false);
  const [mostrarModalCerrarSesion, setMostrarModalCerrarSesion] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [rutasDisponibles, setRutasDisponibles] = useState<any[]>([]);
  const [animacionModal] = useState(new Animated.Value(0));
  const [mostrarBannerConductor, setMostrarBannerConductor] = useState(true);
  
  // ✅ NUEVO ESTADO PARA USUARIO ACTUAL
  const [usuarioActual, setUsuarioActual] = useState<any>(null);

  // ✅ ESTADOS NUEVOS DE LA VERSIÓN 2 (MEJORAS VISUALES)
  const [mostrarModalEditarConductor, setMostrarModalEditarConductor] = useState(false);
  const [mostrarModalMapa, setMostrarModalMapa] = useState(false);
  const [rutaSeleccionada, setRutaSeleccionada] = useState<any>(null);
  const [misRutas, setMisRutas] = useState<any[]>([]);
  const [cargando, setCargando] = useState(false);
  const [rutasCargando, setRutasCargando] = useState<number[]>([]);
  const mapRef = useRef<MapView>(null);
  const mapRefs = useRef<Record<number, MapView | null>>({});

  // ✅ DATOS DE EJEMPLO (V1 + V2)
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

  // ✅ USE EFFECTS DE LA VERSIÓN 1 (BASE DE DATOS)
  useEffect(() => {
    const timer = setTimeout(() => {
      setMostrarBannerConductor(false);
    }, 5000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const inicializar = async () => {
      await cargarDatosUsuario();
      await inicializarRutas();
    };
    inicializar();
  }, []);

  // ✅ FUNCIÓN CRÍTICA V1 - CARGA DATOS DESDE ALMACENAMIENTO (CORREGIDA)
  const cargarDatosUsuario = async () => {
    try {
      const usuario = await Almacenamiento.obtenerUsuarioActual();
      setUsuarioActual(usuario); // ✅ Guardar en estado local
      
      if (!usuario) return;

      const conductor = await Almacenamiento.obtenerConductor();

      console.log('Usuario actual:', usuario.email);
      console.log('Conductor obtenido:', conductor);

      if (conductor) {
        setConductorRegistrado(true);
        setInfoConductor(conductor);
        cargarMisRutas();
      } else {
        setConductorRegistrado(false);
        setInfoConductor(null);
      }
    } catch (error) {
      console.error('Error cargando datos usuario:', error);
    }
  };

  // ✅ FUNCIONES DE RUTAS MEJORADAS (V2)
  const inicializarRutas = async () => {
    setCargando(true);
    try {
      const rutasConRutasReales = await Promise.all(
        rutasEjemplo.map(async (ruta) => {
          try {
            const origen: [number, number] = [ruta.coordenadas.origen.longitude, ruta.coordenadas.origen.latitude];
            const destino: [number, number] = [ruta.coordenadas.destino.longitude, ruta.coordenadas.destino.latitude];
            
            const resultado = await ORService.obtenerRuta(origen, destino);
            
            return {
              ...ruta,
              ruta: resultado.coordinates,
              distancia: resultado.distance,
              duracion: resultado.duration,
              distanciaTexto: formatarDistancia(resultado.distance),
              duracionTexto: formatarDuracion(resultado.duration)
            };
          } catch (error) {
            console.error(`Error cargando ruta ${ruta.id}:`, error);
            return ruta;
          }
        })
      );
      setRutasDisponibles(rutasConRutasReales);
    } catch (error) {
      console.error('Error inicializando rutas:', error);
      setRutasDisponibles(rutasEjemplo);
    } finally {
      setCargando(false);
    }
  };

  const cargarRuta = async (rutaId: number) => {
    if (rutasCargando.includes(rutaId)) return null;
    
    setRutasCargando(prev => [...prev, rutaId]);
    const ruta = rutasDisponibles.find(r => r.id === rutaId);
    if (!ruta) {
      setRutasCargando(prev => prev.filter(id => id !== rutaId));
      return null;
    }

    try {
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

      setRutasDisponibles(prev => prev.map(r => r.id === rutaId ? rutaActualizada : r));
      return rutaActualizada;
    } catch (error) {
      console.error(`Error cargando ruta ${rutaId}:`, error);
      return null;
    } finally {
      setRutasCargando(prev => prev.filter(id => id !== rutaId));
    }
  };

  // ✅ FUNCIONES DE NEGOCIO V1 (BASE DE DATOS)
  const cargarMisRutas = () => {
    const rutasConductor = [
      {
        id: 1001,
        origen: 'Centro Histórico',
        destino: 'Campus PUCE',
        horaSalida: '07:30 AM',
        asientosDisponibles: 3,
        precio: '$2.50',
        pasajerosConfirmados: 2,
        estado: 'activa',
        coordenadas: {
          origen: { latitude: -0.2200, longitude: -78.5125 },
          destino: { latitude: -0.1990, longitude: -78.4833 },
        }
      }
    ];
    setMisRutas(rutasConductor);
  };

  // ✅ FUNCIONES DE MODALES V1 + V2
  const animarModal = () => {
    animacionModal.setValue(0);
    Animated.spring(animacionModal, {
      toValue: 1,
      tension: 50,
      friction: 7,
      useNativeDriver: true,
    }).start();
  };

  const manejarReservar = () => {
    setMostrarModalReserva(true);
    animarModal();
  };

  const manejarCerrarSesion = () => {
    setMostrarModalCerrarSesion(true);
    animarModal();
  };

  const manejarEditarConductor = () => {
    setMostrarModalEditarConductor(true);
    animarModal();
  };

  // ✅ FUNCIÓN CRÍTICA V1 - CERRAR SESIÓN CON BASE DE DATOS (CORREGIDA)
  const cerrarSesion = async () => {
    try {
      await Almacenamiento.cerrarSesion();
      setMostrarModalCerrarSesion(false);
      setConductorRegistrado(false);
      setInfoConductor(null);
      setUsuarioActual(null); // ✅ Limpiar estado local también
      router.replace('/login');
    } catch (error) {
      console.error('Error al cerrar sesión:', error);
      // Forzar navegación incluso si hay error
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
  };

  // ✅ FUNCIONES DE MAPAS V2
  const verRutaCompleta = async (ruta: any) => {
    let rutaActualizada = ruta.ruta ? ruta : await cargarRuta(ruta.id) || ruta;
    const desdeState = rutasDisponibles.find(r => r.id === ruta.id);
    if (desdeState) rutaActualizada = desdeState;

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

  // ✅ FUNCIÓN V1 - OBTENER NOMBRE CONDUCTOR
  const obtenerNombreCompletoConductor = () => {
    if (infoConductor) return `${infoConductor.nombre}`;
    return 'Nombre no disponible';
  };

  // ✅ FUNCIONES NUEVAS V2
  const renderStars = (rating: number) => {
    return (
      <View style={styles.starsContainer}>
        <Star size={14} color="#ffd900ff" fill="#ffd900ff" />
        <Text style={styles.ratingText}>({rating})</Text>
      </View>
    );
  };

  const abrirWhatsApp = (numero: string) => {
    let numeroLimpio = numero.replace(/\D/g, '');
    
    if (numeroLimpio.length === 9) numeroLimpio = '593' + numeroLimpio;
    else if (numeroLimpio.length === 10 && numeroLimpio.startsWith('0')) {
      numeroLimpio = '593' + numeroLimpio.substring(1);
    }
    
    if (/^593[2-9][0-9]{8}$/.test(numeroLimpio)) {
      const url = `https://wa.me/${numeroLimpio}`;
      Linking.openURL(url).catch(err => 
        console.error('Error al abrir WhatsApp:', err)
      );
    } else {
      Alert.alert('Número inválido', `Formato incorrecto: ${numero}`);
    }
  };

  const rutasFiltradas = filtrarRutas();

  // ✅ RENDERIZADO CON DISEÑO V2 Y FUNCIONALIDAD V1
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
                onPress={inicializarRutas}
                disabled={cargando}
              >
                <Text style={styles.textoBotonRecargar}>
                  {cargando ? 'Cargando...' : 'Actualizar'}
                </Text>
              </TouchableOpacity>
            </View>
            
            {rutasFiltradas.map((ruta) => (
              <View key={ruta.id} style={styles.tarjetaRuta}>
                {/* Información del Conductor V1 + V2 */}
                <View style={styles.encabezadoRuta}>
                  <View style={styles.infoConductor}>
                    <View style={styles.avatarConductor}>
                      <User size={16} color="#FFFFFF" />
                    </View>
                    <View>
                      <Text style={styles.nombreConductor}>{ruta.conductor}</Text>
                      <Text style={styles.infoVehiculo}>
                        {ruta.modeloCarro} • {ruta.colorCarro} • {ruta.placa}
                      </Text>
                      {/* WhatsApp V2 */}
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

                {/* Detalles de la Ruta Mejorados */}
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
                    <Text style={styles.textoDetalle}>{ruta.asientosDisponibles} asientos disponibles</Text>
                  </View>
                  
                  <View style={styles.filaDetalle}>
                    <DollarSign size={16} color="#00B0FF" />
                    <Text style={styles.textoDetalle}>{ruta.precio} por persona</Text>
                    {ruta.distanciaTexto && (
                      <Text style={styles.textoInfoRuta}>• {ruta.distanciaTexto}</Text>
                    )}
                  </View>
                </View>

                {/* Mapa Interactivo V2 */}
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

                {/* Botones de Acción V1 + V2 */}
                <View style={styles.contenedorBotones}>
                  <TouchableOpacity 
                    style={styles.botonSecundario}
                    onPress={() => abrirNavegacionExterna(ruta)}
                  >
                    <Navigation size={16} color="#00B0FF" />
                    <Text style={styles.textoBotonSecundario}>Abrir en Maps</Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity 
                    style={styles.botonReservar}
                    onPress={manejarReservar}
                  >
                    <Text style={styles.textoBotonReservar}>Reservar Viaje</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </ScrollView>
        )}

        {/* Pestaña Perfil V1 + V2 */}
        {pestañaActiva === 'perfil' && (
          <ScrollView style={styles.contenidoPerfil} showsVerticalScrollIndicator={false}>
            <Text style={styles.tituloSeccion}>Mi Perfil</Text>
            
            <View style={styles.tarjetaPerfil}>
              <View style={styles.avatar}>
                <User size={40} color="#FFFFFF" />
              </View>
              
              {/* ✅ CORREGIDO: Usar estado local usuarioActual */}
              <Text style={styles.nombreUsuario}>
                {usuarioActual?.email || 'Usuario PUCE'}
              </Text>
              <Text style={styles.correoUsuario}>
                {usuarioActual?.email}
              </Text>

              {/* ✅ Badge Conductor V1 */}
              {conductorRegistrado && (
                <View style={styles.badgeConductor}>
                  <Car size={16} color="#FFFFFF" />
                  <Text style={styles.textoBadge}>Conductor Verificado</Text>
                </View>
              )}
            </View>

            {/* Stats V1 */}
            <View style={styles.statsContainer}>
              <View style={styles.stat}>
                <Text style={styles.statNumero}>0</Text>
                <Text style={styles.statLabel}>Viajes</Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.statNumero}>5.0</Text>
                <Text style={styles.statLabel}>Rating</Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.statNumero}>100%</Text>
                <Text style={styles.statLabel}>Éxito</Text>
              </View>
            </View>

            {/* ✅ Botón Cerrar Sesión V1 */}
            <TouchableOpacity 
              style={styles.botonCerrarSesion}
              onPress={manejarCerrarSesion}
            >
              <LogOut size={20} color="#FF5252" />
              <Text style={styles.textoBotonCerrarSesion}>Cerrar Sesión</Text>
            </TouchableOpacity>
          </ScrollView>
        )}

        {/* Pestaña Conductor V1 + V2 */}
        {pestañaActiva === 'conductor' && (
          <ScrollView showsVerticalScrollIndicator={false}>
            {!conductorRegistrado ? (
              // ✅ No Conductor V1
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
              // ✅ Conductor Registrado V1 + V2
              <View>
                <View style={styles.tarjetaPerfilConductor}>
                  <View style={styles.encabezadoPerfilConductor}>
                    <View style={styles.avatarConductorGrande}>
                      <Car size={32} color="#FFFFFF" />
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
                          <Text style={styles.rutaTitulo}>{ruta.origen} → {ruta.destino}</Text>
                          <Text style={styles.rutaHora}>{ruta.horaSalida}</Text>
                        </View>
                        <View style={styles.estadoRuta}>
                          <View style={styles.badgeActivo} />
                          <Text style={styles.textoEstado}>Activa</Text>
                        </View>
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
      </View>

      {/* Menú Inferior V1 + V2 */}
      <View style={styles.menuInferior}>
        <TouchableOpacity 
          style={[styles.botonMenu, pestañaActiva === 'rutas' && styles.botonMenuActivo]}
          onPress={() => setPestañaActiva('rutas')}
        >
          <MapPin size={24} color={pestañaActiva === 'rutas' ? '#00B0FF' : '#6B7280'} />
          <Text style={[styles.textoMenu, pestañaActiva === 'rutas' && styles.textoMenuActivo]}>
            Rutas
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

      {/* Modal de Mapa Completo V2 */}
      <Modal visible={mostrarModalMapa} transparent={true} animationType="slide">
        <View style={styles.overlayModal}>
          <Animated.View style={[styles.modalMapa, { transform: [{ scale: animacionModal }] }]}>
            <View style={styles.encabezadoModalMapa}>
              <View style={styles.infoRutaModal}>
                <Text style={styles.tituloModalMapa}>
                  {rutaSeleccionada?.origen} → {rutaSeleccionada?.destino}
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

      {/* Modal de Reserva V1 + V2 */}
      <Modal visible={mostrarModalReserva} transparent={true} animationType="fade">
        <View style={styles.overlayModal}>
          <Animated.View style={[styles.modalElegante, { transform: [{ scale: animacionModal }] }]}>
            <TouchableOpacity style={styles.botonCerrarModal} onPress={cerrarModal}>
              <X size={20} color="#6B7280" />
            </TouchableOpacity>
            <View style={styles.contenedorIconoModal}>
              <MapPin size={32} color="#00B0FF" />
            </View>
            <Text style={styles.tituloModal}>¡Próximamente!</Text>
            <Text style={styles.mensajeModal}>Muy pronto podrás realizar tus reservas</Text>
            <Text style={styles.descripcionModal}>
              Estamos trabajando para que puedas reservar tus viajes de forma fácil y segura.
            </Text>
            <TouchableOpacity style={styles.botonPrincipalModal} onPress={cerrarModal}>
              <Text style={styles.textoBotonEntendido}>Entendido</Text>
            </TouchableOpacity>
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

      {/* Modal de Cerrar Sesión V1 + V2 */}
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

// ✅ ESTILOS CORREGIDOS - SIN DUPLICACIONES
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
  menuInferior: {
    flexDirection: 'row',
    backgroundColor: 'rgba(17, 25, 40, 0.95)',
    paddingVertical: 12,
    paddingHorizontal: 20,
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
    fontSize: 12,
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
});