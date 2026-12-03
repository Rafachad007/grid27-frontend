import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  Image,
  Modal,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';

interface Categoria {
  id: number;
  nombre: string;
  descripcion?: string | null;
}

interface Variante {
  id: number;
  producto?: number;
  talla: string;
  stock: number;
}

interface ImagenProducto {
  id: number;
  producto?: number;
  imagen: string;
}

interface Producto {
  id: number;
  nombre: string;
  descripcion: string;
  precio: string;
  categoria?: Categoria;
  variantes: Variante[];
  stock_total: number;
  imagenes: ImagenProducto[];
}

interface DetalleOrden {
  id: number;
  producto_nombre: string;
  talla: string;
  cantidad: number;
  precio_unitario: string;
}

interface AdminOrden {
  id: number;
  usuario_username?: string;
  fecha: string;
  direccion_envio: string;
  total: string;
  estado: 'CONFIRMADA' | 'ENVIADA' | 'ENTREGADA' | string;
  detalles: DetalleOrden[];
}

interface AdminUsuario {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  is_staff: boolean;
  is_superuser: boolean;
  is_active: boolean;
  date_joined: string;
}

type AdminTab = 'categorias' | 'productos' | 'ordenes' | 'usuarios';

const TALLAS_DISPONIBLES = ['S', 'M', 'L', 'XL', 'U'];
const ESTADOS_ORDEN = ['CONFIRMADA', 'ENVIADA', 'ENTREGADA'] as const;

export default function AdminPanelScreen() {
  const router = useRouter();
  const { username: currentUsername, isAuthenticated, isAdmin, loadingAuth, refreshProfile } =
    useAuth();
  const { colors } = usePreferences();

  const [tabActiva, setTabActiva] = useState<AdminTab>('productos');
  const [cargando, setCargando] = useState(true);
  const [aviso, setAviso] = useState<string | null>(null);

  // Datos
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [ordenes, setOrdenes] = useState<AdminOrden[]>([]);
  const [usuarios, setUsuarios] = useState<AdminUsuario[]>([]);

  // Buscadores y filtros
  const [busquedaProd, setBusquedaProd] = useState('');
  const [busquedaOrden, setBusquedaOrden] = useState('');
  const [filtroEstadoOrden, setFiltroEstadoOrden] = useState<string>('TODAS');
  const [busquedaUsuario, setBusquedaUsuario] = useState('');
  const [actualizandoOrdenId, setActualizandoOrdenId] = useState<number | null>(null);

  // Modal Categoría
  const [modalCatVisible, setModalCatVisible] = useState(false);
  const [catEditando, setCatEditando] = useState<Categoria | null>(null);
  const [catNombre, setCatNombre] = useState('');
  const [catDescripcion, setCatDescripcion] = useState('');
  const [guardandoCat, setGuardandoCat] = useState(false);

  // Modal Producto
  const [modalProdVisible, setModalProdVisible] = useState(false);
  const [prodEditando, setProdEditando] = useState<Producto | null>(null);
  const [prodNombre, setProdNombre] = useState('');
  const [prodPrecio, setProdPrecio] = useState('');
  const [prodDescripcion, setProdDescripcion] = useState('');
  const [prodCategoriaId, setProdCategoriaId] = useState<number | null>(null);
  const [guardandoProd, setGuardandoProd] = useState(false);

  // Modal Tallas y Stock
  const [productoTallas, setProductoTallas] = useState<Producto | null>(null);
  const [stockInputs, setStockInputs] = useState<Record<string, string>>({});
  const [guardandoTalla, setGuardandoTalla] = useState<string | null>(null);

  // Modal Imágenes
  const [productoFotos, setProductoFotos] = useState<Producto | null>(null);
  const [subiendoFoto, setSubiendoFoto] = useState(false);

  // Modal Usuario
  const [modalUsrVisible, setModalUsrVisible] = useState(false);
  const [usrEditando, setUsrEditando] = useState<AdminUsuario | null>(null);
  const [usrUsername, setUsrUsername] = useState('');
  const [usrEmail, setUsrEmail] = useState('');
  const [usrFirstName, setUsrFirstName] = useState('');
  const [usrLastName, setUsrLastName] = useState('');
  const [usrPassword, setUsrPassword] = useState('');
  const [mostrarUsrPass, setMostrarUsrPass] = useState(false);
  const [usrIsStaff, setUsrIsStaff] = useState(false);
  const [usrIsSuperuser, setUsrIsSuperuser] = useState(false);
  const [usrIsActive, setUsrIsActive] = useState(true);
  const [guardandoUsr, setGuardandoUsr] = useState(false);

  // Modal Confirmación de Borrado
  const [confirmDelete, setConfirmDelete] = useState<{
    titulo: string;
    mensaje: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [eliminando, setEliminando] = useState(false);

  const [errorModal, setErrorModal] = useState<string | null>(null);

  const mostrarToast = (texto: string) => {
    setAviso(texto);
    setTimeout(() => setAviso(null), 2600);
  };

  const extraerError = (err: any, fallback: string) => {
    const data = err?.response?.data;
    if (!data) return fallback;
    if (typeof data === 'string') return data;
    if (data.detail) return data.detail;
    const primeraLlave = Object.keys(data)[0];
    if (primeraLlave) {
      const val = data[primeraLlave];
      return Array.isArray(val) ? `${primeraLlave}: ${val[0]}` : String(val);
    }
    return fallback;
  };

  const cargarTodo = useCallback(async () => {
    if (!isAuthenticated || !isAdmin) {
      setCargando(false);
      return;
    }

    setCargando(true);
    try {
      const [resCat, resProd, resOrd, resUsr] = await Promise.all([
        api.get('/categorias/'),
        api.get('/productos/', { params: { page_size: 50, ordering: '-id' } }),
        api.get('/ordenes/'),
        api.get('/usuarios/'),
      ]);

      const listaCat: Categoria[] = resCat.data.results ? resCat.data.results : resCat.data;
      const listaProd: Producto[] = resProd.data.results ? resProd.data.results : resProd.data;
      const listaOrd: AdminOrden[] = resOrd.data.results ? resOrd.data.results : resOrd.data;
      const listaUsr: AdminUsuario[] = resUsr.data.results ? resUsr.data.results : resUsr.data;

      setCategorias(listaCat);
      setProductos(listaProd);
      setOrdenes(listaOrd);
      setUsuarios(listaUsr);

      setProductoTallas((prev) =>
        prev ? listaProd.find((p) => p.id === prev.id) || null : null
      );
      setProductoFotos((prev) =>
        prev ? listaProd.find((p) => p.id === prev.id) || null : null
      );
    } catch (error) {
      console.error('Error al cargar panel admin:', error);
      mostrarToast('No se pudieron cargar los datos del servidor.');
    } finally {
      setCargando(false);
    }
  }, [isAuthenticated, isAdmin]);

  useEffect(() => {
    cargarTodo();
  }, [cargarTodo]);

  // ---------------- CATEGORÍAS ----------------
  const abrirModalCategoria = (cat?: Categoria) => {
    setErrorModal(null);
    if (cat) {
      setCatEditando(cat);
      setCatNombre(cat.nombre);
      setCatDescripcion(cat.descripcion || '');
    } else {
      setCatEditando(null);
      setCatNombre('');
      setCatDescripcion('');
    }
    setModalCatVisible(true);
  };

  const guardarCategoria = async () => {
    setErrorModal(null);
    if (!catNombre.trim()) {
      setErrorModal('El nombre de la categoría es obligatorio.');
      return;
    }

    setGuardandoCat(true);
    try {
      const payload = {
        nombre: catNombre.trim(),
        descripcion: catDescripcion.trim(),
      };

      if (catEditando) {
        await api.patch(`/categorias/${catEditando.id}/`, payload);
        mostrarToast('Categoría actualizada');
      } else {
        await api.post('/categorias/', payload);
        mostrarToast('Categoría creada');
      }
      setModalCatVisible(false);
      await cargarTodo();
    } catch (err) {
      setErrorModal(extraerError(err, 'No se pudo guardar la categoría.'));
    } finally {
      setGuardandoCat(false);
    }
  };

  const solicitarEliminarCategoria = (cat: Categoria) => {
    setConfirmDelete({
      titulo: 'Eliminar categoría',
      mensaje: `¿Seguro que deseas eliminar "${cat.nombre}"? También se borrarán sus prendas asociadas.`,
      onConfirm: async () => {
        await api.delete(`/categorias/${cat.id}/`);
        mostrarToast('Categoría eliminada');
        await cargarTodo();
      },
    });
  };

  // ---------------- PRODUCTOS ----------------
  const abrirModalProducto = (prod?: Producto) => {
    setErrorModal(null);
    if (prod) {
      setProdEditando(prod);
      setProdNombre(prod.nombre);
      setProdPrecio(String(prod.precio));
      setProdDescripcion(prod.descripcion || '');
      setProdCategoriaId(prod.categoria?.id ?? categorias[0]?.id ?? null);
    } else {
      setProdEditando(null);
      setProdNombre('');
      setProdPrecio('');
      setProdDescripcion('');
      setProdCategoriaId(categorias[0]?.id ?? null);
    }
    setModalProdVisible(true);
  };

  const guardarProducto = async (gestionarDespues = false) => {
    setErrorModal(null);
    const precioNum = parseFloat(prodPrecio);
    if (prodNombre.trim().length < 3) {
      setErrorModal('El nombre debe tener al menos 3 caracteres.');
      return;
    }
    if (isNaN(precioNum) || precioNum <= 0) {
      setErrorModal('Ingresa un precio válido mayor a 0.');
      return;
    }
    if (!prodCategoriaId) {
      setErrorModal('Selecciona o crea primero una categoría.');
      return;
    }
    if (!prodDescripcion.trim()) {
      setErrorModal('Agrega una descripción breve de la prenda.');
      return;
    }

    setGuardandoProd(true);
    try {
      const payload = {
        nombre: prodNombre.trim(),
        precio: precioNum.toFixed(2),
        descripcion: prodDescripcion.trim(),
        categoria_id: prodCategoriaId,
      };

      let productoGuardado: Producto;
      if (prodEditando) {
        const res = await api.patch(`/productos/${prodEditando.id}/`, payload);
        productoGuardado = res.data;
        mostrarToast('Producto actualizado');
      } else {
        const res = await api.post('/productos/', payload);
        productoGuardado = res.data;
        mostrarToast('Producto creado');
      }

      setModalProdVisible(false);
      await cargarTodo();

      if (gestionarDespues && productoGuardado) {
        abrirModalTallas(productoGuardado);
      }
    } catch (err) {
      setErrorModal(extraerError(err, 'No se pudo guardar el producto.'));
    } finally {
      setGuardandoProd(false);
    }
  };

  const solicitarEliminarProducto = (prod: Producto) => {
    setConfirmDelete({
      titulo: 'Eliminar prenda',
      mensaje: `¿Seguro que deseas eliminar "${prod.nombre}"?`,
      onConfirm: async () => {
        try {
          await api.delete(`/productos/${prod.id}/`);
          mostrarToast('Prenda eliminada');
          await cargarTodo();
        } catch (err) {
          mostrarToast(
            extraerError(
              err,
              'No se pudo eliminar (puede tener órdenes de compra registradas).'
            )
          );
        }
      },
    });
  };

  // ---------------- TALLAS Y STOCK ----------------
  const abrirModalTallas = (prod: Producto) => {
    setErrorModal(null);
    const iniciales: Record<string, string> = {};
    TALLAS_DISPONIBLES.forEach((sz) => {
      const encontrada = prod.variantes?.find((v) => v.talla === sz);
      iniciales[sz] = encontrada ? String(encontrada.stock) : '0';
    });
    setStockInputs(iniciales);
    setProductoTallas(prod);
  };

  const guardarTallaStock = async (talla: string) => {
    if (!productoTallas) return;
    setErrorModal(null);
    const valor = parseInt(stockInputs[talla] || '0', 10);
    if (isNaN(valor) || valor < 0) {
      setErrorModal(`Stock inválido para talla ${talla}.`);
      return;
    }

    const existente = productoTallas.variantes?.find((v) => v.talla === talla);
    setGuardandoTalla(talla);
    try {
      if (existente) {
        await api.patch(`/variantes/${existente.id}/`, { stock: valor });
      } else {
        await api.post('/variantes/', {
          producto: productoTallas.id,
          talla,
          stock: valor,
        });
      }
      mostrarToast(`Talla ${talla} actualizada (${valor} pzas)`);
      await cargarTodo();
    } catch (err) {
      setErrorModal(extraerError(err, 'No se pudo guardar la talla.'));
    } finally {
      setGuardandoTalla(null);
    }
  };

  const eliminarVariante = async (varianteId: number, talla: string) => {
    setGuardandoTalla(talla);
    try {
      await api.delete(`/variantes/${varianteId}/`);
      setStockInputs((prev) => ({ ...prev, [talla]: '0' }));
      mostrarToast(`Talla ${talla} eliminada`);
      await cargarTodo();
    } catch (err) {
      setErrorModal(extraerError(err, 'No se pudo eliminar la talla.'));
    } finally {
      setGuardandoTalla(null);
    }
  };

  // ---------------- IMÁGENES ----------------
  const abrirModalFotos = (prod: Producto) => {
    setErrorModal(null);
    setProductoFotos(prod);
  };

  const subirFotoGaleria = async () => {
    if (!productoFotos) return;
    setErrorModal(null);

    try {
      if (Platform.OS !== 'web') {
        const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permiso.granted) {
          setErrorModal('Permite el acceso a la galería para subir fotos.');
          return;
        }
      }

      const resultado = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.85,
      });

      if (resultado.canceled || !resultado.assets?.length) return;

      const asset = resultado.assets[0];
      const formData = new FormData();
      formData.append('producto', String(productoFotos.id));

      if (Platform.OS === 'web') {
        const assetAny = asset as any;
        if (assetAny.file) {
          formData.append('imagen', assetAny.file);
        } else {
          const resp = await fetch(asset.uri);
          const blob = await resp.blob();
          const ext = blob.type?.split('/')[1] || 'jpg';
          const fileName = asset.fileName || `grid27_${Date.now()}.${ext}`;
          const file = new File([blob], fileName, { type: blob.type || 'image/jpeg' });
          formData.append('imagen', file);
        }
      } else {
        const mimeType = asset.mimeType || 'image/jpeg';
        const ext = mimeType.split('/')[1] || 'jpg';
        const fileName = asset.fileName || `grid27_${Date.now()}.${ext}`;
        formData.append('imagen', {
          uri: asset.uri,
          name: fileName,
          type: mimeType,
        } as any);
      }

      setSubiendoFoto(true);
      await api.post(
        '/imagenes/',
        formData,
        Platform.OS === 'web'
          ? undefined
          : { headers: { 'Content-Type': 'multipart/form-data' } }
      );

      mostrarToast('Imagen subida correctamente');
      await cargarTodo();
    } catch (err) {
      setErrorModal(extraerError(err, 'No se pudo subir la imagen.'));
    } finally {
      setSubiendoFoto(false);
    }
  };

  const eliminarFoto = async (imagenId: number) => {
    try {
      await api.delete(`/imagenes/${imagenId}/`);
      mostrarToast('Imagen eliminada');
      await cargarTodo();
    } catch (err) {
      setErrorModal(extraerError(err, 'No se pudo eliminar la imagen.'));
    }
  };

  // ---------------- ÓRDENES ----------------
  const cambiarEstadoOrden = async (ordenId: number, nuevoEstado: string) => {
    setActualizandoOrdenId(ordenId);
    try {
      await api.patch(`/ordenes/${ordenId}/`, { estado: nuevoEstado });
      setOrdenes((prev) =>
        prev.map((o) => (o.id === ordenId ? { ...o, estado: nuevoEstado } : o))
      );
      mostrarToast(`Orden #${ordenId} marcada como ${nuevoEstado}`);
    } catch (err) {
      mostrarToast(extraerError(err, 'No se pudo actualizar el estado de la orden.'));
    } finally {
      setActualizandoOrdenId(null);
    }
  };

  const solicitarEliminarOrden = (ord: AdminOrden) => {
    setConfirmDelete({
      titulo: 'Eliminar orden',
      mensaje: `¿Seguro que deseas eliminar la Orden #${ord.id} de @${ord.usuario_username || 'cliente'}?`,
      onConfirm: async () => {
        try {
          await api.delete(`/ordenes/${ord.id}/`);
          mostrarToast(`Orden #${ord.id} eliminada`);
          await cargarTodo();
        } catch (err) {
          mostrarToast(extraerError(err, 'No se pudo eliminar la orden.'));
        }
      },
    });
  };

  // ---------------- USUARIOS ----------------
  const abrirModalUsuario = (usr?: AdminUsuario) => {
    setErrorModal(null);
    setMostrarUsrPass(false);
    if (usr) {
      setUsrEditando(usr);
      setUsrUsername(usr.username);
      setUsrEmail(usr.email || '');
      setUsrFirstName(usr.first_name || '');
      setUsrLastName(usr.last_name || '');
      setUsrPassword('');
      setUsrIsStaff(usr.is_staff);
      setUsrIsSuperuser(usr.is_superuser);
      setUsrIsActive(usr.is_active);
    } else {
      setUsrEditando(null);
      setUsrUsername('');
      setUsrEmail('');
      setUsrFirstName('');
      setUsrLastName('');
      setUsrPassword('');
      setUsrIsStaff(false);
      setUsrIsSuperuser(false);
      setUsrIsActive(true);
    }
    setModalUsrVisible(true);
  };

  const guardarUsuario = async () => {
    setErrorModal(null);
    if (!usrUsername.trim()) {
      setErrorModal('El nombre de usuario es obligatorio.');
      return;
    }
    if (!usrEditando && usrPassword.length < 6) {
      setErrorModal('Ingresa una contraseña de al menos 6 caracteres.');
      return;
    }
    if (usrEditando && usrPassword.length > 0 && usrPassword.length < 6) {
      setErrorModal('La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }

    setGuardandoUsr(true);
    try {
      const payload: Record<string, any> = {
        username: usrUsername.trim(),
        email: usrEmail.trim(),
        first_name: usrFirstName.trim(),
        last_name: usrLastName.trim(),
        is_staff: usrIsStaff,
        is_superuser: usrIsSuperuser,
        is_active: usrIsActive,
      };

      if (usrPassword) {
        payload.password = usrPassword;
      }

      if (usrEditando) {
        await api.patch(`/usuarios/${usrEditando.id}/`, payload);
        mostrarToast('Usuario actualizado');
        if (usrEditando.username === currentUsername) {
          await refreshProfile();
        }
      } else {
        await api.post('/usuarios/', payload);
        mostrarToast('Usuario creado');
      }

      setModalUsrVisible(false);
      await cargarTodo();
    } catch (err) {
      setErrorModal(extraerError(err, 'No se pudo guardar el usuario.'));
    } finally {
      setGuardandoUsr(false);
    }
  };

  const solicitarEliminarUsuario = (usr: AdminUsuario) => {
    if (usr.username === currentUsername) {
      mostrarToast('No puedes eliminar tu propia cuenta activa.');
      return;
    }
    setConfirmDelete({
      titulo: 'Eliminar usuario',
      mensaje: `¿Seguro que deseas eliminar la cuenta "@${usr.username}"? También se eliminarán sus órdenes asociadas.`,
      onConfirm: async () => {
        try {
          await api.delete(`/usuarios/${usr.id}/`);
          mostrarToast(`Usuario @${usr.username} eliminado`);
          await cargarTodo();
        } catch (err) {
          mostrarToast(extraerError(err, 'No se pudo eliminar el usuario.'));
        }
      },
    });
  };

  if (loadingAuth) {
    return (
      <View style={[styles.centerBox, { backgroundColor: colors.bg }]}>
        <ActivityIndicator size="large" color={colors.text} />
      </View>
    );
  }

  if (!isAuthenticated || !isAdmin) {
    return (
      <View style={[styles.centerBox, { backgroundColor: colors.bg, padding: 24 }]}>
        <View
          style={[
            styles.restrictedCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={[styles.iconCircleLarge, { backgroundColor: colors.surface }]}>
            <Ionicons name="lock-closed-outline" size={32} color={colors.text} />
          </View>
          <Text style={[styles.restrictedTitle, { color: colors.text }]}>
            Acceso solo para administradores
          </Text>
          <Text style={[styles.restrictedSub, { color: colors.subtext }]}>
            Inicia sesión con una cuenta con permisos de staff o superusuario para administrar GRID27.
          </Text>
          <Pressable
            style={[styles.primaryBtn, { backgroundColor: colors.btnBg }]}
            onPress={() => router.back()}
          >
            <Text style={[styles.primaryBtnText, { color: colors.btnText }]}>Volver</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const productosFiltrados = productos.filter((p) => {
    const q = busquedaProd.trim().toLowerCase();
    if (!q) return true;
    return (
      p.nombre.toLowerCase().includes(q) ||
      (p.categoria?.nombre || '').toLowerCase().includes(q)
    );
  });

  const ordenesFiltradas = ordenes.filter((o) => {
    if (filtroEstadoOrden !== 'TODAS' && o.estado !== filtroEstadoOrden) {
      return false;
    }
    const q = busquedaOrden.trim().toLowerCase();
    if (!q) return true;
    return (
      String(o.id).includes(q) ||
      (o.usuario_username || '').toLowerCase().includes(q) ||
      (o.direccion_envio || '').toLowerCase().includes(q)
    );
  });

  const usuariosFiltrados = usuarios.filter((u) => {
    const q = busquedaUsuario.trim().toLowerCase();
    if (!q) return true;
    return (
      u.username.toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.first_name || '').toLowerCase().includes(q) ||
      (u.last_name || '').toLowerCase().includes(q)
    );
  });

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* Top Bar */}
      <View style={[styles.header, { borderBottomColor: colors.border, backgroundColor: colors.bg }]}>
        <Pressable
          onPress={() => router.back()}
          style={[styles.pillIconBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <Ionicons name="chevron-back" size={18} color={colors.text} />
          <Text style={[styles.backBtnText, { color: colors.text }]}>Cuenta</Text>
        </Pressable>

        <Text style={[styles.headerTitle, { color: colors.text }]}>ADMIN · GRID27</Text>

        <Pressable
          onPress={cargarTodo}
          style={[styles.circleBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <Ionicons name="refresh-outline" size={18} color={colors.text} />
        </Pressable>
      </View>

      {aviso && (
        <View style={[styles.toastBox, { backgroundColor: colors.btnBg }]}>
          <Text style={[styles.toastText, { color: colors.btnText }]}>{aviso}</Text>
        </View>
      )}

      {/* Pestañas del Panel */}
      <View style={[styles.tabsWrapper, { borderBottomColor: colors.border }]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsRow}
        >
          {[
            { key: 'productos', label: `Productos (${productos.length})`, icon: 'shirt-outline' },
            { key: 'categorias', label: `Categorías (${categorias.length})`, icon: 'pricetags-outline' },
            { key: 'ordenes', label: `Órdenes (${ordenes.length})`, icon: 'receipt-outline' },
            { key: 'usuarios', label: `Usuarios (${usuarios.length})`, icon: 'people-outline' },
          ].map((tab) => {
            const activa = tabActiva === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setTabActiva(tab.key as AdminTab)}
                style={[
                  styles.tabPill,
                  {
                    backgroundColor: activa ? colors.btnBg : colors.card,
                    borderColor: activa ? colors.btnBg : colors.border,
                  },
                ]}
              >
                <Ionicons
                  name={tab.icon as any}
                  size={15}
                  color={activa ? colors.btnText : colors.text}
                />
                <Text
                  style={[
                    styles.tabPillText,
                    { color: activa ? colors.btnText : colors.text },
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {cargando ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.text} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {/* ================= TAB CATEGORÍAS ================= */}
          {tabActiva === 'categorias' && (
            <>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Gestión de Categorías
                </Text>
                <Pressable
                  style={[styles.addBtn, { backgroundColor: colors.btnBg }]}
                  onPress={() => abrirModalCategoria()}
                >
                  <Ionicons name="add" size={16} color={colors.btnText} />
                  <Text style={[styles.addBtnText, { color: colors.btnText }]}>Nueva</Text>
                </Pressable>
              </View>

              {categorias.length === 0 ? (
                <View style={[styles.emptyCard, { borderColor: colors.border, backgroundColor: colors.card }]}>
                  <Text style={[styles.emptyText, { color: colors.subtext }]}>
                    Aún no hay categorías registradas.
                  </Text>
                </View>
              ) : (
                categorias.map((cat) => (
                  <View
                    key={cat.id}
                    style={[
                      styles.itemCard,
                      { backgroundColor: colors.card, borderColor: colors.border },
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.itemTitle, { color: colors.text }]}>{cat.nombre}</Text>
                      {cat.descripcion ? (
                        <Text style={[styles.itemSub, { color: colors.subtext }]} numberOfLines={2}>
                          {cat.descripcion}
                        </Text>
                      ) : null}
                    </View>

                    <View style={styles.rowActions}>
                      <Pressable
                        onPress={() => abrirModalCategoria(cat)}
                        style={[styles.smallActionBtn, { backgroundColor: colors.surface }]}
                      >
                        <Ionicons name="create-outline" size={17} color={colors.text} />
                      </Pressable>
                      <Pressable
                        onPress={() => solicitarEliminarCategoria(cat)}
                        style={[styles.smallActionBtn, { backgroundColor: colors.surface }]}
                      >
                        <Ionicons name="trash-outline" size={17} color={colors.danger} />
                      </Pressable>
                    </View>
                  </View>
                ))
              )}
            </>
          )}

          {/* ================= TAB PRODUCTOS ================= */}
          {tabActiva === 'productos' && (
            <>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Catálogo de Prendas
                </Text>
                <Pressable
                  style={[styles.addBtn, { backgroundColor: colors.btnBg }]}
                  onPress={() => abrirModalProducto()}
                >
                  <Ionicons name="add" size={16} color={colors.btnText} />
                  <Text style={[styles.addBtnText, { color: colors.btnText }]}>Nuevo</Text>
                </Pressable>
              </View>

              <View
                style={[
                  styles.searchBox,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Ionicons name="search-outline" size={18} color={colors.subtext} />
                <TextInput
                  value={busquedaProd}
                  onChangeText={setBusquedaProd}
                  placeholder="Filtrar prenda o categoría..."
                  placeholderTextColor={colors.subtext}
                  style={[styles.searchInput, { color: colors.text }]}
                />
                {busquedaProd.length > 0 && (
                  <Pressable onPress={() => setBusquedaProd('')}>
                    <Ionicons name="close-circle" size={18} color={colors.subtext} />
                  </Pressable>
                )}
              </View>

              {productosFiltrados.length === 0 ? (
                <View style={[styles.emptyCard, { borderColor: colors.border, backgroundColor: colors.card }]}>
                  <Text style={[styles.emptyText, { color: colors.subtext }]}>
                    No hay prendas que coincidan.
                  </Text>
                </View>
              ) : (
                productosFiltrados.map((prod) => (
                  <View
                    key={prod.id}
                    style={[
                      styles.productAdminCard,
                      { backgroundColor: colors.card, borderColor: colors.border },
                    ]}
                  >
                    <View style={styles.productTopRow}>
                      {prod.imagenes?.[0]?.imagen ? (
                        <Image
                          source={{ uri: prod.imagenes[0].imagen }}
                          style={[styles.prodThumb, { backgroundColor: colors.surface }]}
                        />
                      ) : (
                        <View style={[styles.prodThumb, styles.thumbEmpty, { backgroundColor: colors.surface }]}>
                          <Ionicons name="shirt-outline" size={24} color={colors.subtext} />
                        </View>
                      )}

                      <View style={{ flex: 1 }}>
                        <Text style={[styles.prodCategoryTag, { color: colors.subtext }]}>
                          {prod.categoria?.nombre?.toUpperCase() || 'SIN CATEGORÍA'}
                        </Text>
                        <Text style={[styles.itemTitle, { color: colors.text }]} numberOfLines={1}>
                          {prod.nombre}
                        </Text>
                        <View style={styles.priceStockRow}>
                          <Text style={[styles.prodPrice, { color: colors.text }]}>
                            ${prod.precio} MXN
                          </Text>
                          <View style={[styles.stockBadge, { backgroundColor: colors.surface }]}>
                            <Text style={[styles.stockBadgeText, { color: colors.subtext }]}>
                              {prod.stock_total} pzas
                            </Text>
                          </View>
                        </View>
                      </View>
                    </View>

                    <View style={styles.variantsPreviewRow}>
                      {prod.variantes && prod.variantes.length > 0 ? (
                        prod.variantes.map((v) => (
                          <View
                            key={v.id}
                            style={[styles.variantMiniPill, { backgroundColor: colors.surface }]}
                          >
                            <Text style={[styles.variantMiniText, { color: colors.text }]}>
                              {v.talla}: {v.stock}
                            </Text>
                          </View>
                        ))
                      ) : (
                        <Text style={[styles.noVariantsHint, { color: colors.subtext }]}>
                          Sin tallas configuradas
                        </Text>
                      )}
                    </View>

                    <View style={[styles.prodActionsRow, { borderTopColor: colors.border }]}>
                      <Pressable
                        onPress={() => abrirModalProducto(prod)}
                        style={[styles.prodActionPill, { backgroundColor: colors.surface }]}
                      >
                        <Ionicons name="create-outline" size={14} color={colors.text} />
                        <Text style={[styles.prodActionText, { color: colors.text }]}>Editar</Text>
                      </Pressable>

                      <Pressable
                        onPress={() => abrirModalTallas(prod)}
                        style={[styles.prodActionPill, { backgroundColor: colors.surface }]}
                      >
                        <Ionicons name="layers-outline" size={14} color={colors.text} />
                        <Text style={[styles.prodActionText, { color: colors.text }]}>Tallas</Text>
                      </Pressable>

                      <Pressable
                        onPress={() => abrirModalFotos(prod)}
                        style={[styles.prodActionPill, { backgroundColor: colors.surface }]}
                      >
                        <Ionicons name="images-outline" size={14} color={colors.text} />
                        <Text style={[styles.prodActionText, { color: colors.text }]}>
                          Fotos ({prod.imagenes?.length || 0})
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => solicitarEliminarProducto(prod)}
                        style={[styles.prodDeleteIcon, { backgroundColor: colors.surface }]}
                      >
                        <Ionicons name="trash-outline" size={15} color={colors.danger} />
                      </Pressable>
                    </View>
                  </View>
                ))
              )}
            </>
          )}

          {/* ================= TAB ÓRDENES ================= */}
          {tabActiva === 'ordenes' && (
            <>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Órdenes de Compra
                </Text>
              </View>

              <View
                style={[
                  styles.searchBox,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Ionicons name="search-outline" size={18} color={colors.subtext} />
                <TextInput
                  value={busquedaOrden}
                  onChangeText={setBusquedaOrden}
                  placeholder="Buscar por #ID, usuario o dirección..."
                  placeholderTextColor={colors.subtext}
                  style={[styles.searchInput, { color: colors.text }]}
                />
                {busquedaOrden.length > 0 && (
                  <Pressable onPress={() => setBusquedaOrden('')}>
                    <Ionicons name="close-circle" size={18} color={colors.subtext} />
                  </Pressable>
                )}
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterChipsRow}
              >
                {['TODAS', ...ESTADOS_ORDEN].map((estadoFiltro) => {
                  const activo = filtroEstadoOrden === estadoFiltro;
                  return (
                    <Pressable
                      key={estadoFiltro}
                      onPress={() => setFiltroEstadoOrden(estadoFiltro)}
                      style={[
                        styles.filterChip,
                        {
                          backgroundColor: activo ? colors.btnBg : colors.card,
                          borderColor: activo ? colors.btnBg : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          { color: activo ? colors.btnText : colors.text },
                        ]}
                      >
                        {estadoFiltro}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {ordenesFiltradas.length === 0 ? (
                <View style={[styles.emptyCard, { borderColor: colors.border, backgroundColor: colors.card }]}>
                  <Text style={[styles.emptyText, { color: colors.subtext }]}>
                    No hay órdenes que coincidan con el filtro.
                  </Text>
                </View>
              ) : (
                ordenesFiltradas.map((ord) => {
                  const ocupada = actualizandoOrdenId === ord.id;
                  return (
                    <View
                      key={ord.id}
                      style={[
                        styles.orderAdminCard,
                        { backgroundColor: colors.card, borderColor: colors.border },
                      ]}
                    >
                      <View style={styles.orderHeaderRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.itemTitle, { color: colors.text }]}>
                            Orden #{ord.id} · @{ord.usuario_username || 'cliente'}
                          </Text>
                          <Text style={[styles.itemSub, { color: colors.subtext }]}>
                            {new Date(ord.fecha).toLocaleString()}
                          </Text>
                        </View>

                        <Pressable
                          onPress={() => solicitarEliminarOrden(ord)}
                          style={[styles.smallActionBtn, { backgroundColor: colors.surface }]}
                        >
                          <Ionicons name="trash-outline" size={16} color={colors.danger} />
                        </Pressable>
                      </View>

                      <View style={[styles.addressPill, { backgroundColor: colors.surface }]}>
                        <Ionicons name="location-outline" size={14} color={colors.subtext} />
                        <Text style={[styles.addressText, { color: colors.text }]} numberOfLines={2}>
                          {ord.direccion_envio}
                        </Text>
                      </View>

                      <View style={styles.orderItemsList}>
                        {ord.detalles?.map((det) => (
                          <View key={det.id} style={styles.orderDetailRow}>
                            <Text style={[styles.orderDetailText, { color: colors.text }]}>
                              • {det.cantidad}x {det.producto_nombre} ({det.talla})
                            </Text>
                            <Text style={[styles.orderDetailPrice, { color: colors.subtext }]}>
                              ${det.precio_unitario}
                            </Text>
                          </View>
                        ))}
                      </View>

                      <View style={[styles.orderFooterRow, { borderTopColor: colors.border }]}>
                        <Text style={[styles.orderTotalText, { color: colors.text }]}>
                          TOTAL: ${ord.total} MXN
                        </Text>
                        {ocupada && <ActivityIndicator size="small" color={colors.text} />}
                      </View>

                      <Text style={[styles.statusSectionLabel, { color: colors.subtext }]}>
                        CAMBIAR ESTADO
                      </Text>
                      <View style={styles.statusSelectorRow}>
                        {ESTADOS_ORDEN.map((est) => {
                          const seleccionado = ord.estado === est;
                          return (
                            <Pressable
                              key={est}
                              disabled={ocupada || seleccionado}
                              onPress={() => cambiarEstadoOrden(ord.id, est)}
                              style={[
                                styles.statusOptionPill,
                                {
                                  backgroundColor: seleccionado ? colors.btnBg : colors.surface,
                                  borderColor: seleccionado ? colors.btnBg : colors.border,
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.statusOptionText,
                                  { color: seleccionado ? colors.btnText : colors.text },
                                ]}
                              >
                                {est}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  );
                })
              )}
            </>
          )}

          {/* ================= TAB USUARIOS ================= */}
          {tabActiva === 'usuarios' && (
            <>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Gestión de Usuarios
                </Text>
                <Pressable
                  style={[styles.addBtn, { backgroundColor: colors.btnBg }]}
                  onPress={() => abrirModalUsuario()}
                >
                  <Ionicons name="person-add-outline" size={15} color={colors.btnText} />
                  <Text style={[styles.addBtnText, { color: colors.btnText }]}>Nuevo</Text>
                </Pressable>
              </View>

              <View
                style={[
                  styles.searchBox,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Ionicons name="search-outline" size={18} color={colors.subtext} />
                <TextInput
                  value={busquedaUsuario}
                  onChangeText={setBusquedaUsuario}
                  placeholder="Buscar por usuario, nombre o correo..."
                  placeholderTextColor={colors.subtext}
                  style={[styles.searchInput, { color: colors.text }]}
                />
                {busquedaUsuario.length > 0 && (
                  <Pressable onPress={() => setBusquedaUsuario('')}>
                    <Ionicons name="close-circle" size={18} color={colors.subtext} />
                  </Pressable>
                )}
              </View>

              {usuariosFiltrados.length === 0 ? (
                <View style={[styles.emptyCard, { borderColor: colors.border, backgroundColor: colors.card }]}>
                  <Text style={[styles.emptyText, { color: colors.subtext }]}>
                    No hay usuarios que coincidan.
                  </Text>
                </View>
              ) : (
                usuariosFiltrados.map((usr) => {
                  const esTuCuenta = usr.username === currentUsername;
                  const nombreCompleto = `${usr.first_name || ''} ${usr.last_name || ''}`.trim();
                  const rolLabel = usr.is_superuser
                    ? 'SUPERUSER'
                    : usr.is_staff
                    ? 'STAFF'
                    : 'CLIENTE';

                  return (
                    <View
                      key={usr.id}
                      style={[
                        styles.userAdminCard,
                        { backgroundColor: colors.card, borderColor: colors.border },
                      ]}
                    >
                      <View style={styles.userTopRow}>
                        <View style={[styles.userAvatar, { backgroundColor: colors.btnBg }]}>
                          <Text style={[styles.userAvatarText, { color: colors.btnText }]}>
                            {usr.username.slice(0, 2).toUpperCase()}
                          </Text>
                        </View>

                        <View style={{ flex: 1 }}>
                          <View style={styles.userNameRow}>
                            <Text style={[styles.itemTitle, { color: colors.text }]}>
                              @{usr.username}
                            </Text>
                            {esTuCuenta && (
                              <View style={[styles.miniTag, { backgroundColor: colors.surface }]}>
                                <Text style={[styles.miniTagText, { color: colors.text }]}>TÚ</Text>
                              </View>
                            )}
                          </View>

                          {nombreCompleto ? (
                            <Text style={[styles.itemSub, { color: colors.text }]}>
                              {nombreCompleto}
                            </Text>
                          ) : null}
                          <Text style={[styles.itemSub, { color: colors.subtext }]}>
                            {usr.email || 'Sin correo registrado'}
                          </Text>
                        </View>

                        <View style={styles.rowActions}>
                          <Pressable
                            onPress={() => abrirModalUsuario(usr)}
                            style={[styles.smallActionBtn, { backgroundColor: colors.surface }]}
                          >
                            <Ionicons name="create-outline" size={17} color={colors.text} />
                          </Pressable>
                          <Pressable
                            onPress={() => solicitarEliminarUsuario(usr)}
                            style={[
                              styles.smallActionBtn,
                              { backgroundColor: colors.surface },
                              esTuCuenta && { opacity: 0.35 },
                            ]}
                          >
                            <Ionicons name="trash-outline" size={17} color={colors.danger} />
                          </Pressable>
                        </View>
                      </View>

                      <View style={styles.userBadgesRow}>
                        <View
                          style={[
                            styles.roleBadge,
                            {
                              backgroundColor:
                                usr.is_staff || usr.is_superuser ? colors.btnBg : colors.surface,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.roleBadgeText,
                              {
                                color:
                                  usr.is_staff || usr.is_superuser ? colors.btnText : colors.text,
                              },
                            ]}
                          >
                            {rolLabel}
                          </Text>
                        </View>

                        <View style={[styles.roleBadge, { backgroundColor: colors.surface }]}>
                          <Text
                            style={[
                              styles.roleBadgeText,
                              { color: usr.is_active ? colors.text : colors.danger },
                            ]}
                          >
                            {usr.is_active ? 'ACTIVO' : 'INACTIVO'}
                          </Text>
                        </View>
                      </View>
                    </View>
                  );
                })
              )}
            </>
          )}
        </ScrollView>
      )}

      {/* ================= MODAL CREAR / EDITAR CATEGORÍA ================= */}
      <Modal
        visible={modalCatVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalCatVisible(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setModalCatVisible(false)}>
          <Pressable
            style={[styles.modalCard, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                {catEditando ? 'Editar Categoría' : 'Nueva Categoría'}
              </Text>
              <Pressable onPress={() => setModalCatVisible(false)}>
                <Ionicons name="close" size={22} color={colors.text} />
              </Pressable>
            </View>

            {errorModal && (
              <View style={[styles.errorBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.errorText, { color: colors.danger }]}>{errorModal}</Text>
              </View>
            )}

            <Text style={[styles.inputLabel, { color: colors.subtext }]}>NOMBRE *</Text>
            <TextInput
              value={catNombre}
              onChangeText={setCatNombre}
              placeholder="Ej. Hoodies, Playeras Box-Fit..."
              placeholderTextColor={colors.subtext}
              style={[
                styles.input,
                { backgroundColor: colors.bg, borderColor: colors.border, color: colors.text },
              ]}
            />

            <Text style={[styles.inputLabel, { color: colors.subtext }]}>DESCRIPCIÓN</Text>
            <TextInput
              value={catDescripcion}
              onChangeText={setCatDescripcion}
              placeholder="Descripción opcional..."
              placeholderTextColor={colors.subtext}
              multiline
              style={[
                styles.input,
                styles.textArea,
                { backgroundColor: colors.bg, borderColor: colors.border, color: colors.text },
              ]}
            />

            <Pressable
              style={[styles.primaryBtn, { backgroundColor: colors.btnBg }, guardandoCat && { opacity: 0.6 }]}
              onPress={guardarCategoria}
              disabled={guardandoCat}
            >
              <Text style={[styles.primaryBtnText, { color: colors.btnText }]}>
                {guardandoCat ? 'Guardando...' : 'Guardar Categoría'}
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* ================= MODAL CREAR / EDITAR PRODUCTO ================= */}
      <Modal
        visible={modalProdVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalProdVisible(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setModalProdVisible(false)}>
          <Pressable
            style={[styles.modalCard, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={(e) => e.stopPropagation()}
          >
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  {prodEditando ? 'Editar Prenda' : 'Nueva Prenda'}
                </Text>
                <Pressable onPress={() => setModalProdVisible(false)}>
                  <Ionicons name="close" size={22} color={colors.text} />
                </Pressable>
              </View>

              {errorModal && (
                <View style={[styles.errorBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Text style={[styles.errorText, { color: colors.danger }]}>{errorModal}</Text>
                </View>
              )}

              <Text style={[styles.inputLabel, { color: colors.subtext }]}>CATEGORÍA *</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.catSelectorRow}
              >
                {categorias.map((cat) => {
                  const sel = prodCategoriaId === cat.id;
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => setProdCategoriaId(cat.id)}
                      style={[
                        styles.catSelectPill,
                        {
                          backgroundColor: sel ? colors.btnBg : colors.surface,
                          borderColor: sel ? colors.btnBg : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.catSelectText,
                          { color: sel ? colors.btnText : colors.text },
                        ]}
                      >
                        {cat.nombre}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <Text style={[styles.inputLabel, { color: colors.subtext }]}>NOMBRE *</Text>
              <TextInput
                value={prodNombre}
                onChangeText={setProdNombre}
                placeholder="Ej. Playera Box-Fit Noir"
                placeholderTextColor={colors.subtext}
                style={[
                  styles.input,
                  { backgroundColor: colors.bg, borderColor: colors.border, color: colors.text },
                ]}
              />

              <Text style={[styles.inputLabel, { color: colors.subtext }]}>PRECIO (MXN) *</Text>
              <TextInput
                value={prodPrecio}
                onChangeText={setProdPrecio}
                placeholder="599.00"
                keyboardType="decimal-pad"
                placeholderTextColor={colors.subtext}
                style={[
                  styles.input,
                  { backgroundColor: colors.bg, borderColor: colors.border, color: colors.text },
                ]}
              />

              <Text style={[styles.inputLabel, { color: colors.subtext }]}>DESCRIPCIÓN *</Text>
              <TextInput
                value={prodDescripcion}
                onChangeText={setProdDescripcion}
                placeholder="Gramaje, corte, tela..."
                placeholderTextColor={colors.subtext}
                multiline
                style={[
                  styles.input,
                  styles.textArea,
                  { backgroundColor: colors.bg, borderColor: colors.border, color: colors.text },
                ]}
              />

              <Pressable
                style={[styles.primaryBtn, { backgroundColor: colors.btnBg }, guardandoProd && { opacity: 0.6 }]}
                onPress={() => guardarProducto(!prodEditando)}
                disabled={guardandoProd}
              >
                <Text style={[styles.primaryBtnText, { color: colors.btnText }]}>
                  {guardandoProd
                    ? 'Guardando...'
                    : prodEditando
                    ? 'Guardar Cambios'
                    : 'Crear y Configurar Tallas'}
                </Text>
              </Pressable>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* ================= MODAL TALLAS Y STOCK ================= */}
      <Modal
        visible={productoTallas !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setProductoTallas(null)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setProductoTallas(null)}>
          <Pressable
            style={[styles.modalCard, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={(e) => e.stopPropagation()}
          >
            {productoTallas && (
              <>
                <View style={styles.modalHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.modalTitle, { color: colors.text }]}>Tallas y Stock</Text>
                    <Text style={[styles.modalSubTitle, { color: colors.subtext }]} numberOfLines={1}>
                      {productoTallas.nombre}
                    </Text>
                  </View>
                  <Pressable onPress={() => setProductoTallas(null)}>
                    <Ionicons name="close" size={22} color={colors.text} />
                  </Pressable>
                </View>

                {errorModal && (
                  <View style={[styles.errorBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <Text style={[styles.errorText, { color: colors.danger }]}>{errorModal}</Text>
                  </View>
                )}

                <View style={{ gap: 10, marginTop: 12 }}>
                  {TALLAS_DISPONIBLES.map((sz) => {
                    const variante = productoTallas.variantes?.find((v) => v.talla === sz);
                    const ocupada = guardandoTalla === sz;
                    return (
                      <View
                        key={sz}
                        style={[
                          styles.sizeAdminRow,
                          { backgroundColor: colors.bg, borderColor: colors.border },
                        ]}
                      >
                        <View style={[styles.sizeBadgeBox, { backgroundColor: colors.btnBg }]}>
                          <Text style={[styles.sizeBadgeText, { color: colors.btnText }]}>
                            {sz}
                          </Text>
                        </View>

                        <TextInput
                          value={stockInputs[sz] ?? '0'}
                          onChangeText={(txt) =>
                            setStockInputs((prev) => ({
                              ...prev,
                              [sz]: txt.replace(/[^0-9]/g, ''),
                            }))
                          }
                          keyboardType="number-pad"
                          style={[
                            styles.stockInput,
                            {
                              backgroundColor: colors.card,
                              borderColor: colors.border,
                              color: colors.text,
                            },
                          ]}
                        />

                        <Pressable
                          onPress={() => guardarTallaStock(sz)}
                          disabled={ocupada}
                          style={[styles.saveSizeBtn, { backgroundColor: colors.btnBg }]}
                        >
                          <Text style={[styles.saveSizeBtnText, { color: colors.btnText }]}>
                            {ocupada ? '...' : variante ? 'Actualizar' : 'Agregar'}
                          </Text>
                        </Pressable>

                        {variante && (
                          <Pressable
                            onPress={() => eliminarVariante(variante.id, sz)}
                            disabled={ocupada}
                            style={[styles.deleteSizeBtn, { backgroundColor: colors.surface }]}
                          >
                            <Ionicons name="trash-outline" size={16} color={colors.danger} />
                          </Pressable>
                        )}
                      </View>
                    );
                  })}
                </View>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      {/* ================= MODAL FOTOS DEL PRODUCTO ================= */}
      <Modal
        visible={productoFotos !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setProductoFotos(null)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setProductoFotos(null)}>
          <Pressable
            style={[styles.modalCard, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={(e) => e.stopPropagation()}
          >
            {productoFotos && (
              <>
                <View style={styles.modalHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.modalTitle, { color: colors.text }]}>Fotos de Prenda</Text>
                    <Text style={[styles.modalSubTitle, { color: colors.subtext }]} numberOfLines={1}>
                      {productoFotos.nombre}
                    </Text>
                  </View>
                  <Pressable onPress={() => setProductoFotos(null)}>
                    <Ionicons name="close" size={22} color={colors.text} />
                  </Pressable>
                </View>

                {errorModal && (
                  <View style={[styles.errorBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <Text style={[styles.errorText, { color: colors.danger }]}>{errorModal}</Text>
                  </View>
                )}

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.photosRow}
                >
                  {productoFotos.imagenes && productoFotos.imagenes.length > 0 ? (
                    productoFotos.imagenes.map((img) => (
                      <View
                        key={img.id}
                        style={[
                          styles.photoItemBox,
                          { borderColor: colors.border, backgroundColor: colors.surface },
                        ]}
                      >
                        <Image source={{ uri: img.imagen }} style={styles.photoPreview} />
                        <Pressable
                          onPress={() => eliminarFoto(img.id)}
                          style={[styles.deletePhotoBtn, { backgroundColor: colors.btnBg }]}
                        >
                          <Ionicons name="close" size={14} color={colors.btnText} />
                        </Pressable>
                      </View>
                    ))
                  ) : (
                    <Text style={[styles.emptyText, { color: colors.subtext, marginVertical: 20 }]}>
                      Esta prenda aún no tiene fotos.
                    </Text>
                  )}
                </ScrollView>

                <Pressable
                  style={[
                    styles.primaryBtn,
                    { backgroundColor: colors.btnBg, flexDirection: 'row', gap: 8 },
                    subiendoFoto && { opacity: 0.6 },
                  ]}
                  onPress={subirFotoGaleria}
                  disabled={subiendoFoto}
                >
                  <Ionicons name="cloud-upload-outline" size={18} color={colors.btnText} />
                  <Text style={[styles.primaryBtnText, { color: colors.btnText }]}>
                    {subiendoFoto ? 'Subiendo...' : 'Subir Foto de Galería'}
                  </Text>
                </Pressable>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      {/* ================= MODAL CREAR / EDITAR USUARIO ================= */}
      <Modal
        visible={modalUsrVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalUsrVisible(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setModalUsrVisible(false)}>
          <Pressable
            style={[styles.modalCard, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={(e) => e.stopPropagation()}
          >
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  {usrEditando ? `Editar @${usrEditando.username}` : 'Nuevo Usuario'}
                </Text>
                <Pressable onPress={() => setModalUsrVisible(false)}>
                  <Ionicons name="close" size={22} color={colors.text} />
                </Pressable>
              </View>

              {errorModal && (
                <View style={[styles.errorBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Text style={[styles.errorText, { color: colors.danger }]}>{errorModal}</Text>
                </View>
              )}

              <Text style={[styles.inputLabel, { color: colors.subtext }]}>USUARIO *</Text>
              <TextInput
                value={usrUsername}
                onChangeText={setUsrUsername}
                autoCapitalize="none"
                placeholder="ej. cliente27"
                placeholderTextColor={colors.subtext}
                style={[
                  styles.input,
                  { backgroundColor: colors.bg, borderColor: colors.border, color: colors.text },
                ]}
              />

              <Text style={[styles.inputLabel, { color: colors.subtext }]}>NOMBRE</Text>
              <TextInput
                value={usrFirstName}
                onChangeText={setUsrFirstName}
                placeholder="Nombre"
                placeholderTextColor={colors.subtext}
                style={[
                  styles.input,
                  { backgroundColor: colors.bg, borderColor: colors.border, color: colors.text },
                ]}
              />

              <Text style={[styles.inputLabel, { color: colors.subtext }]}>APELLIDO</Text>
              <TextInput
                value={usrLastName}
                onChangeText={setUsrLastName}
                placeholder="Apellido"
                placeholderTextColor={colors.subtext}
                style={[
                  styles.input,
                  { backgroundColor: colors.bg, borderColor: colors.border, color: colors.text },
                ]}
              />

              <Text style={[styles.inputLabel, { color: colors.subtext }]}>CORREO ELECTRÓNICO</Text>
              <TextInput
                value={usrEmail}
                onChangeText={setUsrEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder="correo@ejemplo.com"
                placeholderTextColor={colors.subtext}
                style={[
                  styles.input,
                  { backgroundColor: colors.bg, borderColor: colors.border, color: colors.text },
                ]}
              />

              <Text style={[styles.inputLabel, { color: colors.subtext }]}>
                {usrEditando ? 'NUEVA CONTRASEÑA (OPCIONAL)' : 'CONTRASEÑA *'}
              </Text>
              <View
                style={[
                  styles.passwordInputWrapper,
                  { backgroundColor: colors.bg, borderColor: colors.border },
                ]}
              >
                <TextInput
                  value={usrPassword}
                  onChangeText={setUsrPassword}
                  secureTextEntry={!mostrarUsrPass}
                  autoCapitalize="none"
                  placeholder={usrEditando ? 'Dejar vacío para mantener' : 'Mínimo 6 caracteres'}
                  placeholderTextColor={colors.subtext}
                  style={[styles.passwordInnerInput, { color: colors.text }]}
                />
                <Pressable
                  onPress={() => setMostrarUsrPass((prev) => !prev)}
                  style={styles.eyeIconBtn}
                >
                  <Ionicons
                    name={mostrarUsrPass ? 'eye-off-outline' : 'eye-outline'}
                    size={19}
                    color={colors.subtext}
                  />
                </Pressable>
              </View>

              <Text style={[styles.inputLabel, { color: colors.subtext, marginTop: 8 }]}>
                PERMISOS Y ESTADO
              </Text>

              {[
                {
                  label: 'Cuenta activa',
                  sub: 'Puede iniciar sesión en la app',
                  value: usrIsActive,
                  onToggle: () => setUsrIsActive((prev) => !prev),
                },
                {
                  label: 'Administrador (Staff)',
                  sub: 'Habilita el Panel Administrador móvil',
                  value: usrIsStaff,
                  onToggle: () => setUsrIsStaff((prev) => !prev),
                },
                {
                  label: 'Superusuario',
                  sub: 'Control total en app y panel Django',
                  value: usrIsSuperuser,
                  onToggle: () =>
                    setUsrIsSuperuser((prev) => {
                      const next = !prev;
                      if (next) setUsrIsStaff(true);
                      return next;
                    }),
                },
              ].map((perm) => (
                <Pressable
                  key={perm.label}
                  onPress={perm.onToggle}
                  style={[
                    styles.permRow,
                    { backgroundColor: colors.bg, borderColor: colors.border },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.permTitle, { color: colors.text }]}>{perm.label}</Text>
                    <Text style={[styles.permSub, { color: colors.subtext }]}>{perm.sub}</Text>
                  </View>
                  <View
                    style={[
                      styles.togglePill,
                      {
                        backgroundColor: perm.value ? colors.btnBg : colors.surface,
                        borderColor: perm.value ? colors.btnBg : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.togglePillText,
                        { color: perm.value ? colors.btnText : colors.subtext },
                      ]}
                    >
                      {perm.value ? 'SÍ' : 'NO'}
                    </Text>
                  </View>
                </Pressable>
              ))}

              <Pressable
                style={[
                  styles.primaryBtn,
                  { backgroundColor: colors.btnBg, marginTop: 14 },
                  guardandoUsr && { opacity: 0.6 },
                ]}
                onPress={guardarUsuario}
                disabled={guardandoUsr}
              >
                <Text style={[styles.primaryBtnText, { color: colors.btnText }]}>
                  {guardandoUsr ? 'Guardando...' : 'Guardar Usuario'}
                </Text>
              </Pressable>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* ================= MODAL CONFIRMAR ELIMINACIÓN ================= */}
      <Modal
        visible={confirmDelete !== null}
        transparent
        animationType="fade"
        onRequestClose={() => !eliminando && setConfirmDelete(null)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => !eliminando && setConfirmDelete(null)}
        >
          <Pressable
            style={[styles.modalCard, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={(e) => e.stopPropagation()}
          >
            {confirmDelete && (
              <>
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  {confirmDelete.titulo}
                </Text>
                <Text style={[styles.confirmMsg, { color: colors.subtext }]}>
                  {confirmDelete.mensaje}
                </Text>

                <View style={styles.confirmActions}>
                  <Pressable
                    disabled={eliminando}
                    onPress={() => setConfirmDelete(null)}
                    style={[
                      styles.secondaryBtn,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <Text style={[styles.secondaryBtnText, { color: colors.text }]}>Cancelar</Text>
                  </Pressable>

                  <Pressable
                    disabled={eliminando}
                    onPress={async () => {
                      setEliminando(true);
                      try {
                        await confirmDelete.onConfirm();
                      } finally {
                        setEliminando(false);
                        setConfirmDelete(null);
                      }
                    }}
                    style={[styles.dangerBtn, { backgroundColor: colors.danger }]}
                  >
                    <Text style={styles.dangerBtnText}>
                      {eliminando ? 'Borrando...' : 'Eliminar'}
                    </Text>
                  </Pressable>
                </View>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 40 },
  centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 16, fontWeight: '800', letterSpacing: 0.8 },
  pillIconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  backBtnText: { fontSize: 12, fontWeight: '700' },
  circleBtn: {
    width: 38,
    height: 38,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  toastBox: {
    marginHorizontal: 16,
    marginTop: 8,
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 999,
    alignSelf: 'center',
  },
  toastText: { fontSize: 12, fontWeight: '700', textAlign: 'center' },

  tabsWrapper: { borderBottomWidth: 1 },
  tabsRow: { paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  tabPillText: { fontSize: 12, fontWeight: '700' },

  content: { padding: 16, paddingBottom: 44 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionTitle: { fontSize: 17, fontWeight: '800' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  addBtnText: { fontSize: 12, fontWeight: '800' },

  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    height: 42,
    gap: 8,
    marginBottom: 12,
  },
  searchInput: { flex: 1, fontSize: 13, fontWeight: '500' },

  filterChipsRow: { gap: 8, paddingBottom: 12 },
  filterChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 6,
  },
  filterChipText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },

  emptyCard: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
  },
  emptyText: { fontSize: 13, fontWeight: '500', textAlign: 'center' },

  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 20,
    padding: 15,
    marginBottom: 10,
  },
  itemTitle: { fontSize: 15, fontWeight: '700' },
  itemSub: { fontSize: 12, fontWeight: '500', marginTop: 2 },
  rowActions: { flexDirection: 'row', gap: 8 },
  smallActionBtn: {
    width: 36,
    height: 36,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },

  productAdminCard: {
    borderWidth: 1,
    borderRadius: 22,
    padding: 14,
    marginBottom: 12,
  },
  productTopRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  prodThumb: { width: 64, height: 64, borderRadius: 14, resizeMode: 'contain' },
  thumbEmpty: { justifyContent: 'center', alignItems: 'center' },
  prodCategoryTag: { fontSize: 10, fontWeight: '700', letterSpacing: 0.7, marginBottom: 2 },
  priceStockRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  prodPrice: { fontSize: 14, fontWeight: '800' },
  stockBadge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  stockBadgeText: { fontSize: 11, fontWeight: '700' },

  variantsPreviewRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  variantMiniPill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  variantMiniText: { fontSize: 11, fontWeight: '700' },
  noVariantsHint: { fontSize: 11, fontWeight: '500' },

  prodActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    flexWrap: 'wrap',
  },
  prodActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
  },
  prodActionText: { fontSize: 11, fontWeight: '700' },
  prodDeleteIcon: {
    marginLeft: 'auto',
    width: 32,
    height: 32,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Órdenes
  orderAdminCard: {
    borderWidth: 1,
    borderRadius: 22,
    padding: 15,
    marginBottom: 12,
  },
  orderHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  addressPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 12,
    marginTop: 10,
  },
  addressText: { flex: 1, fontSize: 12, fontWeight: '500' },
  orderItemsList: { marginTop: 10, gap: 4 },
  orderDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  orderDetailText: { flex: 1, fontSize: 12, fontWeight: '600' },
  orderDetailPrice: { fontSize: 12, fontWeight: '700' },
  orderFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    marginTop: 10,
    paddingTop: 10,
  },
  orderTotalText: { fontSize: 14, fontWeight: '800' },
  statusSectionLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginTop: 12,
    marginBottom: 7,
  },
  statusSelectorRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  statusOptionPill: {
    flex: 1,
    minWidth: 92,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  statusOptionText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },

  // Usuarios
  userAdminCard: {
    borderWidth: 1,
    borderRadius: 22,
    padding: 14,
    marginBottom: 10,
  },
  userTopRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  userAvatar: {
    width: 44,
    height: 44,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  userAvatarText: { fontSize: 14, fontWeight: '800' },
  userNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  miniTag: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
  miniTagText: { fontSize: 9, fontWeight: '800' },
  userBadgesRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  roleBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  roleBadgeText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },

  restrictedCard: {
    width: '100%',
    maxWidth: 380,
    borderWidth: 1,
    borderRadius: 24,
    padding: 26,
    alignItems: 'center',
  },
  iconCircleLarge: {
    width: 70,
    height: 70,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  restrictedTitle: { fontSize: 18, fontWeight: '800', textAlign: 'center' },
  restrictedSub: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 20,
    lineHeight: 19,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '86%',
    borderRadius: 26,
    borderWidth: 1,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: { fontSize: 17, fontWeight: '800' },
  modalSubTitle: { fontSize: 12, fontWeight: '600', marginTop: 2 },

  errorBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 10,
    marginBottom: 12,
  },
  errorText: { fontSize: 12, fontWeight: '600' },

  inputLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.7, marginBottom: 6, marginTop: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 10,
  },
  textArea: { minHeight: 82, textAlignVertical: 'top' },

  passwordInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 16,
    marginBottom: 10,
  },
  passwordInnerInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    fontWeight: '500',
  },
  eyeIconBtn: { paddingHorizontal: 14, paddingVertical: 10 },

  permRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
    marginBottom: 8,
  },
  permTitle: { fontSize: 13, fontWeight: '700' },
  permSub: { fontSize: 11, fontWeight: '500', marginTop: 2 },
  togglePill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  togglePillText: { fontSize: 11, fontWeight: '800' },

  catSelectorRow: { gap: 8, paddingVertical: 4, marginBottom: 10 },
  catSelectPill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  catSelectText: { fontSize: 12, fontWeight: '700' },

  sizeAdminRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 16,
    padding: 10,
  },
  sizeBadgeBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sizeBadgeText: { fontSize: 14, fontWeight: '800' },
  stockInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 38,
    fontSize: 14,
    fontWeight: '700',
  },
  saveSizeBtn: {
    paddingHorizontal: 14,
    height: 38,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveSizeBtnText: { fontSize: 12, fontWeight: '800' },
  deleteSizeBtn: {
    width: 36,
    height: 36,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },

  photosRow: { gap: 12, paddingVertical: 14 },
  photoItemBox: {
    width: 115,
    height: 130,
    borderWidth: 1,
    borderRadius: 18,
    overflow: 'hidden',
    position: 'relative',
  },
  photoPreview: { width: '100%', height: '100%', resizeMode: 'contain' },
  deletePhotoBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },

  primaryBtn: {
    borderRadius: 999,
    paddingVertical: 14,
    paddingHorizontal: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  primaryBtnText: { fontSize: 13, fontWeight: '800' },

  confirmMsg: { fontSize: 13, lineHeight: 19, marginTop: 6, marginBottom: 18 },
  confirmActions: { flexDirection: 'row', gap: 10 },
  secondaryBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 13,
    alignItems: 'center',
  },
  secondaryBtnText: { fontSize: 13, fontWeight: '700' },
  dangerBtn: {
    flex: 1,
    borderRadius: 999,
    paddingVertical: 13,
    alignItems: 'center',
  },
  dangerBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
});