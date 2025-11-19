// firebase/db.js
import { initializeApp } from "firebase/app";
import {
  get,
  getDatabase,
  push,
  ref,
  set,
  update,
  query,
  orderByChild,
  equalTo
} from "firebase/database";

import ReactNativeAsyncStorage from "@react-native-async-storage/async-storage";
import { getReactNativePersistence, initializeAuth } from "firebase/auth";

// --- Configuración de Firebase ---
const firebaseConfig = {
  apiKey: "AIzaSyDTEcMQgFHR9KwZGbi0RaN_XBwnDDs7ikI",
  authDomain: "pucecar-ff3e3.firebaseapp.com",
  projectId: "pucecar-ff3e3",
  storageBucket: "pucecar-ff3e3.firebasestorage.app",
  messagingSenderId: "177377623789",
  appId: "1:177377623789:web:d7e21f317b433d072d16e4",
  measurementId: "G-68RS1B3BQ6",
  databaseURL: "https://pucecar-ff3e3-default-rtdb.firebaseio.com/",
};

// --- Inicialización ---
const app = initializeApp(firebaseConfig);
const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(ReactNativeAsyncStorage),
});
const db = getDatabase(app);

// --- Referencias globales ---
export const refs = {
  usuarios: ref(db, "usuarios"),
  conductores: ref(db, "conductores"),
  pasajeros: ref(db, "pasajeros"),
  rutas: ref(db, "rutas"),
  viajes: ref(db, "viajes"),
  calificaciones: ref(db, "calificaciones"),
  tokens: ref(db, "tokens"), 
};

// --- Funciones CRUD ---

export const guardarUsuario = async (uid, usuario) => {
  const snapshot = await get(ref(db, `usuarios/${uid}`));

  if (snapshot.exists()) {
    throw new Error("Ya existe un usuario con este UID");
  }

  await set(ref(db, `usuarios/${uid}`), usuario);
  return { id: uid, ...usuario };
};

export const registrarUsuarioCompleto = async ({
  uid,
  idVerificacion,
  nombres,
  apellidos,
  email,
  password,
  telefono,
  fotoPerfil,
  esConductor,
}) => {
  const usuarioData = {
    nombres,
    apellidos,
    email,
    password,
    telefono,
    rol: esConductor ? "conductor" : "pasajero",
    esConductor: !!esConductor,
    fotoPerfil: fotoPerfil || "",
    fechaRegistro: new Date().toISOString(),
    idVerificacion,
  };

  await guardarUsuario(uid, usuarioData);

  // Crear pasajero si no existe
  const pasajeroSnap = await get(ref(db, `pasajeros/${uid}`));
  if (!pasajeroSnap.exists()) {
    const pasajeroData = {
      nombres,
      apellidos,
      email,
      telefono,
      usuario_id: uid,
      fecha_creacion: new Date().toISOString(),
    };
    await set(ref(db, `pasajeros/${uid}`), pasajeroData);
  }

  // Crear conductor si aplica
  if (esConductor) {
    const conductorSnap = await get(ref(db, `conductores/${uid}`));
    if (!conductorSnap.exists()) {
      const conductorData = {
        nombres,
        apellidos,
        email,
        telefono,
        usuario_id: uid,
        fecha_creacion: new Date().toISOString(),
        viajes_completados: 0,
        rating: 5,
      };
      await set(ref(db, `conductores/${uid}`), conductorData);
    }
  }

  // Inicializar calificaciones vacías
  await set(ref(db, `calificaciones/${uid}`), {});

  return { uid, ...usuarioData };
};

export const guardarRuta = async (ruta) => {
  const nuevoRef = push(refs.rutas);
  await set(nuevoRef, ruta);
  return { id: nuevoRef.key, ...ruta };
};

export const guardarViaje = async (viaje) => {
  const nuevoRef = push(refs.viajes);
  await set(nuevoRef, viaje);
  return { id: nuevoRef.key, ...viaje };
};

export const guardarCalificacion = async (calificacion) => {
  const nuevoRef = push(refs.calificaciones);
  await set(nuevoRef, calificacion);
  return { id: nuevoRef.key, ...calificacion };
};

export const actualizarNodo = async (ruta, id, cambios) => {
  await update(ref(db, `${ruta}/${id}`), cambios);
};

export const obtenerNodo = async (ruta, id) => {
  const snapshot = await get(ref(db, `${ruta}/${id}`));
  return snapshot.exists() ? snapshot.val() : null;
};

export const listar = async (ruta) => {
  const snapshot = await get(ref(db, ruta));
  return snapshot.exists() ? snapshot.val() : {};
};

// --- Funciones específicas para conductores ---

/**
 * Crea un nuevo conductor en la base de datos
 */
export const crearConductor = async (conductorData) => {
  const nuevoRef = push(refs.conductores);
  await set(nuevoRef, conductorData);
  return nuevoRef.key;
};

/**
 * Actualiza un conductor existente
 */
export const actualizarConductor = async (conductorId, cambios) => {
  await update(ref(db, `conductores/${conductorId}`), cambios);
};

/**
 * Obtiene un conductor por su ID
 */
export const obtenerConductorPorId = async (conductorId) => {
  const snapshot = await get(ref(db, `conductores/${conductorId}`));
  return snapshot.exists() ? { id: conductorId, ...snapshot.val() } : null;
};

/**
 * Obtiene un conductor por el ID de usuario
 */
export const obtenerConductorPorUsuarioId = async (usuarioId) => {
  const q = query(refs.conductores, orderByChild("usuario_id"), equalTo(usuarioId));
  const snapshot = await get(q);
  
  if (snapshot.exists()) {
    const conductores = snapshot.val();
    const conductorId = Object.keys(conductores)[0];
    return { id: conductorId, ...conductores[conductorId] };
  }
  return null;
};

/**
 * Obtiene un conductor por email (autocamico)
 */
export const obtenerConductorPorEmail = async (email) => {
  const q = query(refs.conductores, orderByChild("autocamico"), equalTo(email));
  const snapshot = await get(q);
  
  if (snapshot.exists()) {
    const conductores = snapshot.val();
    const conductorId = Object.keys(conductores)[0];
    return { id: conductorId, ...conductores[conductorId] };
  }
  return null;
};

// --- Funciones de validación para placas y teléfonos ---

/**
 * Valida si una placa ya existe en la base de datos
 * @param {string} placa - La placa a validar
 * @param {string} usuarioIdExcluir - Opcional: ID de usuario a excluir (para edición)
 * @returns {Promise<boolean>} True si la placa existe, false si no
 */
export const validarPlacaExistente = async (placa, usuarioIdExcluir = null) => {
  try {
    const q = query(refs.conductores, orderByChild("placa"), equalTo(placa));
    const snapshot = await get(q);
    
    if (snapshot.exists()) {
      const conductores = snapshot.val();
      
      // Si se proporciona usuarioIdExcluir, verificar si la placa pertenece a otro conductor
      if (usuarioIdExcluir) {
        for (const [conductorId, conductorData] of Object.entries(conductores)) {
          if (conductorData.usuario_id !== usuarioIdExcluir) {
            return true; // Placa existe y pertenece a otro conductor
          }
        }
        return false; // Placa existe pero pertenece al mismo usuario
      }
      return true; // Placa existe (para nuevo registro)
    }
    return false;
  } catch (error) {
    console.error("Error validando placa:", error);
    return false;
  }
};

/**
 * Valida si un teléfono ya existe en la base de datos
 * @param {string} telefono - El teléfono a validar
 * @param {string} usuarioIdExcluir - Opcional: ID de usuario a excluir (para edición)
 * @returns {Promise<boolean>} True si el teléfono existe, false si no
 */
export const validarTelefonoExistente = async (telefono, usuarioIdExcluir = null) => {
  try {
    const q = query(refs.conductores, orderByChild("telefono"), equalTo(telefono));
    const snapshot = await get(q);
    
    if (snapshot.exists()) {
      const conductores = snapshot.val();
      
      // Si se proporciona usuarioIdExcluir, verificar si el teléfono pertenece a otro conductor
      if (usuarioIdExcluir) {
        for (const [conductorId, conductorData] of Object.entries(conductores)) {
          if (conductorData.usuario_id !== usuarioIdExcluir) {
            return true; // Teléfono existe y pertenece a otro conductor
          }
        }
        return false; // Teléfono existe pero pertenece al mismo usuario
      }
      return true; // Teléfono existe (para nuevo registro)
    }
    return false;
  } catch (error) {
    console.error("Error validando teléfono:", error);
    return false;
  }
};

/**
 * Obtiene todos los conductores
 */
export const obtenerTodosConductores = async () => {
  const snapshot = await get(refs.conductores);
  if (!snapshot.exists()) return [];
  
  const conductores = snapshot.val();
  return Object.entries(conductores).map(([id, data]) => ({ id, ...data }));
};

/**
 * Verifica si un usuario ya tiene un conductor registrado
 */
export const usuarioTieneConductor = async (usuarioId) => {
  const conductor = await obtenerConductorPorUsuarioId(usuarioId);
  return conductor !== null;
};

// --- Funciones para operaciones específicas ---

/**
 * Actualiza el rating de un conductor
 */
export const actualizarRatingConductor = async (conductorId, nuevoRating) => {
  await update(ref(db, `conductores/${conductorId}`), { rating: nuevoRating });
};

/**
 * Incrementa el contador de viajes completados
 */
export const incrementarViajesCompletados = async (conductorId) => {
  const conductor = await obtenerConductorPorId(conductorId);
  if (conductor) {
    const nuevosViajes = (conductor.viajes_completados || 0) + 1;
    await update(ref(db, `conductores/${conductorId}`), { 
      viajes_completados: nuevosViajes 
    });
  }
};

/**
 * Actualiza los asientos disponibles de un conductor
 */
export const actualizarAsientosDisponibles = async (conductorId, asientos) => {
  await update(ref(db, `conductores/${conductorId}`), { 
    asientos_disponibles: asientos 
  });
};

export { auth, db };