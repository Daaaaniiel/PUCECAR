// utils/almacenamiento.ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import { cerrarSesion } from "@/firebase/auth";
import { db } from "@/firebase/db";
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
  fotoPerfil?: string; // Ahora será Base64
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

interface Ruta {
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
    console.error('Error obteniendo todas las rutas:', error);
    return [];
  }
};

// Función para convertir imagen a Base64
  const convertirImagenABase64 = async (uri: string): Promise<string> => {
    try {
      console.log('🔄 Convirtiendo imagen a Base64...');
      
      // USAR API LEGACY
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
      
      // Reducir tamaño y comprimir
      const manipResult = await ImageManipulator.manipulateAsync(
        uri,
        [{ resize: { width: 400, height: 400 } }],
        { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG }
      );
      
      console.log('✅ Imagen optimizada, convirtiendo a Base64...');
      return await convertirImagenABase64(manipResult.uri);
    } catch (error) {
      console.error('❌ Error optimizando imagen:', error);
      // Si falla la optimización, intentar con la imagen original
      return await convertirImagenABase64(uri);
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
        .filter(ruta => ruta.activo !== false); // SOLO RUTAS ACTIVAS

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
        .filter(ruta => ruta.activo !== false); // SOLO RUTAS ACTIVAS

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
      
      // Optimizar y convertir a Base64
      const imagenBase64 = await optimizarYConvertirImagen(uri);
      
      console.log('✅ Imagen procesada, guardando en Realtime Database...');
      
      // Guardar en Realtime Database
      const updates: any = {};
      updates[`usuarios/${usuario.uid}/fotoPerfil`] = imagenBase64;
      
      await update(ref(db), updates);
      
      console.log('✅ Foto guardada en Realtime Database');
      
      // Actualizar usuario local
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
    // Verificar cada hora (300,000 ms)
    const intervalo = setInterval(() => {
      Almacenamiento.verificarYDesactivarRutasExpiradas();
    }, 60 * 60 * 1000);

    // Verificar inmediatamente al iniciar
    Almacenamiento.verificarYDesactivarRutasExpiradas();

    return intervalo; // Para poder limpiar el intervalo si es necesario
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
      
      // Convertir la hora de salida a Date
      const [horas, minutos] = ruta.hora_salida.split(':').map(Number);
      const hoy = new Date(fechaReferencia);
      
      // Crear fecha de salida (hoy a la hora programada)
      const fechaSalida = new Date(hoy);
      fechaSalida.setHours(horas, minutos, 0, 0);
      
      // Si la hora programada es anterior a la hora actual, asumimos que es para hoy
      // Si es posterior, podría ser para mañana, pero por simplicidad asumimos hoy
      const fechaExpiracion = new Date(fechaSalida);
      fechaExpiracion.setHours(fechaSalida.getHours() + 1); // +1 hora
      
      return fechaExpiracion < fechaReferencia;
    } catch (error) {
      console.error('Error calculando expiración de ruta:', error);
      return false;
    }
  },

  desactivarRutaAutomaticamente: async (rutaId: string) => {
    try {
      await update(ref(db, `rutas/${rutaId}`), { 
        activo: false,
        motivo_desactivacion: 'expirada_automaticamente',
        fecha_desactivacion: new Date().toISOString()
      });
      console.log(`🕒 Ruta ${rutaId} desactivada automáticamente por expiración`);
    } catch (error) {
      console.error('Error desactivando ruta automáticamente:', error);
    }
  },

  // -------------------
  // Obtener rutas del conductor (activas e inactivas)
  // -------------------
  obtenerRutasConductor: async (): Promise<{ activas: any[], historial: any[] }> => {
    try {
      const conductor = await Almacenamiento.obtenerConductor();
      if (!conductor) return { activas: [], historial: [] };

      const todasLasRutas = await Almacenamiento.obtenerTodasLasRutas();
      
      const rutasConductor = todasLasRutas.filter(ruta => 
        ruta.conductor_id === conductor.usuario_id || ruta.placa === conductor.placa
      );

      // Separar en activas e inactivas
      const activas = rutasConductor.filter(ruta => ruta.activo === true);
      const historial = rutasConductor.filter(ruta => ruta.activo === false);

      return { activas, historial };
    } catch (error) {
      console.error('Error obteniendo rutas del conductor:', error);
      return { activas: [], historial: [] };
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
      // Backend Render - sin await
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

      // Sincronización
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

      // Verificar propiedad
      const esPropietario = 
        rutaExistente.conductor_id === conductor.usuario_id || 
        rutaExistente.placa === conductor.placa;
      
      if (!esPropietario) {
        throw new Error("No tienes permiso para eliminar esta ruta");
      }

      // Desactivar la ruta con motivo
      await update(ref(db, `rutas/${rutaId}`), { 
        activo: false,
        motivo_desactivacion: 'eliminada_por_conductor',
        fecha_desactivacion: new Date().toISOString()
      });
      console.log(`Ruta ${rutaId} desactivada correctamente`);

    } catch (error) {
      console.error('Error eliminando ruta:', error);
      throw error;
    }
  },

  obtenerUsuarioActual: async (): Promise<Usuario | null> => {
    // Si ya está en memoria, devolverlo
    if (globalThis.usuarioActual) {
      return globalThis.usuarioActual;
    }

    // Si no, intentar cargar desde AsyncStorage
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
    
    // Limpiar también de AsyncStorage
    try {
      await AsyncStorage.multiRemove(['usuarioActual', 'oobCode', 'uid']);
    } catch (error) {
      console.error('Error limpiando AsyncStorage en logout:', error);
    }
  },

  // -------------------
  // OOB Code para verificación de correo - CORREGIDO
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

  // -------------------
  // Conductor (VERSIÓN COMPLETA del primer archivo)
  // -------------------
  guardarConductor: async (conductor: Conductor) => {
    const usuarioActual = await Almacenamiento.obtenerUsuarioActual();
    if (!usuarioActual) throw new Error("No hay usuario logueado");

    console.log('🔍 Buscando conductor existente para usuario:', usuarioActual.uid);

    // Buscar si ya existe un conductor para este usuario
    const snapshot = await get(ref(db, "conductores"));
    let conductorExistente = null;
    let conductorId: string;

    if (snapshot.exists()) {
      const conductores: Record<string, Conductor> = snapshot.val();
      
      // Buscar por usuario_id
      const encontrado = Object.entries(conductores).find(
        ([, c]) => c.usuario_id === usuarioActual.uid
      );

      if (encontrado) {
        conductorExistente = { id: encontrado[0], ...encontrado[1] };
        console.log('✅ Conductor existente encontrado:', conductorExistente.id);
      }
    }

    if (conductorExistente) {
      // ✅ ACTUALIZAR CONDUCTOR EXISTENTE
      conductorId = conductorExistente.id;
      
      console.log('🔄 Actualizando conductor existente:', conductorId);
      
      // Crear datos actualizados sin el campo id
      const datosActualizados = {
        ...conductorExistente,
        ...conductor,
        usuario_id: usuarioActual.uid!,
        fecha_actualizacion: new Date().toISOString(),
        fecha_creacion: conductorExistente.fecha_creacion
      };

      // Remover el campo id para evitar duplicación
      const { id, ...datosParaGuardar } = datosActualizados as any;

      await set(ref(db, `conductores/${conductorId}`), datosParaGuardar);
      console.log('✅ Conductor actualizado correctamente:', conductorId);
      
      return { id: conductorId, ...datosParaGuardar };
    } else {
      // ✅ CREAR NUEVO CONDUCTOR - DEJAR QUE FIREBASE ASIGNE EL ID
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

      // Crear nueva referencia y dejar que Firebase asigne el ID automáticamente
      const nuevoRef = push(ref(db, 'conductores'));
      await set(nuevoRef, conductorData);
      
      // Obtener el ID que Firebase asignó automáticamente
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

    // Buscar por usuario_id primero
    let encontrado = Object.entries(conductores).find(
      ([, c]) => c.usuario_id === usuarioActual.uid
    );

    // Si no se encuentra, buscar por autocamico (email)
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
      // ✅ Asegurar que tenemos usuario_id
      usuario_id: conductor.usuario_id || usuarioActual.uid
    };
  },

  limpiarConductor: async () => {
    // Limpiar conductor del almacenamiento local si es necesario
    try {
      await AsyncStorage.removeItem('conductor');
    } catch (error) {
      console.error('Error limpiando conductor:', error);
    }
  },

  // -------------------
  // Rutas - CORREGIDO PROBLEMA DE EDICIÓN
  // -------------------
  obtenerRutaPorId: async (rutaId: string): Promise<any> => {
    return await obtenerRutaPorId(rutaId);
  },
  
  // FUNCIÓN GUARDAR RUTA CORREGIDA - SIN ERROR DE FECHA_CREACION
  guardarRuta: async (ruta: any) => {
    const usuarioActual = await Almacenamiento.obtenerUsuarioActual();
    if (!usuarioActual) throw new Error("No hay usuario logueado");

    const conductor = await Almacenamiento.obtenerConductor();
    if (!conductor) throw new Error("No se encontró conductor asociado");

    // OBTENER TODAS LAS RUTAS para validación
    const todasLasRutas = await obtenerTodasLasRutas();

    // SOLO PARA CREACIÓN (sin ID): Verificar si ya tiene ruta activa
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

    // PREPARAR DATOS EN FORMATO EXACTO - EVITAR UNDEFINED
    const datosRuta: any = {
      // IDENTIFICACIÓN DEL CONDUCTOR
      conductor_id: conductor.usuario_id,
      conductor: `${conductor.nombres} ${conductor.apellidos}`,
      placa: conductor.placa,

      // DATOS DEL VEHÍCULO (desde conductor)
      modeloCarro: conductor.marca_auto || 'Vehículo',
      colorCarro: conductor.color_auto,
      telefono: conductor.telefono,
      rating: conductor.rating || 5,

      // DATOS BÁSICOS DE LA RUTA
      origen: ruta.origen || '',
      destino: ruta.destino || '',
      hora_salida: ruta.hora_salida || '',
      precio: ruta.precio || `$${(ruta.precio_numero || 0).toFixed(2)}`,
      precio_numero: ruta.precio_numero || parseFloat(ruta.precio) || 0,
      activo: true,
      
      // DATOS ADICIONALES DE LA RUTA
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
      // EDICIÓN: Verificar que el conductor sea dueño de la ruta
      const rutaExistente = await obtenerRutaPorId(ruta.id);
      
      if (!rutaExistente) {
        throw new Error("No se encontró la ruta a editar");
      }

      // Validar propiedad por conductor_id O placa
      const esPropietario = 
        rutaExistente.conductor_id === conductor.usuario_id || 
        rutaExistente.placa === conductor.placa;
      
      if (!esPropietario) {
        throw new Error("No tienes permiso para editar esta ruta");
      }

      // MANTENER campos existentes importantes
      datosRuta.activo = rutaExistente.activo !== false;
      datosRuta.fecha_creacion = rutaExistente.fecha_creacion || new Date().toISOString();
      
      id = ruta.id;
      
      // CORRECCIÓN: Usar set en lugar de update para evitar problemas con undefined
      await set(ref(db, `rutas/${id}`), datosRuta);
    } else {
      // CREACIÓN: Nueva ruta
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
  guardarReserva: async (reserva: any): Promise<boolean> => {
    try {
      console.log('Guardando reserva:', reserva);
      
      const usuario = await Almacenamiento.obtenerUsuarioActual();
      if (!usuario) {
        throw new Error('No hay usuario logueado');
      }

      // Obtener reservas existentes
      const reservasExistentes = await Almacenamiento.obtenerMisReservas();
      
      // Verificar si ya existe una reserva para esta ruta
      const reservaExistente = reservasExistentes.find(r => 
        r.rutaId === reserva.rutaId && r.estado === 'confirmada'
      );
      
      if (reservaExistente) {
        throw new Error('Ya tienes una reserva activa para esta ruta');
      }

      // Agregar la nueva reserva
      const nuevasReservas = [reserva, ...reservasExistentes];
      
      // Guardar en AsyncStorage
      await AsyncStorage.setItem(
        `reservas_${usuario.uid}`, 
        JSON.stringify(nuevasReservas)
      );
      
      console.log('Reserva guardada exitosamente:', reserva.id);
      return true;
    } catch (error) {
      console.error('Error guardando reserva:', error);
      throw error;
    }
  },

  obtenerMisReservas: async (): Promise<any[]> => {
    try {
      const usuario = await Almacenamiento.obtenerUsuarioActual();
      if (!usuario) return [];

      const reservasString = await AsyncStorage.getItem(`reservas_${usuario.uid}`);
      
      if (!reservasString) return [];
      
      const reservas = JSON.parse(reservasString);
      console.log('Reservas obtenidas:', reservas.length);
      return reservas;
    } catch (error) {
      console.error('Error obteniendo reservas:', error);
      return [];
    }
  },

  eliminarReserva: async (reservaId: string): Promise<boolean> => {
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
  
  // -------------------
  // Actualizar usuario
  // -------------------
  actualizarUsuario: async (usuario: Usuario): Promise<void> => {
    try {
      if (!usuario.uid) {
        throw new Error('No hay UID de usuario');
      }

      console.log('Actualizando usuario en Firebase:', usuario.uid);
      
      // Actualizar en Firebase Realtime Database
      await update(ref(db, `usuarios/${usuario.uid}`), {
        nombre: usuario.nombre,
        apellido: usuario.apellido,
        email: usuario.email,
        telefono: usuario.telefono || '',
        fotoPerfil: usuario.fotoPerfil || '', 
        esConductor: usuario.esConductor || false,
        rol: usuario.rol || 'usuario',
        // No actualizamos password por seguridad
      });

      // También actualizar en AsyncStorage
      globalThis.usuarioActual = usuario;
      await AsyncStorage.setItem('usuarioActual', JSON.stringify(usuario));
      
      console.log('Usuario actualizado exitosamente');

      // Sincronizar con el backend Render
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

  actualizarAsientosRuta: async (rutaId: string, nuevosAsientos: number): Promise<void> => {
    try {
      console.log(`Actualizando asientos para ruta ${rutaId}: ${nuevosAsientos}`);
      
      const rutaRef = ref(db, `rutas/${rutaId}`);
      
      // Actualizar solo el campo de asientos disponibles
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
};