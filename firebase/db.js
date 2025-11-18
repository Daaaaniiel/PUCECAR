// firebase/db.js
import { initializeApp } from "firebase/app";
import {
  get,
  getDatabase,
  push,
  ref,
  set,
  update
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

export { auth, db };



