// utils/almacenamiento.ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import { cerrarSesion } from "@/firebase/auth";
import { db, eliminarReservaDB } from "@/firebase/db";
import { dbOps } from "@/firebase/index";
import { 
  get, 
  ref, 
  onValue, 
  remove,
  update,
  getDatabase,
  push,
  set,
  query,
  orderByChild,
  equalTo
} from "firebase/database";
import { 
  guardarReservaDB,
  obtenerReservasPorUsuario, 
  obtenerReservasPorConductorUid,
  obtenerReservasPorRuta,
  actualizarEstadoReserva,
  obtenerNodo,
  obtenerConductorPorUsuarioId
} from "@/firebase/db";

// Funciones de formateo para distancias y duraciones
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

// Interfaces para tipar datos
export interface Usuario {
  uid?: string;
  nombre: string;
  apellido: string;
  email: string;
  password?: string;
  telefono?: string;
  fotoPerfil?: string;
  esConductor?: boolean;
  rol?: string;
}

interface Conductor {
  id?: string;
  usuario_id: string;
  nombres: string;
  apellidos: string;
  marca_auto: string;
  color_auto: string;
  placa: string;
  telefono: string;
  asientos_disponibles: number;
  rating?: number;
  viajes_completados?: number;
  fecha_creacion?: string;
  autocamico?: string;
}

export interface Ruta {
  id?: string;
  conductor_id: string;
  origen: string;
  destino: string;
  hora_salida: string;
  precio: number;
  activo?: boolean;
  fecha_creacion?: string;
  conductor: string;
  modeloCarro: string;
  colorCarro: string;
  placa: string;
  telefono: string;
  rating: number;
  horaSalida: string;
  asientosDisponibles: number;
  precio_formateado: string;
  coordenadas: {
    origen: { latitude: number; longitude: number };
    destino: { latitude: number; longitude: number };
  };
  ruta?: any[];
  distancia?: number;
  duracion?: number;
  distanciaTexto?: string;
  duracionTexto?: string;
  estado?: string;
  notas?: string;
  origen_detalle?: {
    nombre: string;
    direccion: string;
    coordenadas: { latitude: number; longitude: number };
  };
  destino_detalle?: {
    nombre: string;
    direccion: string;
    coordenadas: { latitude: number; longitude: number };
  };
  fecha_completada?: string;
  fecha_desactivacion?: string;
  motivo_desactivacion?: string;
}

// Agrega esta interfaz después de las otras interfaces
interface Reserva {
  id?: string;
  usuarioUid: string;
  usuarioEmail: string;
  usuarioNombre: string;
  conductorUid: string;
  rutaId: string;
  conductor: string;
  origen: string;
  destino: string;
  horaSalida: string;
  precio: string;
  cantidadAsientos: number;
  modeloCarro: string;
  colorCarro: string;
  placa: string;
  telefonoConductor: string;
  rating: number;
  coordenadas: any;
  estado: 'confirmada' | 'completada' | 'cancelada' | 'expirada';
  fechaCreacion: string;
  fechaCancelacion?: string;
  fechaCompletada?: string;
  motivoCancelacion?: string;
  motivoCompletada?: string;
  creadoEn?: number;
  [key: string]: any;
}

// Extender globalThis con nuestra propiedad
declare global {
  var usuarioActual: Usuario | null;
}

// Inicializamos la propiedad si no existe
if (globalThis.usuarioActual === undefined) {
  globalThis.usuarioActual = null;
}

// Función auxiliar para obtener ruta por ID
export const obtenerRutaPorId = async (rutaId: string): Promise<any> => {
  try {
    const snapshot = await get(ref(db, `rutas/${rutaId}`));
    if (snapshot.exists()) {
      return { id: rutaId, ...snapshot.val() };
    }
    return null;
  } catch (error) {
    console.error('Error obteniendo ruta por ID:', error);
    return null;
  }
};

// Función auxiliar para obtener todas las rutas
const obtenerTodasLasRutas = async (): Promise<any[]> => {
  try {
    const snapshot = await get(ref(db, "rutas"));
    if (!snapshot.exists()) return [];
    
    const rutas = Object.entries(snapshot.val()).map(([id, rutaData]: [string, any]) => ({
      id,
      ...rutaData
    }));

    return rutas;
  } catch (error) {
    return [];
  }
};

// Función para convertir imagen a Base64
const convertirImagenABase64 = async (uri: string): Promise<string> => {
  try {
    console.log('🔄 Convirtiendo imagen a Base64...');
    
    const base64 = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    
    const imagenBase64 = `data:image/jpeg;base64,${base64}`;
    console.log('✅ Imagen convertida a Base64, tamaño:', imagenBase64.length);
    return imagenBase64;
  } catch (error) {
    console.error('❌ Error convirtiendo imagen a Base64:', error);
    throw error;
  }
};

// Función para optimizar imagen antes de convertir a Base64
const optimizarYConvertirImagen = async (uri: string): Promise<string> => {
  try {
    console.log('🔄 Optimizando imagen...');
    
    const manipResult = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 400, height: 400 } }],
      { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG }
    );
    
    console.log('✅ Imagen optimizada, convirtiendo a Base64...');
    return await convertirImagenABase64(manipResult.uri);
  } catch (error) {
    console.error('❌ Error optimizando imagen:', error);
    return await convertirImagenABase64(uri);
  }
};

// Función para calcular estado del viaje
const calcularEstadoViaje = (horaSalida: string): { estado: string, tiempoRestante?: number } => {
  try {
    if (!horaSalida) return { estado: 'desconocido' };
    
    const ahora = new Date();
    let fechaSalida: Date;
    
    if (horaSalida.includes('T')) {
      fechaSalida = new Date(horaSalida);
    } else {
      const [horaStr, minutoStr] = horaSalida.replace(/[APM]/gi, '').trim().split(':');
      let horas = parseInt(horaStr);
      const minutos = parseInt(minutoStr);
      
      fechaSalida = new Date(ahora);
      fechaSalida.setHours(horas, minutos, 0, 0);
      
      if (horaSalida.toLowerCase().includes('pm') && horas < 12) horas += 12;
      if (horaSalida.toLowerCase().includes('am') && horas === 12) horas = 0;
      
      fechaSalida.setHours(horas, minutos, 0, 0);
    }
    
    const diferenciaMs = ahora.getTime() - fechaSalida.getTime();
    const diferenciaHoras = diferenciaMs / (1000 * 60 * 60);
    
    if (diferenciaMs < 0) {
      const horasPasadas = Math.abs(diferenciaHoras);
      
      if (horasPasadas < 2) {
        return { 
          estado: 'en_proceso', 
          tiempoRestante: horasPasadas 
        };
      } else {
        return { estado: 'completado' };
      }
    } else {
      return { 
        estado: 'pendiente', 
        tiempoRestante: diferenciaHoras 
      };
    }
  } catch (error) {
    console.error('Error calculando estado del viaje:', error);
    return { estado: 'desconocido' };
  }
};

// Función para verificar si la ruta puede completarse manualmente
export const puedeCompletarRuta = (ruta: any): boolean => {
  try {
    if (!ruta.activo || ruta.activo === false) return false;
    
    const horaSalida = ruta.hora_salida;
    if (!horaSalida) return false;
    
    let fechaSalida: Date;
    
    if (horaSalida.includes('T')) {
      fechaSalida = new Date(horaSalida);
    } else {
      const [horaStr, minutoStr] = horaSalida.replace(/[APM]/gi, '').trim().split(':');
      let horas = parseInt(horaStr);
      const minutos = parseInt(minutoStr);
      
      fechaSalida = new Date(ruta.fecha_creacion || Date.now());
      fechaSalida.setHours(horas, minutos, 0, 0);
      
      if (horaSalida.toLowerCase().includes('pm') && horas < 12) {
        fechaSalida.setHours(horas + 12, minutos, 0, 0);
      }
      if (horaSalida.toLowerCase().includes('am') && horas === 12) {
        fechaSalida.setHours(0, minutos, 0, 0);
      }
    }
    
    const ahora = new Date();
    const diferenciaMs = ahora.getTime() - fechaSalida.getTime();
    const duracionRutaMs = (ruta.duracion || 0) * 1000;
    
    return diferenciaMs >= duracionRutaMs;
  } catch (error) {
    console.error('Error verificando completado:', error);
    return false;
  }
};

// Función para completar ruta manualmente
export const completarRutaManual = async (rutaId: string): Promise<boolean> => {
  try {
    console.log(`🔄 Completando ruta manualmente: ${rutaId}`);
    
    // 1. Marcar reservas como completadas
    await marcarReservasComoCompletadas(rutaId);
    
    // 2. Marcar ruta como completada
    await update(ref(db, `rutas/${rutaId}`), { 
      activo: false,
      estado: 'completada',
      motivo_desactivacion: 'completada_manual',
      fecha_completada: new Date().toISOString(),
      fecha_desactivacion: new Date().toISOString()
    });
    
    // 3. Incrementar viajes completados del conductor
    const ruta = await obtenerRutaPorId(rutaId);
    if (ruta && ruta.conductor_id) {
      const conductor = await obtenerConductorPorUsuarioId(ruta.conductor_id);
      if (conductor && conductor.id) {
        const nuevosViajes = (conductor.viajes_completados || 0) + 1;
        await update(ref(db, `conductores/${conductor.id}`), {
          viajes_completados: nuevosViajes
        });
      }
    }
    
    console.log(`✅ Ruta ${rutaId} completada manualmente`);
    return true;
  } catch (error) {
    console.error('Error completando ruta manualmente:', error);
    throw error;
  }
};

// Función para filtrar reservas del pasajero
// Función para filtrar reservas del pasajero - SOLO CONFIRMADAS Y CANCELADAS RECIENTES
const filtrarReservasPasajero = (reservas: any[]): any[] => {
  const ahora = new Date();
  const treintaMinutosAtras = new Date(ahora.getTime() - (30 * 60 * 1000));
  
  return reservas.filter(reserva => {
    // SOLO mostrar reservas CONFIRMADAS (activas)
    if (reserva.estado === 'confirmada') {
      return true;
    }
    
    // Para reservas CANCELADAS, verificar si fue hace menos de 30 minutos
    if (reserva.estado === 'cancelada' && reserva.fechaCancelacion) {
      const fechaCancelacion = new Date(reserva.fechaCancelacion);
      return fechaCancelacion > treintaMinutosAtras;
    }
    
    // NO mostrar reservas completadas ni expiradas
    return false;
  });
};

// Función para filtrar reservas del conductor - SOLO CONFIRMADAS DE RUTAS ACTIVAS
const filtrarReservasConductor = (reservas: any[], rutasActivasIds: string[]): any[] => {
  return reservas.filter(reserva => {
    // Solo mostrar reservas CONFIRMADAS de rutas ACTIVAS
    const esDeRutaActiva = rutasActivasIds.includes(reserva.rutaId);
    const estaConfirmada = reserva.estado === 'confirmada';
    
    return esDeRutaActiva && estaConfirmada;
  });
};

// Función para marcar reservas como completadas cuando la ruta termina
const marcarReservasComoCompletadas = async (rutaId: string): Promise<number> => {
  try {
    console.log(`🔄 Marcando reservas como completadas para ruta ${rutaId}...`);
    
    const reservasRef = ref(db, "reservas");
    const q = query(reservasRef, orderByChild("rutaId"), equalTo(rutaId));
    const snapshot = await get(q);
    
    if (!snapshot.exists()) {
      console.log(`✅ No hay reservas para la ruta ${rutaId}`);
      return 0;
    }
    
    const updates: any = {};
    let reservasCompletadas = 0;
    const ahora = new Date().toISOString();
    
    snapshot.forEach((child) => {
      const reserva = child.val();
      // Cambiar de "confirmada" a "completada"
      if (reserva.estado === 'confirmada') {
        updates[`reservas/${child.key}/estado`] = 'completada';
        updates[`reservas/${child.key}/fechaCompletada`] = ahora;
        updates[`reservas/${child.key}/motivoCompletada`] = 'ruta_finalizada';
        updates[`reservas/${child.key}/fechaActualizacion`] = ahora;
        reservasCompletadas++;
      }
    });
    
    if (Object.keys(updates).length > 0) {
      await update(ref(db), updates);
      console.log(`✅ ${reservasCompletadas} reservas marcadas como completadas`);
    }
    
    return reservasCompletadas;
  } catch (error) {
    console.error('❌ Error marcando reservas como completadas:', error);
    throw error;
  }
};


// Función para limpiar reservas canceladas expiradas
const limpiarReservasCanceladasExpiradas = async (): Promise<number> => {
  try {
    console.log('🧹 Limpiando reservas canceladas expiradas...');
    const reservasRef = ref(db, "reservas");
    const snapshot = await get(reservasRef);
    
    if (!snapshot.exists()) return 0;
    
    const todasReservas = snapshot.val();
    const ahora = new Date();
    const treintaMinutosAtras = new Date(ahora.getTime() - (30 * 60 * 1000));
    
    let reservasLimpiadas = 0;
    const updates: any = {};
    
    for (const [id, reserva] of Object.entries(todasReservas)) {
      const reservaTyped = reserva as Reserva;
      
      // Para reservas canceladas hace más de 30 minutos, marcar como "expirada"
      if (reservaTyped.estado === 'cancelada' && reservaTyped.fechaCancelacion) {
        const fechaCancelacion = new Date(reservaTyped.fechaCancelacion);
        if (fechaCancelacion < treintaMinutosAtras) {
          updates[`reservas/${id}/estado`] = 'expirada';
          updates[`reservas/${id}/fechaExpiracion`] = new Date().toISOString();
          reservasLimpiadas++;
        }
      }
    }
    
    if (Object.keys(updates).length > 0) {
      await update(ref(db), updates);
      console.log(`✅ ${reservasLimpiadas} reservas canceladas marcadas como expiradas`);
    }
    
    return reservasLimpiadas;
  } catch (error) {
    console.error('Error limpiando reservas canceladas expiradas:', error);
    return 0;
  }
};

export const Almacenamiento = {
  // -------------------------------------------------
  // RUTAS EN TIEMPO REAL - SOLO ACTIVAS
  // -------------------------------------------------
  escucharRutasDisponibles: (callback: (rutas: any[]) => void) => {
    const rutasRef = ref(db, "rutas");

    return onValue(rutasRef, (snapshot) => {
      const data = snapshot.val() || {};

      const rutas = Object.entries(data)
        .map(([id, valores]: any) => ({
          id,
          ...valores,
        }))
        .filter(ruta => ruta.activo !== false);

      callback(rutas);
    });
  },

  // Obtener rutas disponibles (una sola vez) - SOLO ACTIVAS
  obtenerRutasDisponibles: async (): Promise<any[]> => {
    try {
      const snapshot = await get(ref(db, "rutas"));
      if (!snapshot.exists()) return [];

      const data = snapshot.val();
      const rutas = Object.entries(data)
        .map(([id, valores]: [string, any]) => ({
          id,
          ...valores,
        }))
        .filter(ruta => ruta.activo !== false);

      return rutas;
    } catch (error) {
      console.error('Error obteniendo rutas disponibles:', error);
      return [];
    }
  },

  // -------------------
  // SUBIR FOTO DE PERFIL A REALTIME DATABASE
  // -------------------
  subirFotoPerfil: async (uri: string): Promise<void> => {
    try {
      const usuario = await Almacenamiento.obtenerUsuarioActual();
      if (!usuario || !usuario.uid) {
        throw new Error('No hay usuario logueado');
      }

      console.log('📸 Iniciando subida de foto...');
      console.log('👤 Subiendo foto para usuario:', usuario.uid);
      
      const imagenBase64 = await optimizarYConvertirImagen(uri);
      
      console.log('✅ Imagen procesada, guardando en Realtime Database...');
      
      const updates: any = {};
      updates[`usuarios/${usuario.uid}/fotoPerfil`] = imagenBase64;
      
      await update(ref(db), updates);
      
      console.log('✅ Foto guardada en Realtime Database');
      
      const usuarioActualizado = {
        ...usuario,
        fotoPerfil: imagenBase64
      };
      
      await Almacenamiento.guardarUsuarioActual(usuarioActualizado);
      
      console.log('✅ Foto de perfil actualizada exitosamente');
      
    } catch (error) {
      console.error('❌ Error subiendo foto:', error);
      throw error;
    }
  },

  // Obtener foto de perfil desde Realtime Database
  obtenerFotoPerfil: async (usuarioId: string): Promise<string | null> => {
    try {
      const snapshot = await get(ref(db, `usuarios/${usuarioId}/fotoPerfil`));
      if (snapshot.exists()) {
        return snapshot.val();
      }
      return null;
    } catch (error) {
      console.error('Error obteniendo foto de perfil:', error);
      return null;
    }
  },

  // -------------------
  // Gestión automática de rutas expiradas
  // -------------------
  inicializarVerificacionRutas: () => {
    const intervalo = setInterval(() => {
      Almacenamiento.verificarYDesactivarRutasExpiradas();
    }, 60 * 60 * 1000);

    Almacenamiento.verificarYDesactivarRutasExpiradas();

    return intervalo;
  },

  verificarYDesactivarRutasExpiradas: async () => {
    try {
      console.log('🔍 Verificando rutas expiradas...');
      const rutas = await Almacenamiento.obtenerTodasLasRutas();
      const ahora = new Date();
      
      let rutasDesactivadas = 0;

      for (const ruta of rutas) {
        if (ruta.activo === true && Almacenamiento.esRutaExpirada(ruta, ahora)) {
          await Almacenamiento.desactivarRutaAutomaticamente(ruta.id);
          rutasDesactivadas++;
        }
      }

      if (rutasDesactivadas > 0) {
        console.log(`✅ ${rutasDesactivadas} ruta(s) desactivada(s) automáticamente`);
      }
    } catch (error) {
      console.error('Error verificando rutas expiradas:', error);
    }
  },

  esRutaExpirada: (ruta: any, fechaReferencia: Date = new Date()): boolean => {
    try {
      if (!ruta.hora_salida) return false;
      
      const [horas, minutos] = ruta.hora_salida.split(':').map(Number);
      const hoy = new Date(fechaReferencia);
      
      const fechaSalida = new Date(hoy);
      fechaSalida.setHours(horas, minutos, 0, 0);
      
      const fechaExpiracion = new Date(fechaSalida);
      fechaExpiracion.setHours(fechaSalida.getHours() + 1);
      
      return fechaExpiracion < fechaReferencia;
    } catch (error) {
      console.error('Error calculando expiración de ruta:', error);
      return false;
    }
  },

  // Obtener rutas del conductor 
  obtenerRutasConductor: async (): Promise<{ activas: any[], historial: any[] }> => {
    try {
      const conductor = await Almacenamiento.obtenerConductor();
      if (!conductor) return { activas: [], historial: [] };

      const todasLasRutas = await Almacenamiento.obtenerTodasLasRutas();
      
      const rutasConductor = todasLasRutas.filter(ruta => 
        ruta.conductor_id === conductor.usuario_id || ruta.placa === conductor.placa
      );

      const esRutaCompletada = (ruta: any): boolean => {
        try {
          const horaSalida = ruta.hora_salida || ruta.horaSalida;
          if (!horaSalida) return false;
          
          const [horaStr, minutoStr] = horaSalida.replace(/[APM]/gi, '').trim().split(':');
          let horas = parseInt(horaStr);
          const minutos = parseInt(minutoStr);
          
          if (horaSalida.toLowerCase().includes('pm') && horas < 12) horas += 12;
          if (horaSalida.toLowerCase().includes('am') && horas === 12) horas = 0;
          
          const ahora = new Date();
          const fechaSalida = new Date(ahora);
          fechaSalida.setHours(horas, minutos, 0, 0);
          
          const diferenciaMs = ahora.getTime() - fechaSalida.getTime();
          const diferenciaHoras = diferenciaMs / (1000 * 60 * 60);
          
          return diferenciaHoras >= 2;
          
        } catch (error) {
          console.error('Error verificando ruta completada:', error);
          return false;
        }
      };

      const activas = [];
      const historial = [];

      for (const ruta of rutasConductor) {
        if (ruta.activo === false) {
          historial.push(ruta);
        } else if (esRutaCompletada(ruta)) {
          console.log(`🔄 Ruta ${ruta.id} completada, marcando como inactiva...`);
          
          await update(ref(db, `rutas/${ruta.id}`), { 
            activo: false,
            estado: 'completada',
            motivo_desactivacion: 'completada_automaticamente',
            fecha_completada: new Date().toISOString(),
            fecha_desactivacion: new Date().toISOString()
          });
          
          historial.push({ ...ruta, activo: false, estado: 'completada' });
        } else {
          activas.push(ruta);
        }
      }

      console.log(`📊 Rutas conductor: ${activas.length} activas, ${historial.length} en historial`);
      return { activas, historial };
      
    } catch (error) {
      console.error('Error obteniendo rutas del conductor:', error);
      return { activas: [], historial: [] };
    }
  },

  verificarYMarcarRutasCompletadas: async (): Promise<number> => {
    try {
      console.log('🔍 Verificando rutas para marcar como completadas...');
      const todasLasRutas = await Almacenamiento.obtenerTodasLasRutas();
      const ahora = new Date();
      
      let rutasMarcadas = 0;

      for (const ruta of todasLasRutas) {
        if (ruta.activo === true) {
          const horaSalida = ruta.hora_salida || ruta.horaSalida;
          if (!horaSalida) continue;
          
          const [horaStr, minutoStr] = horaSalida.replace(/[APM]/gi, '').trim().split(':');
          let horas = parseInt(horaStr);
          const minutos = parseInt(minutoStr);
          
          if (horaSalida.toLowerCase().includes('pm') && horas < 12) horas += 12;
          if (horaSalida.toLowerCase().includes('am') && horas === 12) horas = 0;
          
          const fechaSalida = new Date(ahora);
          fechaSalida.setHours(horas, minutos, 0, 0);
          
          const diferenciaMs = ahora.getTime() - fechaSalida.getTime();
          const diferenciaHoras = diferenciaMs / (1000 * 60 * 60);
          
          if (diferenciaHoras >= 2) {
            console.log(`✅ Marcando ruta ${ruta.id} como completada (${diferenciaHoras.toFixed(1)} horas después)`);
            
            await update(ref(db, `rutas/${ruta.id}`), { 
              activo: false,
              estado: 'completada',
              motivo_desactivacion: 'completada_automaticamente',
              fecha_completada: new Date().toISOString(),
              fecha_desactivacion: new Date().toISOString()
            });
            
            rutasMarcadas++;
          }
        }
      }

      if (rutasMarcadas > 0) {
        console.log(`📊 ${rutasMarcadas} rutas marcadas como completadas`);
      }
      
      return rutasMarcadas;
    } catch (error) {
      console.error('Error marcando rutas completadas:', error);
      return 0;
    }
  },

  verificarYCompletarRutasExpiradas: async (): Promise<number> => {
    try {
      console.log('🔍 Verificando rutas para marcar como completadas...');
      const todasLasRutas = await Almacenamiento.obtenerTodasLasRutas();
      const ahora = new Date();
      
      let rutasCompletadas = 0;

      for (const ruta of todasLasRutas) {
        if (ruta.activo === true) {
          const horaSalida = ruta.hora_salida;
          
          if (horaSalida) {
            let fechaSalida: Date;
            
            if (horaSalida.includes('T')) {
              fechaSalida = new Date(horaSalida);
            } else {
              const [horaStr, minutoStr] = horaSalida.replace(/[APM]/gi, '').trim().split(':');
              let horas = parseInt(horaStr);
              const minutos = parseInt(minutoStr);
              
              fechaSalida = new Date();
              fechaSalida.setHours(horas, minutos, 0, 0);
              
              if (horaSalida.toLowerCase().includes('pm') && horas < 12) {
                fechaSalida.setHours(horas + 12, minutos, 0, 0);
              }
            }
            
            const diferenciaMs = ahora.getTime() - fechaSalida.getTime();
            const diferenciaHoras = diferenciaMs / (1000 * 60 * 60);
            
            if (diferenciaHoras >= 2) {
              console.log(`✅ Marcando ruta ${ruta.id} como completada (${diferenciaHoras.toFixed(1)} horas después)`);
              
              await Almacenamiento.desactivarRutaAutomaticamente(ruta.id);
              
              rutasCompletadas++;
            }
          }
        }
      }

      if (rutasCompletadas > 0) {
        console.log(`📊 ${rutasCompletadas} rutas marcadas como completadas`);
      }
      
      return rutasCompletadas;
    } catch (error) {
      console.error('Error verificando rutas expiradas:', error);
      return 0;
    }
  },

  desactivarRutaAutomaticamente: async (rutaId: string) => {
    try {
      await marcarReservasComoCompletadas(rutaId);
      
      await update(ref(db, `rutas/${rutaId}`), { 
        activo: false,
        estado: 'completada',
        motivo_desactivacion: 'completada_automaticamente',
        fecha_completada: new Date().toISOString(),
        fecha_desactivacion: new Date().toISOString()
      });
      
      console.log(`✅ Ruta ${rutaId} marcada como completada automáticamente`);
    } catch (error) {
      console.error('Error marcando ruta como completada:', error);
    }
  },

  // -------------------
  // Usuario actual
  // -------------------
  guardarUsuarioActual: async (usuario: Usuario) => {
    globalThis.usuarioActual = usuario;
    
    AsyncStorage.setItem('usuarioActual', JSON.stringify(usuario))
      .catch(error => console.error('Error guardando usuario en AsyncStorage:', error));
    setTimeout(() => {
      fetch("https://pucecar-back.onrender.com/registrar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uid: usuario.uid,
          email: usuario.email,
          nombre: usuario.nombre,
          apellido: usuario.apellido,
        }),
      }).catch(err => console.error("Error enviando usuario a Render:", err));

      Almacenamiento.sincronizarUsuariosConRender()
        .catch(err => console.error("Error en sincronización:", err));
    }, 0);

    return Promise.resolve();
  },

  eliminarRuta: async (rutaId: string) => {
    try {
      const conductor = await Almacenamiento.obtenerConductor();
      if (!conductor) throw new Error("No se encontró conductor");

      const rutaExistente = await obtenerRutaPorId(rutaId);
      if (!rutaExistente) throw new Error("Ruta no encontrada");

      const esPropietario = 
        rutaExistente.conductor_id === conductor.usuario_id || 
        rutaExistente.placa === conductor.placa;
      
      if (!esPropietario) {
        throw new Error("No tienes permiso para eliminar esta ruta");
      }

      await Almacenamiento.cancelarReservasDeRuta(rutaId, 'ruta_eliminada');
      
      await update(ref(db, `rutas/${rutaId}`), { 
        activo: false,
        motivo_desactivacion: 'eliminada_por_conductor',
        fecha_desactivacion: new Date().toISOString()
      });
      
      console.log(`✅ Ruta ${rutaId} eliminada (borrado lógico)`);

    } catch (error) {
      console.error('Error eliminando ruta:', error);
      throw error;
    }
  },

  obtenerUsuarioActual: async (): Promise<Usuario | null> => {
    if (globalThis.usuarioActual) {
      return globalThis.usuarioActual;
    }

    try {
      const usuarioGuardado = await AsyncStorage.getItem('usuarioActual');
      if (usuarioGuardado) {
        globalThis.usuarioActual = JSON.parse(usuarioGuardado);
        return globalThis.usuarioActual;
      }
    } catch (error) {
      console.error('Error obteniendo usuario de AsyncStorage:', error);
    }

    return null;
  },

  cerrarSesion: async () => {
    await cerrarSesion();
    globalThis.usuarioActual = null;
    
    try {
      await AsyncStorage.multiRemove(['usuarioActual', 'oobCode', 'uid']);
    } catch (error) {
      console.error('Error limpiando AsyncStorage en logout:', error);
    }
  },

  // -------------------
  // OOB Code para verificación de correo
  // -------------------
  guardarOobCode: async (oobCode: string, uid: string) => {
    try {
      await AsyncStorage.multiSet([
        ['oobCode', oobCode],
        ['uid', uid]
      ]);
    } catch (error) {
      console.error('Error guardando OOB code:', error);
    }
  },

  obtenerOobCode: async () => {
    try {
      const [oobCode, uid] = await AsyncStorage.multiGet(['oobCode', 'uid']);
      
      if (!oobCode[1] || !uid[1]) return null;
      
      return { oobCode: oobCode[1], uid: uid[1] };
    } catch (error) {
      console.error('Error obteniendo OOB code:', error);
      return null;
    }
  },

  limpiarOobCode: async () => {
    try {
      await AsyncStorage.multiRemove(['oobCode', 'uid']);
    } catch (error) {
      console.error('Error limpiando OOB code:', error);
    }
  },

  actualizarReservasDeRutasCompletadas: async (): Promise<number> => {
    try {
      console.log('🔄 Actualizando reservas de rutas completadas...');
      
      // Obtener todas las rutas completadas
      const todasLasRutas = await Almacenamiento.obtenerTodasLasRutas();
      const rutasCompletadas = todasLasRutas.filter(ruta => 
        ruta.activo === false && 
        ruta.estado === 'completada'
      );
      
      let reservasActualizadas = 0;
      
      for (const ruta of rutasCompletadas) {
        console.log(`🔍 Procesando ruta completada: ${ruta.id}`);
        
        // Obtener reservas de esta ruta
        const reservasRef = ref(db, "reservas");
        const q = query(reservasRef, orderByChild("rutaId"), equalTo(ruta.id));
        const snapshot = await get(q);
        
        if (snapshot.exists()) {
          const updates: any = {};
          const ahora = new Date().toISOString();
          
          snapshot.forEach((child) => {
            const reserva = child.val();
            // Si la reserva está confirmada, cambiarla a completada
            if (reserva.estado === 'confirmada') {
              updates[`reservas/${child.key}/estado`] = 'completada';
              updates[`reservas/${child.key}/fechaCompletada`] = ahora;
              updates[`reservas/${child.key}/motivoCompletada`] = 'ruta_finalizada_retroactiva';
              updates[`reservas/${child.key}/fechaActualizacion`] = ahora;
              reservasActualizadas++;
            }
          });
          
          if (Object.keys(updates).length > 0) {
            await update(ref(db), updates);
            console.log(`✅ ${Object.keys(updates).length / 4} reservas actualizadas para ruta ${ruta.id}`);
          }
        }
      }
      
      console.log(`📊 Total reservas actualizadas: ${reservasActualizadas}`);
      return reservasActualizadas;
    } catch (error) {
      console.error('Error actualizando reservas de rutas completadas:', error);
      return 0;
    }
  },

  escucharReservasPasajero: (callback: (reservas: any[]) => void) => {
    return new Promise<(() => void) | null>((resolve, reject) => {
      Almacenamiento.obtenerUsuarioActual()
        .then(usuario => {
          if (!usuario || !usuario.uid) {
            console.log('⚠️ No hay usuario logueado, no se creará listener');
            callback([]);
            resolve(null);
            return;
          }

          console.log('👂 Escuchando reservas para pasajero:', usuario.uid);
          
          const reservasRef = ref(db, "reservas");
          const q = query(reservasRef, orderByChild("usuarioUid"), equalTo(usuario.uid));
          
          const unsubscribe = onValue(q, (snapshot) => {
            const reservas: any[] = [];
            
            if (snapshot.exists()) {
              snapshot.forEach((child) => {
                reservas.push({
                  id: child.key,
                  ...child.val()
                });
              });
            }
            
            // Filtrar: SOLO confirmadas y canceladas recientes
            const reservasFiltradas = filtrarReservasPasajero(reservas);
            
            console.log(`📊 ${reservasFiltradas.length} reservas activas para pasajero (de ${reservas.length} totales)`);
            callback(reservasFiltradas);
          }, (error: any) => {
            if (error.code === 'PERMISSION_DENIED' || error.message?.includes('permission_denied')) {
              console.log('🔒 Permisos denegados');
              callback([]);
              return;
            }
            console.error('❌ Error en listener de reservas pasajero:', error);
            callback([]);
          });
          
          resolve(unsubscribe);
        })
        .catch(error => {
          console.error('Error obteniendo usuario:', error);
          callback([]);
          resolve(null);
        });
    });
  },

  // -------------------
  // Conductor
  // -------------------
  guardarConductor: async (conductor: Conductor) => {
    const usuarioActual = await Almacenamiento.obtenerUsuarioActual();
    if (!usuarioActual) throw new Error("No hay usuario logueado");

    console.log('🔍 Buscando conductor existente para usuario:', usuarioActual.uid);

    const snapshot = await get(ref(db, "conductores"));
    let conductorExistente = null;
    let conductorId: string;

    if (snapshot.exists()) {
      const conductores: Record<string, Conductor> = snapshot.val();
      
      const encontrado = Object.entries(conductores).find(
        ([, c]) => c.usuario_id === usuarioActual.uid
      );

      if (encontrado) {
        conductorExistente = { id: encontrado[0], ...encontrado[1] };
        console.log('✅ Conductor existente encontrado:', conductorExistente.id);
      }
    }

    if (conductorExistente) {
      conductorId = conductorExistente.id;
      
      console.log('🔄 Actualizando conductor existente:', conductorId);
      
      const datosActualizados = {
        ...conductorExistente,
        ...conductor,
        usuario_id: usuarioActual.uid!,
        fecha_actualizacion: new Date().toISOString(),
        fecha_creacion: conductorExistente.fecha_creacion
      };

      const { id, ...datosParaGuardar } = datosActualizados as any;

      await set(ref(db, `conductores/${conductorId}`), datosParaGuardar);
      console.log('✅ Conductor actualizado correctamente:', conductorId);
      
      return { id: conductorId, ...datosParaGuardar };
    } else {
      console.log('🆕 Creando NUEVO conductor para usuario:', usuarioActual.uid);
      
      const conductorData = {
        usuario_id: usuarioActual.uid!,
        nombres: conductor.nombres,
        apellidos: conductor.apellidos,
        marca_auto: conductor.marca_auto,
        color_auto: conductor.color_auto,
        placa: conductor.placa,
        telefono: conductor.telefono,
        asientos_disponibles: conductor.asientos_disponibles,
        rating: 5.0,
        viajes_completados: 0,
        fecha_creacion: new Date().toISOString(),
        autocamico: usuarioActual.email,
      };

      const nuevoRef = push(ref(db, 'conductores'));
      await set(nuevoRef, conductorData);
      
      conductorId = nuevoRef.key!;
      console.log('✅ NUEVO conductor creado con ID (Firebase):', conductorId);

      await Almacenamiento.sincronizarUsuariosConRender();

      return { id: conductorId, ...conductorData };
    }
  },

  obtenerConductor: async () => {
    const usuarioActual = await Almacenamiento.obtenerUsuarioActual();
    if (!usuarioActual) return null;

    const snapshot = await get(ref(db, "conductores"));
    if (!snapshot.exists()) return null;

    const conductores: Record<string, Conductor> = snapshot.val();

    let encontrado = Object.entries(conductores).find(
      ([, c]) => c.usuario_id === usuarioActual.uid
    );

    if (!encontrado) {
      encontrado = Object.entries(conductores).find(
        ([, c]) => c.autocamico === usuarioActual.email
      );
    }

    if (!encontrado) return null;

    const [id, conductor] = encontrado;
    return { 
      id, 
      ...conductor,
      usuario_id: conductor.usuario_id || usuarioActual.uid
    };
  },

  limpiarConductor: async () => {
    try {
      await AsyncStorage.removeItem('conductor');
    } catch (error) {
      console.error('Error limpiando conductor:', error);
    }
  },

  // -------------------
  // Rutas
  // -------------------
  obtenerRutaPorId: async (rutaId: string): Promise<any> => {
    return await obtenerRutaPorId(rutaId);
  },
  
  guardarRuta: async (ruta: any) => {
    const usuarioActual = await Almacenamiento.obtenerUsuarioActual();
    if (!usuarioActual) throw new Error("No hay usuario logueado");

    const conductor = await Almacenamiento.obtenerConductor();
    if (!conductor) throw new Error("No se encontró conductor asociado");

    const todasLasRutas = await obtenerTodasLasRutas();

    if (!ruta.id) {
      const rutasActivasConductor = todasLasRutas.filter(r => {
        const coincideConductor = r.conductor_id === conductor.usuario_id || r.placa === conductor.placa;
        const estaActiva = r.activo === true;
        return coincideConductor && estaActiva;
      });

      if (rutasActivasConductor.length > 0) {
        throw new Error("Ya existe una ruta activa para este conductor");
      }
    }

    const datosRuta: any = {
      conductor_id: conductor.usuario_id,
      conductor: `${conductor.nombres} ${conductor.apellidos}`,
      placa: conductor.placa,
      modeloCarro: conductor.marca_auto || 'Vehículo',
      colorCarro: conductor.color_auto,
      telefono: conductor.telefono,
      rating: conductor.rating || 5,
      origen: ruta.origen || '',
      destino: ruta.destino || '',
      hora_salida: ruta.hora_salida || '',
      precio: ruta.precio || `$${(ruta.precio_numero || 0).toFixed(2)}`,
      precio_numero: ruta.precio_numero || parseFloat(ruta.precio) || 0,
      activo: true,
      asientosDisponibles: ruta.asientosDisponibles || parseInt(ruta.asientos) || 4,
      coordenadas: ruta.coordenadas || {},
      ruta: ruta.ruta || [],
      distancia: ruta.distancia || 0,
      duracion: ruta.duracion || 0,
      distanciaTexto: ruta.distanciaTexto || "",
      duracionTexto: ruta.duracionTexto || "",
      notas: ruta.notas || "",
      estado: 'activa'
    };

    let id: string;

    if (ruta.id) {
      const rutaExistente = await obtenerRutaPorId(ruta.id);
      
      if (!rutaExistente) {
        throw new Error("No se encontró la ruta a editar");
      }

      const esPropietario = 
        rutaExistente.conductor_id === conductor.usuario_id || 
        rutaExistente.placa === conductor.placa;
      
      if (!esPropietario) {
        throw new Error("No tienes permiso para editar esta ruta");
      }

      datosRuta.activo = rutaExistente.activo !== false;
      datosRuta.fecha_creacion = rutaExistente.fecha_creacion || new Date().toISOString();
      
      id = ruta.id;
      
      await set(ref(db, `rutas/${id}`), datosRuta);
    } else {
      datosRuta.fecha_creacion = new Date().toISOString();
      id = await dbOps.crearRuta(datosRuta);
    }

    return { id, ...datosRuta };
  },

  obtenerTodasLasRutas: async (): Promise<any[]> => {
    return await obtenerTodasLasRutas();
  },

  cacheRutas: {
    guardar: async (rutas: any[]) => {
      try {
        await AsyncStorage.setItem('cache_rutas', JSON.stringify(rutas));
      } catch (error) {
        console.error('Error guardando cache rutas:', error);
      }
    },
    obtener: async () => {
      try {
        const cache = await AsyncStorage.getItem('cache_rutas');
        return cache ? JSON.parse(cache) : null;
      } catch (error) {
        console.error('Error obteniendo cache rutas:', error);
        return null;
      }
    },
    limpiar: async () => {
      try {
        await AsyncStorage.removeItem('cache_rutas');
      } catch (error) {
        console.error('Error limpiando cache rutas:', error);
      }
    }
  },

  actualizarRuta: async (rutaId: string, rutaData: any) => {
    try {
      const rutaActualizada = await Almacenamiento.guardarRuta({ ...rutaData, id: rutaId });
      return rutaActualizada;
    } catch (error) {
      console.error('Error actualizando ruta:', error);
      throw error;
    }
  },

  // -------------------
  // Debug / soporte
  // -------------------
  obtenerTodosUsuarios: async () => {
    const data = await dbOps.listar("usuarios");
    if (!data) return [];
    return Object.entries(data).map(([id, usuario]) => ({ id, ...(usuario as Usuario) }));
  },

  // -------------------
  // Sincronizar todos los usuarios con Render
  // -------------------
  sincronizarUsuariosConRender: async () => {
    try {
      const snapshot = await get(ref(db, "usuarios"));
      const usuarios = snapshot.exists() ? snapshot.val() : {};

      fetch("https://pucecar-back.onrender.com/sync-usuarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(usuarios),
      }).catch(err => console.error("Error sincronizando usuarios con Render:", err));

    } catch (err) {
      console.error("Error obteniendo usuarios para sincronización:", err);
    }
  },

  // -------------------
  // Utilidades adicionales para React Native
  // -------------------
  limpiarTodo: async () => {
    try {
      globalThis.usuarioActual = null;
      await AsyncStorage.clear();
    } catch (error) {
      console.error('Error limpiando almacenamiento:', error);
    }
  },

  inicializarSesion: async () => {
    try {
      const usuarioGuardado = await AsyncStorage.getItem('usuarioActual');
      if (usuarioGuardado) {
        globalThis.usuarioActual = JSON.parse(usuarioGuardado);
        return globalThis.usuarioActual;
      }
    } catch (error) {
      console.error('Error inicializando sesión:', error);
    }
    return null;
  },

  // -------------------
  // SISTEMA DE RESERVAS
  // -------------------

  eliminarReservaDB: async (reservaId: string): Promise<boolean> => {
    try {
      console.log('Eliminando reserva:', reservaId);
      
      const usuario = await Almacenamiento.obtenerUsuarioActual();
      if (!usuario) {
        throw new Error('No hay usuario logueado');
      }

      const reservas = await Almacenamiento.obtenerMisReservas();
      const reservasActualizadas = reservas.filter(r => r.id !== reservaId);
      
      await AsyncStorage.setItem(
        `reservas_${usuario.uid}`, 
        JSON.stringify(reservasActualizadas)
      );
      
      console.log('Reserva eliminada exitosamente:', reservaId);
      return true;
    } catch (error) {
      console.error('Error eliminando reserva:', error);
      throw error;
    }
  },

  escucharReservasConductor: (callback: (reservas: any[]) => void) => {
    return new Promise((resolve, reject) => {
      Almacenamiento.obtenerConductor()
        .then(async (conductor) => {
          if (!conductor || !conductor.usuario_id) {
            console.log('⚠️ No se encontró conductor o usuario_id');
            callback([]);
            resolve(null);
            return;
          }

          console.log('👂 Escuchando reservas para conductor:', conductor.usuario_id);
          
          const reservasRef = ref(db, "reservas");
          const q = query(reservasRef, orderByChild("conductorUid"), equalTo(conductor.usuario_id));
          
          const unsubscribe = onValue(q, async (snapshot) => {
            const reservas: any[] = [];
            
            if (snapshot.exists()) {
              snapshot.forEach((child) => {
                reservas.push({
                  id: child.key,
                  ...child.val()
                });
              });
            }
            
            const { activas } = await Almacenamiento.obtenerRutasConductor();
            const rutasActivasIds = activas.map(ruta => ruta.id);
            const reservasFiltradas = filtrarReservasConductor(reservas, rutasActivasIds);
            
            console.log(`📊 Reservas conductor filtradas: ${reservasFiltradas.length}`);
            callback(reservasFiltradas);
          }, (error) => {
            console.error('❌ Error en listener de reservas:', error);
            callback([]);
          });
          
          resolve(unsubscribe);
        })
        .catch(error => {
          console.error('Error obteniendo conductor:', error);
          callback([]);
          reject(error);
        });
    });
  },

  // -------------------
  // SISTEMA DE RESERVAS EN FIREBASE
  // -------------------
  guardarReserva: async (reservaData: any): Promise<any> => {
    try {
      console.log('🔄 Guardando reserva en Firebase...');
      
      const usuario = await Almacenamiento.obtenerUsuarioActual();
      if (!usuario || !usuario.uid) {
        throw new Error('No hay usuario logueado');
      }

      const ruta = await obtenerRutaPorId(reservaData.rutaId);
      if (!ruta) {
        throw new Error('Ruta no encontrada');
      }

      const reservaCompleta: Reserva = {
        usuarioUid: usuario.uid,
        usuarioEmail: usuario.email,
        usuarioNombre: `${usuario.nombre} ${usuario.apellido}`,
        conductorUid: ruta.conductor_id,
        rutaId: reservaData.rutaId,
        conductor: ruta.conductor,
        origen: ruta.origen,
        destino: ruta.destino,
        horaSalida: ruta.hora_salida || '07:30 AM',
        precio: ruta.precio,
        cantidadAsientos: reservaData.cantidadAsientos || 1,
        modeloCarro: ruta.modeloCarro,
        colorCarro: ruta.colorCarro,
        placa: ruta.placa,
        telefonoConductor: ruta.telefono,
        rating: ruta.rating || 5,
        coordenadas: ruta.coordenadas,
        estado: 'confirmada',
        fechaCreacion: new Date().toISOString(),
      };

      console.log('📋 Datos de reserva a guardar:', reservaCompleta);

      const reservaGuardada = await guardarReservaDB(reservaCompleta);
      
      console.log('✅ Reserva guardada con ID (Firebase):', reservaGuardada.id);
      
      const nuevosAsientos = (ruta.asientosDisponibles || 0) - (reservaData.cantidadAsientos || 1);
      if (nuevosAsientos >= 0) {
        await Almacenamiento.actualizarAsientosRuta(reservaData.rutaId, nuevosAsientos);
      }
      
      return reservaGuardada;
    } catch (error) {
      console.error('❌ Error guardando reserva:', error);
      throw error;
    }
  },

  obtenerMisReservas: async (): Promise<any[]> => {
    try {
      const usuario = await Almacenamiento.obtenerUsuarioActual();
      if (!usuario || !usuario.uid) return [];

      // Obtener todas las reservas del usuario
      const reservasRef = ref(db, "reservas");
      const snapshot = await get(reservasRef);
      
      if (!snapshot.exists()) return [];
      
      const todasReservas = snapshot.val();
      const reservasUsuario = [];
      
      for (const [id, reserva] of Object.entries(todasReservas)) {
        const reservaTyped = reserva as Reserva;
        if (reservaTyped.usuarioUid === usuario.uid) {
          reservasUsuario.push({
            id,
            ...reservaTyped
          });
        }
      }
      
      // Filtrar: SOLO confirmadas y canceladas recientes
      const reservasFiltradas = filtrarReservasPasajero(reservasUsuario);
      
      console.log(`📊 Reservas pasajero: ${reservasFiltradas.length} de ${reservasUsuario.length} totales`);
      
      return reservasFiltradas;
    } catch (error) {
      console.error('Error obteniendo reservas:', error);
      return [];
    }
  },

  obtenerReservasComoConductor: async (): Promise<any[]> => {
    try {
      const conductor = await Almacenamiento.obtenerConductor();
      if (!conductor || !conductor.usuario_id) return [];

      // Obtener solo rutas ACTIVAS del conductor
      const { activas } = await Almacenamiento.obtenerRutasConductor();
      const rutasActivasIds = activas.map(ruta => ruta.id);

      // Obtener todas las reservas del conductor
      const reservasRef = ref(db, "reservas");
      const snapshot = await get(reservasRef);
      
      if (!snapshot.exists()) return [];
      
      const todasReservas = snapshot.val();
      const reservasConductor = [];
      
      for (const [id, reserva] of Object.entries(todasReservas)) {
        const reservaTyped = reserva as Reserva;
        if (reservaTyped.conductorUid === conductor.usuario_id) {
          reservasConductor.push({
            id,
            ...reservaTyped
          });
        }
      }
      
      // Filtrar SOLO reservas CONFIRMADAS de rutas ACTIVAS
      const reservasFiltradas = filtrarReservasConductor(reservasConductor, rutasActivasIds);
      
      console.log(`📊 Reservas conductor: ${reservasFiltradas.length} de ${reservasConductor.length} totales`);
      
      return reservasFiltradas;
    } catch (error) {
      console.error('Error obteniendo reservas como conductor:', error);
      return [];
    }
  },

  obtenerReservasDeMiRuta: async (rutaId: string): Promise<any[]> => {
    try {
      const reservasRef = ref(db, "reservas");
      const snapshot = await get(reservasRef);
      
      if (!snapshot.exists()) return [];
      
      const todasReservas = snapshot.val();
      const reservasFiltradas = [];
      
      for (const [id, reserva] of Object.entries(todasReservas)) {
        const reservaTyped = reserva as Reserva;
        if (reservaTyped.rutaId === rutaId) {
          reservasFiltradas.push({
            id,
            ...reservaTyped
          });
        }
      }
      
      return reservasFiltradas;
    } catch (error) {
      console.error('Error obteniendo reservas de la ruta:', error);
      return [];
    }
  },

  cancelarReserva: async (reservaId: string): Promise<boolean> => {
    try {
      console.log(`🔄 Iniciando cancelación de reserva ${reservaId}...`);
      
      if (/^\d{10,}$/.test(reservaId)) {
        throw new Error(`ID de reserva inválido: ${reservaId}. Debe ser un ID de Firebase.`);
      }
      
      const reservaRef = ref(db, `reservas/${reservaId}`);
      const snapshot = await get(reservaRef);
      
      if (!snapshot.exists()) {
        throw new Error(`Reserva ${reservaId} no encontrada`);
      }
      
      const reserva = snapshot.val() as Reserva;
      
      // Verificar si ha pasado mucho tiempo desde la hora de salida
      const horaSalida = reserva.horaSalida;
      if (horaSalida) {
        try {
          const ahora = new Date();
          let fechaSalida: Date;
          
          if (horaSalida.includes('T')) {
            fechaSalida = new Date(horaSalida);
          } else {
            const [horaStr, minutoStr] = horaSalida.replace(/[APM]/gi, '').trim().split(':');
            let horas = parseInt(horaStr);
            const minutos = parseInt(minutoStr);
            
            fechaSalida = new Date();
            fechaSalida.setHours(horas, minutos, 0, 0);
            
            if (horaSalida.toLowerCase().includes('pm') && horas < 12) {
              fechaSalida.setHours(horas + 12, minutos, 0, 0);
            }
            if (horaSalida.toLowerCase().includes('am') && horas === 12) {
              fechaSalida.setHours(0, minutos, 0, 0);
            }
          }
          
          const diferenciaMs = ahora.getTime() - fechaSalida.getTime();
          const diferenciaHoras = diferenciaMs / (1000 * 60 * 60);
          
          if (diferenciaHoras >= 2) {
            throw new Error('No se puede cancelar una reserva después de 2 horas de la hora de salida');
          }
        } catch (error) {
          console.warn('Error calculando tiempo para cancelación:', error);
        }
      }
      
      if (reserva.estado === 'cancelada') {
        throw new Error('La reserva ya está cancelada');
      }
      
      if (reserva.estado === 'completada') {
        throw new Error('No se puede cancelar una reserva de un viaje completado');
      }
      
      await update(reservaRef, { 
        estado: 'cancelada',
        fechaCancelacion: new Date().toISOString()
      });
      
      console.log(`✅ Reserva ${reservaId} cancelada`);
      
      if (reserva.rutaId) {
        console.log(`🔄 Devolviendo asiento a ruta ${reserva.rutaId}`);
        
        const rutaSnapshot = await get(ref(db, `rutas/${reserva.rutaId}`));
        if (rutaSnapshot.exists()) {
          const ruta = rutaSnapshot.val();
          const asientosActuales = ruta.asientosDisponibles || 0;
          const nuevosAsientos = asientosActuales + (reserva.cantidadAsientos || 1);
          
          console.log(`🔢 Asientos: ${asientosActuales} + ${reserva.cantidadAsientos} = ${nuevosAsientos}`);
          
          await update(ref(db, `rutas/${reserva.rutaId}`), {
            asientosDisponibles: nuevosAsientos,
            ultimaActualizacion: new Date().toISOString()
          });
          
          console.log(`✅ Asiento devuelto a ruta ${reserva.rutaId}`);
        } else {
          console.warn(`⚠️ Ruta ${reserva.rutaId} no encontrada`);
        }
      }
      
      return true;
    } catch (error) {
      console.error('❌ Error cancelando reserva:', error);
      throw error;
    }
  },

  cancelarReservasDeRuta: async (rutaId: string, motivo: 'ruta_eliminada' = 'ruta_eliminada'): Promise<number> => {
    try {
      console.log(`🔄 Cancelando todas las reservas de ruta ${rutaId}... Motivo: ${motivo}`);
      
      const reservasRef = ref(db, "reservas");
      const q = query(reservasRef, orderByChild("rutaId"), equalTo(rutaId));
      const snapshot = await get(q);
      
      if (!snapshot.exists()) {
        console.log(`✅ No hay reservas para la ruta ${rutaId}`);
        return 0;
      }
      
      const updates: any = {};
      let reservasCanceladas = 0;
      
      snapshot.forEach((child) => {
        const reserva = child.val();
        if (reserva.estado === 'confirmada') {
          updates[`reservas/${child.key}/estado`] = 'cancelada';
          updates[`reservas/${child.key}/fechaCancelacion`] = new Date().toISOString();
          updates[`reservas/${child.key}/motivoCancelacion`] = motivo;
          reservasCanceladas++;
        }
      });
      
      if (Object.keys(updates).length > 0) {
        await update(ref(db), updates);
        console.log(`✅ ${reservasCanceladas} reservas canceladas por ${motivo}`);
      }
      
      return reservasCanceladas;
    } catch (error) {
      console.error('❌ Error cancelando reservas de ruta:', error);
      throw error;
    }
  },

  marcarReservasComoCompletadas: async (rutaId: string): Promise<number> => {
    return await marcarReservasComoCompletadas(rutaId);
  },

  actualizarAsientosRuta: async (rutaId: string, nuevosAsientos: number): Promise<void> => {
    try {
      console.log(`Actualizando asientos para ruta ${rutaId}: ${nuevosAsientos}`);
      
      const rutaRef = ref(db, `rutas/${rutaId}`);
      
      await update(rutaRef, {
        asientosDisponibles: nuevosAsientos,
        ultimaActualizacion: new Date().toISOString()
      });
      
      console.log(`Asientos actualizados para ruta ${rutaId}: ${nuevosAsientos}`);
    } catch (error) {
      console.error('Error actualizando asientos:', error);
      throw new Error('No se pudieron actualizar los asientos');
    }
  },

  // -------------------
  // Actualizar usuario
  // -------------------
  actualizarUsuario: async (usuario: Usuario): Promise<void> => {
    try {
      if (!usuario.uid) {
        throw new Error('No hay UID de usuario');
      }

      console.log('Actualizando usuario en Firebase:', usuario.uid);
      
      await update(ref(db, `usuarios/${usuario.uid}`), {
        nombre: usuario.nombre,
        apellido: usuario.apellido,
        email: usuario.email,
        telefono: usuario.telefono || '',
        fotoPerfil: usuario.fotoPerfil || '', 
        esConductor: usuario.esConductor || false,
        rol: usuario.rol || 'usuario',
      });

      globalThis.usuarioActual = usuario;
      await AsyncStorage.setItem('usuarioActual', JSON.stringify(usuario));
      
      console.log('Usuario actualizado exitosamente');

      setTimeout(() => {
        fetch("https://pucecar-back.onrender.com/actualizar-usuario", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            uid: usuario.uid,
            email: usuario.email,
            nombre: usuario.nombre,
            apellido: usuario.apellido,
            fotoPerfil: usuario.fotoPerfil,
            telefono: usuario.telefono,
            esConductor: usuario.esConductor,
          }),
        }).catch(err => console.error("Error actualizando usuario en Render:", err));
      }, 0);

    } catch (error) {
      console.error('Error actualizando usuario:', error);
      throw error;
    }
  },

  obtenerUsuarioPorUid: async (uid: string): Promise<Usuario | null> => {
    try {
      const snapshot = await get(ref(db, `usuarios/${uid}`));
      if (snapshot.exists()) {
        return { uid, ...snapshot.val() };
      }
      return null;
    } catch (error) {
      console.error('Error obteniendo usuario por UID:', error);
      return null;
    }
  },

  // -------------------
  // Funciones para completar rutas
  // -------------------
  puedeCompletarRuta: (ruta: any): boolean => {
    return puedeCompletarRuta(ruta);
  },

  completarRutaManual: async (rutaId: string): Promise<boolean> => {
    return await completarRutaManual(rutaId);
  },

  // -------------------
  // Limpieza de reservas expiradas
  // -------------------
  limpiarReservasExpiradas: async (): Promise<number> => {
    return await limpiarReservasCanceladasExpiradas();
  },

  // -------------------
  // Función de reparación para rutas con formato ISO
  // -------------------
  repararRutasConFormatoISO: async (): Promise<number> => {
    try {
      console.log('🛠️ Reparando rutas con formato ISO...');
      const todasLasRutas = await Almacenamiento.obtenerTodasLasRutas();
      const ahora = new Date();
      
      let rutasReparadas = 0;

      for (const ruta of todasLasRutas) {
        if (ruta.activo === true && ruta.hora_salida && ruta.hora_salida.includes('T')) {
          try {
            const fechaSalida = new Date(ruta.hora_salida);
            const diferenciaMs = ahora.getTime() - fechaSalida.getTime();
            const diferenciaHoras = diferenciaMs / (1000 * 60 * 60);
            
            if (diferenciaHoras >= 2) {
              console.log(`🔧 Reparando ruta ${ruta.id} (ISO format, ${diferenciaHoras.toFixed(1)}h atrás)`);
              
              await Almacenamiento.desactivarRutaAutomaticamente(ruta.id);
              
              rutasReparadas++;
            }
          } catch (error) {
            console.error(`Error reparando ruta ${ruta.id}:`, error);
          }
        }
      }

      console.log(`✅ ${rutasReparadas} rutas reparadas (formato ISO)`);
      return rutasReparadas;
    } catch (error) {
      console.error('Error reparando rutas ISO:', error);
      return 0;
    }
  },

  // Función para calcular estado del viaje (exportada para uso en componentes)
  calcularEstadoViaje: (horaSalida: string): { estado: string, tiempoRestante?: number } => {
    return calcularEstadoViaje(horaSalida);
  },
};