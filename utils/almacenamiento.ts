// utils/almacenamiento.ts

// Simulamos una base de datos local
let usuariosRegistrados: any[] = [];
let usuarioActual: any = null;

export const Almacenamiento = {
  // Usuarios
  guardarUsuario: (usuario: any) => {
    const existe = usuariosRegistrados.find(u => u.email === usuario.email);
    if (existe) {
      throw new Error('Ya existe un usuario con este correo');
    }
    usuariosRegistrados.push(usuario);
    return usuario;
  },

  obtenerUsuarioPorEmail: (email: string) => {
    return usuariosRegistrados.find(u => u.email === email);
  },

  verificarCredenciales: (email: string, password: string) => {
    return usuariosRegistrados.find(u => u.email === email && u.password === password);
  },

  // Sesión
  guardarUsuarioActual: (usuario: any) => {
    usuarioActual = usuario;
  },

  obtenerUsuarioActual: () => {
    return usuarioActual;
  },

  cerrarSesion: () => {
    usuarioActual = null;
  },

  // Conductor - AHORA ASOCIADO AL USUARIO ACTUAL
  guardarConductor: (conductor: any) => {
    if (!usuarioActual) {
      throw new Error('No hay usuario logueado');
    }
    
    // Buscar el usuario actual en el array y actualizar su información de conductor
    const usuarioIndex = usuariosRegistrados.findIndex(u => u.email === usuarioActual.email);
    if (usuarioIndex !== -1) {
      usuariosRegistrados[usuarioIndex] = {
        ...usuariosRegistrados[usuarioIndex],
        conductor: conductor
      };
      // También actualizar el usuario actual
      usuarioActual = {
        ...usuarioActual,
        conductor: conductor
      };
    }
    return conductor;
  },

  obtenerConductor: () => {
    if (!usuarioActual) {
      return null;
    }
    
    // Buscar el usuario actual para obtener su información de conductor
    const usuario = usuariosRegistrados.find(u => u.email === usuarioActual.email);
    return usuario?.conductor || null;
  },

  // Rutas
  guardarRuta: (ruta: any) => {
    // Aquí guardarías las rutas del conductor
  },

  obtenerRutas: () => {
    // Aquí obtendrías las rutas disponibles
    return [];
  },

  // Para debugging
  obtenerTodosUsuarios: () => {
    return usuariosRegistrados;
  },

  // Limpiar datos de conductor al cerrar sesión
  limpiarConductor: () => {
    // No necesitamos limpiar nada aquí porque usamos el usuario actual
  }
};