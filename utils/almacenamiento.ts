// utils/almacenamiento.ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import { cerrarSesion } from "@/firebase/auth";
import { db } from "@/firebase/db";
import { dbOps } from "@/firebase/index";
import { get, ref } from "firebase/database";

// Interfaces para tipar datos
interface Usuario {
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

interface Ruta {
  id?: string;
  conductor_id: string;
  origen: string;
  destino: string;
  hora_salida: string;
  precio: number;
  activo?: boolean;
  fecha_creacion?: string;
}

// Extender globalThis con nuestra propiedad
declare global {
  var usuarioActual: Usuario | null;
}

// Inicializamos la propiedad si no existe
if (globalThis.usuarioActual === undefined) {
  globalThis.usuarioActual = null;
}

export const Almacenamiento = {
  // -------------------
  // Usuario actual
  // -------------------
  guardarUsuarioActual: async (usuario: Usuario) => {
    globalThis.usuarioActual = usuario;

    // Guardar también en AsyncStorage para persistencia
    try {
      await AsyncStorage.setItem('usuarioActual', JSON.stringify(usuario));
    } catch (error) {
      console.error('Error guardando usuario en AsyncStorage:', error);
    }

    // --- Enviar al backend Render ---
    try {
      await fetch("https://pucecar-back.onrender.com/registrar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uid: usuario.uid,
          email: usuario.email,
          nombre: usuario.nombre,
          apellido: usuario.apellido,
        }),
      });
    } catch (err) {
      console.error("Error enviando usuario a Render:", err);
    }
    await Almacenamiento.sincronizarUsuariosConRender();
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
  // Conductor
  // -------------------
  guardarConductor: async (conductor: Conductor) => {
    const usuarioActual = await Almacenamiento.obtenerUsuarioActual();
    if (!usuarioActual) throw new Error("No hay usuario logueado");

    const snapshot = await get(ref(db, "conductores"));
    if (snapshot.exists()) {
      const conductores: Record<string, Conductor> = snapshot.val();
      const existente = Object.entries(conductores).find(
        ([, c]) => c.usuario_id === usuarioActual.uid
      );
      if (existente) {
        const [id, data] = existente;
        return { id, ...(data as Conductor) };
      }
    }

    const conductorData: Conductor = {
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

    const id = await dbOps.crearConductor(conductorData);

    await dbOps.actualizarNodo("usuarios", usuarioActual.uid!, {
      rol: "conductor",
      esConductor: true,
    });

    await Almacenamiento.sincronizarUsuariosConRender();

    return { id, ...(conductorData as Conductor) };
  },

  obtenerConductor: async () => {
    const usuarioActual = await Almacenamiento.obtenerUsuarioActual();
    if (!usuarioActual) return null;

    const snapshot = await get(ref(db, "conductores"));
    if (!snapshot.exists()) return null;

    const conductores: Record<string, Conductor> = snapshot.val();

    // Buscar primero por usuario_id
    let encontrados = Object.entries(conductores).find(
      ([, c]) => c.usuario_id === usuarioActual.uid
    );

    // Si no se encuentra por UID, buscar por correo (autocamico)
    if (!encontrados) {
      encontrados = Object.entries(conductores).find(
        ([, c]) => (c as any).autocamico === usuarioActual.email
      );
    }

    if (!encontrados) return null;

    const [id, conductor] = encontrados;
    return { id, ...(conductor as Conductor) };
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
  // Rutas
  // -------------------
  guardarRuta: async (ruta: Ruta) => {
    const usuarioActual = await Almacenamiento.obtenerUsuarioActual();
    if (!usuarioActual) throw new Error("No hay usuario logueado");

    const conductor = await Almacenamiento.obtenerConductor();
    if (!conductor) throw new Error("No se encontró conductor asociado");

    const nuevaRuta: Ruta = {
      conductor_id: conductor.id!,
      origen: ruta.origen,
      destino: ruta.destino,
      hora_salida: ruta.hora_salida,
      precio: Number(ruta.precio),
      activo: true,
      fecha_creacion: new Date().toISOString(),
    };

    const id = await dbOps.crearRuta(nuevaRuta);
    return { id, ...(nuevaRuta as Ruta) };
  },

  obtenerRutas: async () => {
    const data = await dbOps.listar("rutas");
    if (!data) return [];
    return Object.entries(data).map(([id, ruta]) => ({ id, ...(ruta as Ruta) }));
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

      await fetch("https://pucecar-back.onrender.com/sync-usuarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(usuarios),
      });

    } catch (err) {
      console.error("Error sincronizando usuarios con Render:", err);
    }
  },

  // -------------------
  // Utilidades adicionales para React Native
  // -------------------
  limpiarTodo: async () => {
    try {
      globalThis.usuarioActual = null;
      await AsyncStorage.clear();
      console.log('Almacenamiento limpiado completamente');
    } catch (error) {
      console.error('Error limpiando almacenamiento:', error);
    }
  },

  // Verificar si hay sesión activa al iniciar la app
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
  }
};