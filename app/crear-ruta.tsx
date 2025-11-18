import DateTimePicker from '@react-native-community/datetimepicker';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { ArrowLeft, Calendar, Car, Clock, Locate, MapPin, Navigation, Repeat2, Save, Search, X } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Animated,
    Dimensions,
    Easing,
    Keyboard,
    Modal,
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

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

// Servicio mejorado para rutas y búsqueda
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
}

const NavService = NavigationService.getInstance();

export default function PantallaCrearRuta() {
  const router = useRouter();
  const mapRef = useRef<MapView>(null);
  const panelAnim = useRef(new Animated.Value(0)).current;
  
  const [origen, setOrigen] = useState<any>(null);
  const [destino, setDestino] = useState<any>(null);
  const [fechaHoraSalida, setFechaHoraSalida] = useState(new Date());
  const [mostrarTimePicker, setMostrarTimePicker] = useState(false);
  const [asientos, setAsientos] = useState('4');
  const [precio, setPrecio] = useState('2.50');
  const [notas, setNotas] = useState('');
  const [mostrarBuscador, setMostrarBuscador] = useState(false);
  const [tipoBuscador, setTipoBuscador] = useState<'origen' | 'destino'>('origen');
  const [textoBusqueda, setTextoBusqueda] = useState('');
  const [rutaCoordenadas, setRutaCoordenadas] = useState<any[]>([]);
  const [distancia, setDistancia] = useState(0);
  const [duracion, setDuracion] = useState(0);
  const [cargandoRuta, setCargandoRuta] = useState(false);
  const [panelExpandido, setPanelExpandido] = useState(false);
  const [ubicacionActual, setUbicacionActual] = useState<any>(null);
  const [cargandoUbicacion, setCargandoUbicacion] = useState(false);
  const [resultadosBusqueda, setResultadosBusqueda] = useState<any[]>([]);
  const [buscandoLugares, setBuscandoLugares] = useState(false);

  // Nuevos estados para manejo del teclado
  const [contenidoDesplazado] = useState(new Animated.Value(0));
  const [tecladoVisible, setTecladoVisible] = useState(false);

  useEffect(() => {
    obtenerUbicacionActual();
    animarPanelEntrada();
    
    // Configurar listeners del teclado
    const keyboardDidShow = Keyboard.addListener('keyboardDidShow', (e) => {
      setTecladoVisible(true);
      const keyboardHeight = e.endCoordinates.height;
      
      // Calcular desplazamiento basado en la altura del teclado
      const desplazamiento = Platform.OS === 'ios' ? 
        -Math.min(keyboardHeight * 0.4, 150) : 
        -Math.min(keyboardHeight * 0.3, 120);
      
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
      Alert.alert('Error', 'No se pudo obtener la ubicación actual');
    } finally {
      setCargandoUbicacion(false);
    }
  };

  const usarUbicacionActual = () => {
    if (!ubicacionActual) return;

    const lugarUbicacionActual = {
      id: 'ubicacion-actual',
      nombre: 'Mi ubicación actual',
      direccion: 'Ubicación en tiempo real',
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
  };

  const animarPanelEntrada = () => {
    Animated.spring(panelAnim, {
      toValue: 1,
      tension: 50,
      friction: 7,
      useNativeDriver: true,
    }).start();
  };

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      if (textoBusqueda.length > 2) {
        buscarLugares();
      } else {
        setResultadosBusqueda([]);
      }
    }, 500);

    return () => clearTimeout(delayDebounceFn);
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

  useEffect(() => {
    if (origen && destino) {
      calcularRuta();
    }
  }, [origen, destino]);

  const calcularRuta = async () => {
    if (!origen || !destino) return;
    
    setCargandoRuta(true);
    try {
      const resultado = await NavService.obtenerRuta(origen.coordenadas, destino.coordenadas);
      
      setRutaCoordenadas(resultado.coordinates);
      setDistancia(resultado.distance);
      setDuracion(resultado.duration);

      setTimeout(() => {
        if (mapRef.current && resultado.coordinates.length > 0) {
          mapRef.current.fitToCoordinates(resultado.coordinates, {
            edgePadding: { 
              top: 100, 
              right: 50, 
              bottom: panelExpandido ? 400 : 200, 
              left: 50 
            },
            animated: true,
          });
        }
      }, 1000);
    } catch (error) {
      console.error('Error calculando ruta:', error);
      Alert.alert('Información', 'Se está usando una ruta estimada. La ruta real puede variar.');
    } finally {
      setCargandoRuta(false);
    }
  };

  const abrirBuscador = (tipo: 'origen' | 'destino') => {
    setTipoBuscador(tipo);
    setMostrarBuscador(true);
    setTextoBusqueda('');
    setResultadosBusqueda([]);
  };

  const seleccionarLugar = (lugar: any) => {
    if (tipoBuscador === 'origen') {
      setOrigen(lugar);
    } else {
      setDestino(lugar);
    }
    setMostrarBuscador(false);
  };

  const manejarCambioHora = (event: any, fechaSeleccionada?: Date) => {
    setMostrarTimePicker(Platform.OS === 'ios');
    if (fechaSeleccionada) {
      setFechaHoraSalida(fechaSeleccionada);
    }
  };

  const formatarHora = (fecha: Date) => {
    return fecha.toLocaleTimeString('es-ES', { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: false 
    });
  };

  const formatarDistancia = (metros: number) => {
    if (metros < 1000) {
      return `${Math.round(metros)} m`;
    }
    return `${(metros / 1000).toFixed(1)} km`;
  };

  const formatarDuracion = (segundos: number) => {
    const minutos = Math.round(segundos / 60);
    if (minutos < 60) {
      return `${minutos} min`;
    }
    const horas = Math.floor(minutos / 60);
    const minsRestantes = minutos % 60;
    return minsRestantes > 0 ? `${horas}h ${minsRestantes}min` : `${horas}h`;
  };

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

  const crearRuta = () => {
    const errores = validarFormulario();
    
    if (errores.length > 0) {
      Alert.alert(
        'Error en el formulario',
        errores.join('\n'),
        [{ text: 'Entendido' }]
      );
      return;
    }

    const nuevaRuta = {
      origen,
      destino,
      fechaHoraSalida: fechaHoraSalida.toISOString(),
      asientos: parseInt(asientos),
      precio: parseFloat(precio),
      notas,
      rutaCoordenadas,
      distancia,
      duracion,
      fechaCreacion: new Date().toISOString()
    };

    console.log('Ruta creada:', nuevaRuta);
    
    Alert.alert(
      '¡Ruta Creada!',
      `Tu ruta de ${origen.nombre} a ${destino.nombre} ha sido publicada.\n\nDistancia: ${formatarDistancia(distancia)}\nDuración: ${formatarDuracion(duracion)}`,
      [
        {
          text: 'Continuar',
          onPress: () => router.back()
        }
      ]
    );
  };

  const togglePanel = () => {
    // Cerrar teclado al tocar el panel
    Keyboard.dismiss();
    setPanelExpandido(!panelExpandido);
  };

  const intercambiarOrigenDestino = () => {
    const temp = origen;
    setOrigen(destino);
    setDestino(temp);
  };

  // Función para manejar el focus de los inputs
  const manejarFocusInput = () => {
    // Asegurar que el panel esté expandido cuando se toca un input
    if (!panelExpandido) {
      setPanelExpandido(true);
    }
    
    // Ajustar el mapa para dar más espacio
    setTimeout(() => {
      if (mapRef.current && rutaCoordenadas.length > 0) {
        mapRef.current.fitToCoordinates(rutaCoordenadas, {
          edgePadding: { 
            top: 100, 
            right: 50, 
            bottom: 350, // Más espacio para el teclado
            left: 50 
          },
          animated: true,
        });
      }
    }, 100);
  };

  return (
    <View style={styles.contenedor}>
      <StatusBar backgroundColor="#0A1429" barStyle="light-content" />
      
      {/* Fondo con gradiente */}
      <View style={styles.fondoGradiente}>
        <View style={styles.particula1} />
        <View style={styles.particula2} />
        <View style={styles.particula3} />
      </View>
      
      {/* Header Elegante */}
      <View style={styles.encabezado}>
        <TouchableOpacity 
          style={styles.botonVolver}
          onPress={() => router.back()}
        >
          <ArrowLeft size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.tituloContainer}>
          <Text style={styles.tituloEncabezado}>Crear Nueva Ruta</Text>
          <Text style={styles.subtituloEncabezado}>
            { 'Configura tu ruta'}
          </Text>
        </View>
        <View style={styles.espacioVacio} />
      </View>

      {/* Mapa Principal */}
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
          zoomEnabled={true}
          scrollEnabled={true}
          rotateEnabled={true}
        >
          {/* Origen Marker */}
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
          
          {/* Destino Marker */}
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
          
          {/* Ruta */}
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

        {/* Botón de ubicación actual */}
        <TouchableOpacity 
          style={styles.botonUbicacion}
          onPress={obtenerUbicacionActual}
          disabled={cargandoUbicacion}
        >
          {cargandoUbicacion ? (
            <ActivityIndicator size="small" color="#00B0FF" />
          ) : (
            <Locate size={20} color="#00B0FF" />
          )}
        </TouchableOpacity>

        {/* Panel de Control con manejo completo de teclado */}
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
                },
                { translateY: contenidoDesplazado }
              ],
              height: panelExpandido ? (tecladoVisible ? 500 : 450) : 320,
            }
          ]}
        >
          {/* Header del Panel */}
          <TouchableOpacity style={styles.panelHeader} onPress={togglePanel}>
            <View style={styles.handle} />
            <Text style={styles.panelTitle}>
              {panelExpandido ? 'Presiona para ocultar' : 'Presiona para ver detalles'}
            </Text>
          </TouchableOpacity>

          {/* Contenido del Panel */}
          <ScrollView 
            style={styles.panelContent}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ 
              paddingBottom: tecladoVisible ? 40 : 20,
              minHeight: panelExpandido ? 400 : 280
            }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
          >
            {/* Selector de Puntos */}
            <View style={styles.seccion}>
              <Text style={styles.seccionTitulo}>¿A dónde quieres ir?</Text>
              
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

              {/* Botón para intercambiar */}
              {origen && destino && (
                <TouchableOpacity 
                  style={styles.botonIntercambiar}
                  onPress={intercambiarOrigenDestino}
                >
                  <Repeat2 size={16} color="#FFFFFF" />
                </TouchableOpacity>
              )}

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
            </View>

            {/* Información de Ruta */}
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

            {/* Formulario de Detalles */}
            <View style={styles.seccion}>
              <Text style={styles.seccionTitulo}>Detalles del Viaje</Text>
              
              <View style={styles.gridInputs}>
                <View style={styles.contenedorInput}>
                  <Text style={styles.etiquetaInput}>Hora</Text>
                  <TouchableOpacity 
                    style={styles.input}
                    onPress={() => {
                      setMostrarTimePicker(true);
                      Keyboard.dismiss();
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
                    placeholder="4"
                    placeholderTextColor="#6B7280"
                    value={asientos}
                    onChangeText={setAsientos}
                    keyboardType="numeric"
                    maxLength={1}
                    onFocus={manejarFocusInput}
                  />
                </View>

                <View style={styles.contenedorInput}>
                  <Text style={styles.etiquetaInput}>Precio c/u ($)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="2.50"
                    placeholderTextColor="#6B7280"
                    value={precio}
                    onChangeText={setPrecio}
                    keyboardType="decimal-pad"
                    onFocus={manejarFocusInput}
                  />
                </View>
              </View>
            </View>

            {/* Botón Crear */}
            <TouchableOpacity 
              style={[
                styles.botonCrear,
                (!origen || !destino || cargandoRuta) && styles.botonCrearDeshabilitado
              ]}
              onPress={crearRuta}
              disabled={!origen || !destino || cargandoRuta}
            >
              {cargandoRuta ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Save size={20} color="#FFFFFF" />
              )}
              <Text style={styles.textoBotonCrear}>
                {cargandoRuta ? 'Calculando...' : 'Publicar Ruta'}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </Animated.View>
      </View>

      {/* Time Picker */}
      {mostrarTimePicker && (
        <DateTimePicker
          value={fechaHoraSalida}
          mode="time"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={manejarCambioHora}
          style={styles.timePicker}
        />
      )}

      {/* Modal de Búsqueda Mejorado */}
      <Modal
        visible={mostrarBuscador}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <View style={styles.modalBuscador}>
          <View style={styles.encabezadoModal}>
            <TouchableOpacity 
              style={styles.botonCerrarModal}
              onPress={() => setMostrarBuscador(false)}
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
                placeholder="Buscar dirección o lugar en Quito..."
                placeholderTextColor="#6B7280"
                value={textoBusqueda}
                onChangeText={setTextoBusqueda}
                autoFocus={true}
                returnKeyType="search"
              />
              {buscandoLugares && (
                <ActivityIndicator size="small" color="#00B0FF" />
              )}
            </View>
          </View>

          {/* Botón de ubicación actual */}
          <TouchableOpacity 
            style={styles.botonUbicacionActual}
            onPress={usarUbicacionActual}
          >
            <Locate size={20} color="#00B0FF" />
            <Text style={styles.textoUbicacionActual}>Usar mi ubicación actual</Text>
          </TouchableOpacity>

          <ScrollView style={styles.listaResultados}>
            {resultadosBusqueda.map((lugar) => (
              <TouchableOpacity
                key={lugar.id}
                style={styles.itemLugar}
                onPress={() => seleccionarLugar(lugar)}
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
  },
  espacioVacio: {
    width: 40,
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
    minHeight: 340,
    backdropFilter: 'blur(20px)',
  },
  panelHeader: {
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: '#6B7280',
    borderRadius: 2,
    marginBottom: 8,
  },
  panelTitle: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
    letterSpacing: 0.3,
  },
  panelContent: {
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
  botonPunto: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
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
  botonCrear: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#00B0FF',
    padding: 20,
    borderRadius: 16,
    marginTop: 10,
    gap: 12,
    shadowColor: '#00B0FF',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  botonCrearDeshabilitado: {
    backgroundColor: 'rgba(107, 114, 128, 0.6)',
    opacity: 0.6,
  },
  textoBotonCrear: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
    letterSpacing: 0.5,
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
});