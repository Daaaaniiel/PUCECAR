// index.js
import { child, get, push, ref, remove, set, update } from "firebase/database";
import { db } from "./db.js";

export const dbOps = {
  // Crear o actualizar conductor
  async crearConductor(data) {
    // Obtener todos los conductores
    const snapshot = await get(ref(db, "conductores"));
    const conductores = snapshot.exists() ? snapshot.val() : {};

    // Buscar por uid
    const existenteKey = Object.keys(conductores).find(
      key => conductores[key].uid === data.uid
    );

    if (existenteKey) {
      // Si existe, actualizar datos
      await update(ref(db, `conductores/${existenteKey}`), {
        ...data,
        fecha_actualizacion: new Date().toISOString()
      });

      // Asegurar que en usuarios quede esConductor: true
      await update(ref(db, `usuarios/${data.uid}`), { esConductor: true });

      return existenteKey;
    } else {
      // Si no existe, crear nuevo
      const nuevo = push(ref(db, "conductores"));
      await set(nuevo, {
        ...data,
        fecha_creacion: new Date().toISOString(),
        viajes_completados: 0,
        rating: 5
      });

      // Marcar como conductor en usuarios
      if (data.uid) {
        await update(ref(db, `usuarios/${data.uid}`), { esConductor: true });
      }

      return nuevo.key;
    }
  },

  // Crear pasajero
  async crearPasajero(data) {
    const nuevo = push(ref(db, "pasajeros"));
    await set(nuevo, {
      ...data,
      fecha_creacion: new Date().toISOString()
    });

    // Opcional: marcar en usuario que es pasajero
    if (data.uid) {
      await update(ref(db, `usuarios/${data.uid}`), { esPasajero: true });
    }

    return nuevo.key;
  },

  // Crear ruta
  async crearRuta(data) {
    const nuevo = push(ref(db, "rutas"));
    await set(nuevo, {
      ...data,
      fecha_creacion: new Date().toISOString(),
      activo: true
    });
    return nuevo.key;
  },

  // Reservar viaje
  async reservarViaje(data) {
    const nuevo = push(ref(db, "viajes"));
    await set(nuevo, {
      ...data,
      estado: "pendiente",
      fecha_reserva: new Date().toISOString()
    });
    return nuevo.key;
  },

  // Calificar viaje
  async calificarViaje(data) {
    const nuevo = push(ref(db, "calificaciones"));
    await set(nuevo, {
      ...data,
      fecha: new Date().toISOString()
    });
    return nuevo.key;
  },

  // Actualizar nodo
  async actualizarNodo(ruta, id, cambios) {
    await update(ref(db, `${ruta}/${id}`), cambios);
  },

  // Eliminar nodo
  async eliminarNodo(ruta, id) {
    await remove(ref(db, `${ruta}/${id}`));
  },

  // Obtener nodo por id
  async obtenerNodo(ruta, id) {
    const snapshot = await get(child(ref(db), `${ruta}/${id}`));
    return snapshot.exists() ? snapshot.val() : null;
  },

  // Listar todos los nodos de una ruta
  async listar(ruta) {
    const snapshot = await get(ref(db, ruta));
    return snapshot.exists() ? snapshot.val() : {};
  }
};
