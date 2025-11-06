import { useRouter } from 'expo-router';
import {
  AlertTriangle,
  Car,
  Clock,
  DollarSign,
  LogOut,
  MapPin,
  Plus,
  Search,
  User,
  Users,
  X
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  Animated,
  Image, Linking, Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { Almacenamiento } from '../utils/almacenamiento';

  export default function PantallaPrincipal() {
    const router = useRouter();
    const [pestañaActiva, setPestañaActiva] = useState<'rutas' | 'perfil' | 'conductor'>('rutas');
    const [conductorRegistrado, setConductorRegistrado] = useState(false);
    const [infoConductor, setInfoConductor] = useState<any>(null);
    const [mostrarModalReserva, setMostrarModalReserva] = useState(false);
    const [mostrarModalRuta, setMostrarModalRuta] = useState(false);
    const [mostrarModalCerrarSesion, setMostrarModalCerrarSesion] = useState(false);
    const [busqueda, setBusqueda] = useState('');
    const [rutasDisponibles, setRutasDisponibles] = useState<any[]>([]);
    const [animacionModal] = useState(new Animated.Value(0));
    const [mostrarBannerConductor, setMostrarBannerConductor] = useState(true);
    

    // Datos quemados de ejemplo con nombres completos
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
        enlaceMapa: 'https://maps.app.goo.gl/TR3MWjD6wtXNf1JB9',
        // IMAGEN DEL MAPA REAL - usa este enlace
        imagenMapa: 'https://maps.googleapis.com/maps/api/staticmap?size=600x300&markers=color:blue|label:O|-0.2200,-78.5120&markers=color:red|label:D|-0.2000,-78.4800&path=color:0x00B0FF|weight:6|-0.2200,-78.5120|-0.2000,-78.4800&key=AIzaSyC9LILv_2zqVUO-wMk4S2d6e6Y6qXv9J9Q'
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
        imagenMapa: 'https://maps.googleapis.com/maps/api/staticmap?size=300x150&path=color:0x00B0FF|weight:5|Quitumbe|PUCE&key=demo'
      },
      {
        id: 3,
        conductor: 'María Fernanda García Ruiz',
        modeloCarro: 'Kia Rio 2021',
        colorCarro: 'Rojo',
        placa: 'GHI-9012',
        origen: 'Carcelén',
        destino: 'Campus PUCE',
        horaSalida: '07:15 AM',
        asientosDisponibles: 4,
        precio: '$2.75',
        rating: 4.7,
        imagenMapa: 'https://maps.googleapis.com/maps/api/staticmap?size=300x150&path=color:0x00B0FF|weight:5|Carcelén|PUCE&key=demo'
      }
    ];

    
    useEffect(() => {
      // Ocultar el banner después de 5 segundos
      const timer = setTimeout(() => {
        setMostrarBannerConductor(false);
      }, 5000);

      return () => clearTimeout(timer);
    }, []);
    useEffect(() => {
      cargarDatosUsuario();
      setRutasDisponibles(rutasEjemplo);
    }, []);

    const cargarDatosUsuario = async () => {
      const usuario = await Almacenamiento.obtenerUsuarioActual();
      if (!usuario) return;

      const conductor = await Almacenamiento.obtenerConductor();

      console.log('Usuario actual:', usuario.email);
      console.log('Conductor obtenido:', conductor);

      if (conductor) {
        setConductorRegistrado(true);
        setInfoConductor(conductor);
      } else {
        setConductorRegistrado(false);
        setInfoConductor(null);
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

    const manejarReservar = () => {
      setMostrarModalReserva(true);
      animarModal();
    };

    const manejarCrearRuta = () => {
      setMostrarModalRuta(true);
      animarModal();
    };

    const manejarCerrarSesion = () => {
      setMostrarModalCerrarSesion(true);
      animarModal();
    };

    const cerrarSesion = () => {
      Almacenamiento.cerrarSesion();
      setMostrarModalCerrarSesion(false);
      setConductorRegistrado(false); // ✅ Resetear estado
      setInfoConductor(null); // ✅ Resetear estado
      router.replace('/login');
    };

    const cerrarModal = () => {
      setMostrarModalReserva(false);
      setMostrarModalRuta(false);
      setMostrarModalCerrarSesion(false);
    };

    const filtrarRutas = () => {
      if (!busqueda.trim()) {
        return rutasEjemplo;
      }
      return rutasEjemplo.filter(ruta => 
        ruta.origen.toLowerCase().includes(busqueda.toLowerCase()) ||
        ruta.destino.toLowerCase().includes(busqueda.toLowerCase())
      );
    };

    // Función para obtener el nombre completo del conductor
    const obtenerNombreCompletoConductor = () => {
      if (infoConductor) {
        return `${infoConductor.nombre}`;
      }
      return 'Nombre no disponible';
    };

    const rutasFiltradas = filtrarRutas();

    return (
      <View style={styles.contenedor}>
        {/* Banner Elegante de Conductor */}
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

        {/* Encabezado Principal */}
        <View style={styles.encabezado}>
          <Image 
            source={require('../assets/images/logopucecar.png')}
            style={styles.logo}
            resizeMode="contain"
          />
          <Text style={styles.textoSubtitulo}>Viajes compartidos seguros</Text>
        </View>

        {/* Buscador */}
        {pestañaActiva === 'rutas' && (
          <View style={styles.contenedorBuscador}>
            <Search size={20} color="#90A4AE" style={styles.iconoBuscar} />
            <TextInput
              style={styles.inputBuscar}
              placeholder="Buscar por origen o destino..."
              placeholderTextColor="#90A4AE"
              value={busqueda}
              onChangeText={setBusqueda}
            />
          </View>
        )}

        {/* Contenido Principal */}
        <View style={styles.contenido}>
          {pestañaActiva === 'rutas' && (
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.tituloSeccion}>Rutas Disponibles</Text>
              
              {rutasFiltradas.map((ruta) => (
                <View key={ruta.id} style={styles.tarjetaRuta}>
                  {/* Información del Conductor */}
                  <View style={styles.encabezadoRuta}>
                    <View style={styles.infoConductor}>
                      <User size={20} color="#00B0FF" />
                      <View>
                        <Text style={styles.nombreConductor}>{ruta.conductor}</Text>
                        <Text style={styles.infoVehiculo}>
                          {ruta.modeloCarro} • {ruta.colorCarro} • {ruta.placa}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.ratingContainer}>
                      <Text style={styles.rating}>{ruta.rating} ★</Text>
                    </View>
                  </View>

                  {/* Ruta */}
                  <View style={styles.rutaContainer}>
                    <View style={styles.puntoRuta}>
                      <View style={styles.circuloOrigen} />
                      <Text style={styles.textoRuta}>{ruta.origen}</Text>
                    </View>
                    <View style={styles.lineaRuta} />
                    <View style={styles.puntoRuta}>
                      <View style={styles.circuloDestino} />
                      <Text style={styles.textoRuta}>{ruta.destino}</Text>
                    </View>
                  </View>

                  {/* Detalles de la Ruta */}
                  <View style={styles.detallesRuta}>
                    <View style={styles.filaDetalle}>
                      <Clock size={16} color="#00B0FF" />
                      <Text style={styles.textoDetalle}>{ruta.horaSalida}</Text>
                    </View>
                    
                    <View style={styles.filaDetalle}>
                      <Users size={16} color="#00B0FF" />
                      <Text style={styles.textoDetalle}>{ruta.asientosDisponibles} asientos disponibles</Text>
                    </View>
                    
                    <View style={styles.filaDetalle}>
                      <DollarSign size={16} color="#00B0FF" />
                      <Text style={styles.textoDetalle}>{ruta.precio} por persona</Text>
                    </View>
                  </View>

                  {/* Mapa Clickeable - Versión Simple */}
                  <TouchableOpacity 
                    style={styles.contenedorMapa}
                    onPress={() => Linking.openURL('https://maps.app.goo.gl/TR3MWjD6wtXNf1JB9')}
                  >
                    <Image 
                      source={{ 
                        uri: 'https://img.freepik.com/vector-premium/mapa-gps-pin-direccion_184220-474.jpg'
                      }}
                      style={styles.mapaReal}
                      resizeMode="cover"
                    />
                    <View style={styles.overlayMapa}>
                      <MapPin size={20} color="#FFFFFF" />
                      <Text style={styles.textoOverlayMapa}>Centro Histórico → Campus PUCE</Text>
                    </View>
                  </TouchableOpacity>


                  {/* Botón Reservar */}
                  <TouchableOpacity 
                    style={styles.botonReservar}
                    onPress={manejarReservar}
                  >
                    <Text style={styles.textoBotonReservar}>Reservar Viaje</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          )}

          {pestañaActiva === 'perfil' && (
            <ScrollView style={styles.contenidoPerfil} showsVerticalScrollIndicator={false}>
              <Text style={styles.tituloSeccion}>Mi Perfil</Text>
              
              <View style={styles.tarjetaPerfil}>
                <View style={styles.avatar}>
                  <User size={40} color="#FFFFFF" />
                </View>
                
                <Text style={styles.nombreUsuario}>
                  {Almacenamiento.obtenerUsuarioActual()?.email || 'Usuario PUCE'}
                </Text>
                <Text style={styles.correoUsuario}>
                  {Almacenamiento.obtenerUsuarioActual()?.email}
                </Text>

                {conductorRegistrado && (
                  <View style={styles.badgeConductor}>
                    <Car size={16} color="#FFFFFF" />
                    <Text style={styles.textoBadge}>Conductor Verificado</Text>
                  </View>
                )}
              </View>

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

              {/* Botón Cerrar Sesión */}
              <TouchableOpacity 
                style={styles.botonCerrarSesion}
                onPress={manejarCerrarSesion}
              >
                <LogOut size={20} color="#FF5252" />
                <Text style={styles.textoBotonCerrarSesion}>Cerrar Sesión</Text>
              </TouchableOpacity>
            </ScrollView>
          )}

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
                  <View style={styles.tarjetaInfoConductor}>
                    <Text style={styles.tituloInfoConductor}>Mi Perfil de Conductor</Text>
                    
                    <View style={styles.filaInfo}>
                      <User size={20} color="#90A4AE" />
                      <Text style={styles.textoInfo}>{infoConductor?.nombres} {infoConductor?.apellidos}</Text>
                    </View>

                    <View style={styles.filaInfo}>
                      <Car size={20} color="#90A4AE" />
                      <Text style={styles.textoInfo}>{infoConductor?.marca_auto}</Text>
                    </View>

                    <View style={styles.filaInfo}>
                      <Text style={styles.etiquetaInfo}>Color del auto:</Text>
                      <Text style={styles.textoInfo}>{infoConductor?.color_auto}</Text>
                    </View>

                    <View style={styles.filaInfo}>
                      <Text style={styles.etiquetaInfo}>Placa:</Text>
                      <Text style={styles.textoInfo}>{infoConductor?.placa}</Text>
                    </View>

                    <View style={styles.filaInfo}>
                      <Text style={styles.etiquetaInfo}>Teléfono:</Text>
                      <Text style={styles.textoInfo}>
                        {infoConductor?.telefono?.replace('593 ', '')}
                      </Text>
                    </View>
                  </View>

                  <TouchableOpacity 
                    style={styles.botonCrearRuta}
                    onPress={manejarCrearRuta}
                  >
                    <Plus size={24} color="#ffffffff" />
                    <Text style={styles.textoBotonCrearRuta}>Crear Nueva Ruta</Text>
                  </TouchableOpacity>

                  <Text style={styles.tituloSeccion}>Mis Rutas Activas</Text>
                  <View style={styles.tarjetaVacia}>
                    <MapPin size={48} color="#90A4AE" />
                    <Text style={styles.textoTarjetaVacia}>No tienes rutas activas</Text>
                    <Text style={styles.subtextoTarjetaVacia}>
                      Proximamente podrás crear tus rutas
                    </Text>
                  </View>
                </View>
              )}
            </ScrollView>
          )}
        </View>

        {/* Menú Inferior */}
        <View style={styles.menuInferior}>
          <TouchableOpacity 
            style={[styles.botonMenu, pestañaActiva === 'rutas' && styles.botonMenuActivo]}
            onPress={() => setPestañaActiva('rutas')}
          >
            <MapPin size={24} color={pestañaActiva === 'rutas' ? '#00B0FF' : '#90A4AE'} />
            <Text style={[styles.textoMenu, pestañaActiva === 'rutas' && styles.textoMenuActivo]}>
              Rutas
            </Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.botonMenu, pestañaActiva === 'perfil' && styles.botonMenuActivo]}
            onPress={() => setPestañaActiva('perfil')}
          >
            <User size={24} color={pestañaActiva === 'perfil' ? '#00B0FF' : '#90A4AE'} />
            <Text style={[styles.textoMenu, pestañaActiva === 'perfil' && styles.textoMenuActivo]}>
              Mi Perfil
            </Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.botonMenu, pestañaActiva === 'conductor' && styles.botonMenuActivo]}
            onPress={() => setPestañaActiva('conductor')}
          >
            <Car size={24} color={pestañaActiva === 'conductor' ? '#00B0FF' : '#90A4AE'} />
            <Text style={[styles.textoMenu, pestañaActiva === 'conductor' && styles.textoMenuActivo]}>
              Perfil Conductor
            </Text>
          </TouchableOpacity>
        </View>

        {/* Modal de Reserva */}
        <Modal
          visible={mostrarModalReserva}
          transparent={true}
          animationType="fade"
        >
          <View style={styles.overlayModal}>
            <Animated.View 
              style={[
                styles.modalElegante,
                {
                  transform: [{ scale: animacionModal }]
                }
              ]}
            >
              <TouchableOpacity 
                style={styles.botonCerrarModal}
                onPress={cerrarModal}
              >
                <X size={24} color="#90A4AE" />
              </TouchableOpacity>

              <View style={styles.contenedorIconoModal}>
                <MapPin size={48} color="#00B0FF" />
              </View>

              <Text style={styles.tituloModal}>¡Próximamente!</Text>
              
              <Text style={styles.mensajeModal}>
                Muy pronto podrás realizar tus reservas
              </Text>

              <Text style={styles.descripcionModal}>
                Estamos trabajando para que puedas reservar tus viajes de forma fácil y segura.
              </Text>

              <TouchableOpacity 
                style={styles.botonPrincipalModal}
                onPress={cerrarModal}
              >
                <Text style={styles.textoBotonEntendido}>Entendido</Text>
              </TouchableOpacity>
            </Animated.View>
          </View>
        </Modal>

        {/* Modal de Crear Ruta */}
        <Modal
          visible={mostrarModalRuta}
          transparent={true}
          animationType="fade"
        >
          <View style={styles.overlayModal}>
            <Animated.View 
              style={[
                styles.modalElegante,
                {
                  transform: [{ scale: animacionModal }]
                }
              ]}
            >
              <TouchableOpacity 
                style={styles.botonCerrarModal}
                onPress={cerrarModal}
              >
                <X size={24} color="#90A4AE" />
              </TouchableOpacity>

              <View style={styles.contenedorIconoModal}>
                <Plus size={48} color="#00B0FF" />
              </View>

              <Text style={styles.tituloModal}>Crear Ruta</Text>
              
              <Text style={styles.mensajeModal}>
                Próximamente podrás crear tus rutas
              </Text>

              <Text style={styles.descripcionModal}>
                Estamos desarrollando la funcionalidad para que puedas publicar tus rutas y horarios.
              </Text>

              <TouchableOpacity 
                style={styles.botonPrincipalModal}
                onPress={cerrarModal}
              >
                <Text style={styles.textoBotonEntendido}>Entendido</Text>
              </TouchableOpacity>
            </Animated.View>
          </View>
        </Modal>

        {/* Modal de Cerrar Sesión */}
        <Modal
          visible={mostrarModalCerrarSesion}
          transparent={true}
          animationType="fade"
        >
          <View style={styles.overlayModal}>
            <Animated.View 
              style={[
                styles.modalElegante,
                {
                  transform: [{ scale: animacionModal }]
                }
              ]}
            >
              <TouchableOpacity 
                style={styles.botonCerrarModal}
                onPress={cerrarModal}
              >
                <X size={24} color="#90A4AE" />
              </TouchableOpacity>

              <View style={[styles.contenedorIconoModal, styles.contenedorIconoError]}>
                <AlertTriangle size={32} color="#FF5252" />
              </View>

              <Text style={styles.tituloModal}>Cerrar Sesión</Text>
              
              <Text style={styles.mensajeModal}>
                ¿Estás seguro de que quieres cerrar sesión?
              </Text>

              <Text style={styles.descripcionModal}>
                Volverás a la pantalla de inicio de sesión
              </Text>

              <View style={styles.contenedorBotonesModal}>
                <TouchableOpacity 
                  style={styles.botonSecundarioModal}
                  onPress={cerrarModal}
                >
                  <Text style={styles.textoBotonSecundario}>Cancelar</Text>
                </TouchableOpacity>
                
                <TouchableOpacity 
                  style={styles.botonPrincipalModalCerrarSesion}
                  onPress={cerrarSesion}
                >
                  <Text style={styles.textoBotonEntendido}>Sí, cerrar sesión</Text>
                </TouchableOpacity>
              </View>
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
    // Banner Conductor Elegante
    bannerConductorElegante: {
      backgroundColor: 'rgba(0, 176, 255, 0.1)',
      margin: 18,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: 'rgba(0, 176, 255, 0.3)',
      padding: 16,
      shadowColor: '#00B0FF',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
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
      fontWeight: 'bold',
      color: '#00B0FF',
      marginBottom: 2,
    },
    subtituloBanner: {
      fontSize: 12,
      color: '#90A4AE',
    },
    botonBanner: {
      backgroundColor: '#00B0FF',
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 20,
    },
    textoBotonBanner: {
      color: '#000000',
      fontSize: 12,
      fontWeight: 'bold',
    },
    // Encabezado
    encabezado: {
      alignItems: 'center',
      paddingTop: 20,
      paddingBottom: 5,
      backgroundColor: '#1A1A1A',
    },
    logo: {
      width: 150,
      height: 150,
      marginBottom: -20,
    },
    textoBienvenida: {
      fontSize: 24,
      fontWeight: 'bold',
      color: '#FFFFFF',
      letterSpacing: 1,
    },
    textoSubtitulo: {
      fontSize: 14,
      color: '#90A4AE',
      marginTop: 4,
    },
    // Buscador
    contenedorBuscador: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#1A1A1A',
      margin: 16,
      paddingHorizontal: 16,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: '#2A2A2A',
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
    // Contenido
    contenido: {
      flex: 1,
      paddingHorizontal: 16,
    },
    contenidoPerfil: {
      flex: 1,
    },
    tituloSeccion: {
      fontSize: 20,
      fontWeight: 'bold',
      color: '#FFFFFF',
      marginBottom: 16,
      marginTop: 8,
    },
    // Tarjetas de Ruta
    tarjetaRuta: {
      backgroundColor: '#1A1A1A',
      borderRadius: 16,
      padding: 16,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: '#2A2A2A',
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
    nombreConductor: {
      fontSize: 16,
      fontWeight: 'bold',
      color: '#FFFFFF',
      marginBottom: 2,
    },
    infoVehiculo: {
      fontSize: 12,
      color: '#90A4AE',
    },
    ratingContainer: {
      backgroundColor: 'rgba(255, 215, 0, 0.1)',
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
    },
    rating: {
      fontSize: 12,
      color: '#FFD700',
      fontWeight: 'bold',
    },
    // Ruta
    rutaContainer: {
      marginBottom: 16,
    },
    puntoRuta: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 4,
    },
    circuloOrigen: {
      width: 12,
      height: 12,
      borderRadius: 6,
      backgroundColor: '#00B0FF',
      marginRight: 12,
    },
    circuloDestino: {
      width: 12,
      height: 12,
      borderRadius: 6,
      backgroundColor: '#FF5252',
      marginRight: 12,
    },
    lineaRuta: {
      width: 2,
      height: 20,
      backgroundColor: '#00B0FF',
      marginLeft: 5,
      marginBottom: 4,
    },
    textoRuta: {
      fontSize: 14,
      color: '#FFFFFF',
      fontWeight: '600',
    },
    // Detalles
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
      color: '#90A4AE',
    },
    // Mapa
    contenedorMapa: {
      marginBottom: 16,
    },
    mapaPlaceholder: {
      height: 100,
      backgroundColor: 'rgba(0, 176, 255, 0.1)',
      borderRadius: 12,
      justifyContent: 'center',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: 'rgba(0, 176, 255, 0.3)',
    },
    textoMapa: {
      fontSize: 12,
      color: '#90A4AE',
      marginTop: 8,
    },
    // Botón Reservar
    botonReservar: {
      backgroundColor: '#00B0FF',
      padding: 14,
      borderRadius: 12,
      alignItems: 'center',
    },
    textoBotonReservar: {
      color: '#ffffffff',
      fontSize: 16,
      fontWeight: 'bold',
    },
    // Perfil
    tarjetaPerfil: {
      backgroundColor: '#1A1A1A',
      borderRadius: 16,
      padding: 24,
      alignItems: 'center',
      marginBottom: 16,
      borderWidth: 1,
      borderColor: '#2A2A2A',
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
      fontWeight: 'bold',
      color: '#FFFFFF',
      marginBottom: 4,
    },
    correoUsuario: {
      fontSize: 14,
      color: '#90A4AE',
      marginBottom: 16,
    },
    badgeConductor: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#00B0FF',
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 20,
      gap: 6,
    },
    textoBadge: {
      color: '#ffffffff',
      fontSize: 12,
      fontWeight: 'bold',
    },
    statsContainer: {
      flexDirection: 'row',
      justifyContent: 'space-around',
      backgroundColor: '#1A1A1A',
      borderRadius: 16,
      padding: 20,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: '#2A2A2A',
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
      color: '#90A4AE',
    },
    // Botón Cerrar Sesión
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
      fontWeight: 'bold',
    },
    // Conductor
    tarjetaRegistroConductor: {
      backgroundColor: '#1A1A1A',
      borderRadius: 16,
      padding: 32,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: '#00B0FF',
      borderStyle: 'dashed',
      marginTop: 30,
    },
    tituloConductor: {
      fontSize: 20,
      fontWeight: 'bold',
      color: '#FFFFFF',
      marginTop: 16,
      marginBottom: 8,
      textAlign: 'center',
    },
    descripcionConductor: {
      fontSize: 14,
      color: '#90A4AE',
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
      color: '#000000',
      fontSize: 16,
      fontWeight: 'bold',
    },
    tarjetaInfoConductor: {
      backgroundColor: '#1A1A1A',
      padding: 20,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: '#2A2A2A',
      marginBottom: 16,
      marginTop: 40,
    },
    tituloInfoConductor: {
      fontSize: 18,
      fontWeight: 'bold',
      color: '#FFFFFF',
      marginBottom: 16,
    },
    filaInfo: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 12,
      gap: 12,
    },
    etiquetaInfo: {
      fontSize: 14,
      color: '#90A4AE',
      width: 80,
    },
    textoInfo: {
      fontSize: 14,
      color: '#FFFFFF',
      flex: 1,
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
      color: '#fffcfcff',
      fontSize: 16,
      fontWeight: 'bold',
    },
    tarjetaVacia: {
      backgroundColor: '#1A1A1A',
      padding: 32,
      borderRadius: 16,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: '#2A2A2A',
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
      color: '#90A4AE',
      textAlign: 'center',
    },
    // Menú Inferior
    menuInferior: {
      flexDirection: 'row',
      backgroundColor: '#1A1A1A',
      paddingVertical: 12,
      paddingHorizontal: 20,
      borderTopWidth: 1,
      borderTopColor: '#2A2A2A',
    },
    botonMenu: {
      flex: 1,
      alignItems: 'center',
      padding: 8,
    },
    botonMenuActivo: {
      // Estilo activo
    },
    textoMenu: {
      fontSize: 12,
      color: '#90A4AE',
      marginTop: 4,
    },
    textoMenuActivo: {
      color: '#00B0FF',
      fontWeight: '600',
    },
    // Modales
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
      borderColor: '#FF5252',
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
      backgroundColor: '#00B0FF',
      padding: 16,
      borderRadius: 12,
      alignItems: 'center',
      flex: 1,
    },
    botonSecundarioModal: {
      backgroundColor: 'rgba(144, 164, 174, 0.1)',
      padding: 16,
      borderRadius: 12,
      alignItems: 'center',
      flex: 1,
      borderWidth: 1,
      borderColor: '#90A4AE',
      justifyContent: 'center',
    },
    textoBotonEntendido: {
      color: '#ffffffff',
      fontSize: 16,
      fontWeight: 'bold',
      textAlign: 'center',
    },

    textoBotonSecundario: {
      color: '#90A4AE',
      fontSize: 16,
      fontWeight: 'bold',
      alignItems: 'center',     
      justifyContent: 'center',
    },

      mapaMejorado: {
    height: 120,
    backgroundColor: '#2A2A2A',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#00B0FF',
    overflow: 'hidden',
  },
  mapaContenido: {
    flex: 1,
    padding: 16,
  },
  rutaLineaContainer: {
    position: 'absolute',
    top: 20,
    left: 20,
    right: 20,
    bottom: 20,
    alignItems: 'center',
  },
  puntoOrigen: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#00B0FF',
    marginBottom: 4,
  },
  puntoDestino: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#FF5252',
    marginTop: 4,
  },
  lineaRutaMapa: {
    width: 3,
    height: 40,
    backgroundColor: '#00B0FF',
    marginVertical: 4,
  },
  mapaOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 176, 255, 0.05)',
  },
  textoMapaMejorado: {
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '600',
    marginTop: 8,
  },
  textoMapaSub: {
    fontSize: 10,
    color: '#90A4AE',
    marginTop: 4,
  },


  mapaReal: {
    height: 150,
    width: '100%',
    borderRadius: 12,
  },
  overlayMapa: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0, 176, 255, 0.9)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
    gap: 8,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
  },
  textoOverlayMapa: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  },

  });