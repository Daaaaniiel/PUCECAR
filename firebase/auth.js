// firebase/auth.js
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile
} from "firebase/auth";
import { ref, set } from "firebase/database";
import { v4 as uuidv4 } from "uuid";
import { auth, db } from "./db";

// Registrar un nuevo usuario
export async function registrarUsuario(email, password) {
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    const uid = cred.user.uid;

    // Generar ID único para empatar con el correo
    const idVerificacion = uuidv4();

    // Guardar el ID dentro del displayName
    await updateProfile(cred.user, {
      displayName: `verify-${idVerificacion}`
    });

    // Guardar usuario en Realtime Database
    await set(ref(db, `usuarios/${uid}`), {
      email,
      fecha_registro: new Date().toISOString(),
      idVerificacion
    });

    // Devolver info necesaria
    return { uid, idVerificacion };

  } catch (error) {
    console.error("Error al registrar usuario:", error);
    throw error;
  }
}

// Iniciar sesión
export async function iniciarSesion(email, password) {
  try {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    return cred.user.uid;
  } catch (error) {
    console.error("Error al iniciar sesión:", error);
    throw error;
  }
}

// Cerrar sesión
export async function cerrarSesion() {
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Error al cerrar sesión:", error);
    throw error;
  }
}
