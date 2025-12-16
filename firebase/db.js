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
  equalTo,
} from "firebase/database";

import ReactNativeAsyncStorage from "@react-native-async-storage/async-storage";
import { getReactNativePersistence, initializeAuth } from "firebase/auth";

// --- Configuración de Firebase ---
// Reemplaza con TU nueva configuración
const firebaseConfig = {
  apiKey: "AIzaSyDTEcMQgFHR9KwZGbi0RaN_XBwnDDs7ikI",
  authDomain: "pucecar-ff3e3.firebaseapp.com",
  databaseURL: "https://pucecar-ff3e3-default-rtdb.firebaseio.com",
  projectId: "pucecar-ff3e3",
  storageBucket: "pucecar-ff3e3.firebasestorage.app",
  messagingSenderId: "177377623789",
  appId: "1:177377623789:web:d7e21f317b433d072d16e4",
  measurementId: "G-68RS1B3BQ6"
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
  reservas: ref(db, "reservas"), 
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

  const pasajeroSnap = await get(ref(db, `pasajeros/${uid}`));
  if (!pasajeroSnap.exists()) {
    await set(ref(db, `pasajeros/${uid}`), {
      nombres,
      apellidos,
      email,
      telefono,
      usuario_id: uid,
      fecha_creacion: new Date().toISOString(),
    });
  }

  if (esConductor) {
    const conductorSnap = await get(ref(db, `conductores/${uid}`));
    if (!conductorSnap.exists()) {
      await set(ref(db, `conductores/${uid}`), {
        nombres,
        apellidos,
        email,
        telefono,
        usuario_id: uid,
        fecha_creacion: new Date().toISOString(),
        viajes_completados: 0,
        rating: 5,
      });
    }
  }

  await set(ref(db, `calificaciones/${uid}`), {});

  return { uid, ...usuarioData };
};

export const guardarRuta = async (ruta) => {
  const nuevoRef = push(refs.rutas);
  const datos = { ...ruta, creadoEn: Date.now() };
  await set(nuevoRef, datos);
  return { id: nuevoRef.key, ...datos };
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

// --- Conductores ---
export const crearConductor = async (conductorData) => {
  const nuevoRef = push(refs.conductores);
  await set(nuevoRef, conductorData);
  return nuevoRef.key;
};

export const actualizarConductor = async (conductorId, cambios) => {
  await update(ref(db, `conductores/${conductorId}`), cambios);
};

export const obtenerConductorPorId = async (conductorId) => {
  const snapshot = await get(ref(db, `conductores/${conductorId}`));
  return snapshot.exists() ? { id: conductorId, ...snapshot.val() } : null;
};

export const obtenerConductorPorUsuarioId = async (usuarioId) => {
  const q = query(refs.conductores, orderByChild("usuario_id"), equalTo(usuarioId));
  const snapshot = await get(q);

  if (snapshot.exists()) {
    const datos = snapshot.val();
    const id = Object.keys(datos)[0];
    return { id, ...datos[id] };
  }
  return null;
};

export const validarPlacaExistente = async (placa, usuarioIdExcluir = null) => {
  const q = query(refs.conductores, orderByChild("placa"), equalTo(placa));
  const snapshot = await get(q);

  if (!snapshot.exists()) return false;

  const lista = snapshot.val();

  if (usuarioIdExcluir) {
    for (const data of Object.values(lista)) {
      if (data.usuario_id !== usuarioIdExcluir) return true;
    }
    return false;
  }

  return true;
};

export const validarTelefonoExistente = async (telefono, usuarioIdExcluir = null) => {
  const q = query(refs.conductores, orderByChild("telefono"), equalTo(telefono));
  const snapshot = await get(q);

  if (!snapshot.exists()) return false;

  const lista = snapshot.val();

  if (usuarioIdExcluir) {
    for (const data of Object.values(lista)) {
      if (data.usuario_id !== usuarioIdExcluir) return true;
    }
    return false;
  }

  return true;
};

export const obtenerTodosConductores = async () => {
  const snapshot = await get(refs.conductores);
  if (!snapshot.exists()) return [];
  return Object.entries(snapshot.val()).map(([id, data]) => ({ id, ...data }));
};

export const usuarioTieneConductor = async (usuarioId) => {
  const conductor = await obtenerConductorPorUsuarioId(usuarioId);
  return conductor !== null;
};

export const actualizarRatingConductor = async (conductorId, nuevoRating) => {
  await update(ref(db, `conductores/${conductorId}`), { rating: nuevoRating });
};

export const incrementarViajesCompletados = async (conductorId) => {
  const conductor = await obtenerConductorPorId(conductorId);
  const nuevos = (conductor?.viajes_completados || 0) + 1;
  await update(ref(db, `conductores/${conductorId}`), {
    viajes_completados: nuevos,
  });
};

export const actualizarAsientosDisponibles = async (conductorId, asientos) => {
  await update(ref(db, `conductores/${conductorId}`), { asientos_disponibles: asientos });
};

<<<<<<< HEAD
  export const guardarReservaDB = async (reserva) => {
    try {
      const nuevoRef = push(refs.reservas);
      const datos = { 
        ...reserva,
        // ❌ ELIMINA 'creadoEn: Date.now()' 
        fechaCreacion: new Date().toISOString()
      };
      await set(nuevoRef, datos);
      return { id: nuevoRef.key, ...datos }; // ✅ Este ID es correcto
    } catch (error) {
      console.error('Error guardando reserva:', error);
      throw error;
    }
  };

  export const obtenerReservasPorUsuario = async (usuarioUid) => {
    try {
      const q = query(refs.reservas, orderByChild('usuarioUid'), equalTo(usuarioUid));
      const snapshot = await get(q);
      
      if (!snapshot.exists()) return [];
      
      return Object.entries(snapshot.val()).map(([id, reserva]) => ({
        id,
        ...reserva
      }));
    } catch (error) {
      console.error('Error obteniendo reservas del usuario:', error);
      return [];
    }
  };

  export const obtenerReservasPorConductorUid = async (conductorUid) => {
    try {
      const q = query(refs.reservas, orderByChild('conductorUid'), equalTo(conductorUid));
      const snapshot = await get(q);
      
      if (!snapshot.exists()) return [];
      
      return Object.entries(snapshot.val()).map(([id, reserva]) => ({
        id,
        ...reserva
      }));
    } catch (error) {
      console.error('Error obteniendo reservas del conductor:', error);
      return [];
    }
  };

  export const obtenerReservasPorRuta = async (rutaId) => {
    try {
      const q = query(refs.reservas, orderByChild('rutaId'), equalTo(rutaId));
      const snapshot = await get(q);
      
      if (!snapshot.exists()) return [];
      
      return Object.entries(snapshot.val()).map(([id, reserva]) => ({
        id,
        ...reserva
      }));
    } catch (error) {
      console.error('Error obteniendo reservas por ruta:', error);
      return [];
    }
  };

  export const actualizarEstadoReserva = async (reservaId, nuevoEstado) => {
    try {
      await update(ref(db, `reservas/${reservaId}`), { 
        estado: nuevoEstado,
        fechaActualizacion: new Date().toISOString()
      });
      return true;
    } catch (error) {
      console.error('Error actualizando estado de la reserva:', error);
      throw error;
    }
  };

export const eliminarReservaDB = async (reservaId) => {
  try {
    await remove(ref(db, `reservas/${reservaId}`));
    return true;
  } catch (error) {
    console.error('Error eliminando reserva:', error);
    throw error;
  }
};

=======
>>>>>>> cfaa910abacb0c3ad74ff7c9d531261b6f9a223e
export { auth, db };
