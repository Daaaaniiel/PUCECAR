// utils/almacenamiento.ts
import { cerrarSesion, iniciarSesion } from "@/firebase/auth";
import { db, registrarUsuarioCompleto } from "@/firebase/db";
import { dbOps } from "@/firebase/index";
import { child, get, ref } from "firebase/database";

// Interfaces para tipar datos
interface Usuario {
  uid?: string;
  nombres: string;
  apellidos: string;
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
  autocamico?: string; // <-- agregado para la búsqueda por correo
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
  guardarUsuarioActual: (usuario: Usuario) => {
    globalThis.usuarioActual = usuario;
  },

  obtenerUsuarioActual: (): Usuario | null => {
    return globalThis.usuarioActual;
  },

  cerrarSesion: async () => {
    await cerrarSesion();
    globalThis.usuarioActual = null;
  },

  // -------------------
  // Conductor
  // -------------------
  guardarConductor: async (conductor: Conductor) => {
    const usuarioActual = Almacenamiento.obtenerUsuarioActual();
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
      autocamico: usuarioActual.email, // <-- guardamos el email en autocamico
    };

    const id = await dbOps.crearConductor(conductorData);

    await dbOps.actualizarNodo("usuarios", usuarioActual.uid!, {
      rol: "conductor",
      esConductor: true,
    });

    return { id, ...(conductorData as Conductor) };
  },

  obtenerConductor: async () => {
    const usuarioActual = Almacenamiento.obtenerUsuarioActual();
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
  
  limpiarConductor: () => {},

  // -------------------
  // Rutas
  // -------------------
  guardarRuta: async (ruta: Ruta) => {
    const usuarioActual = Almacenamiento.obtenerUsuarioActual();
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
};
