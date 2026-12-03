import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  Pressable,
  ScrollView,
  RefreshControl,
  TextInput,
  Modal,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import api from '../../services/api';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useFavorites } from '../../context/FavoritesContext';
import { usePreferences } from '../../context/PreferencesContext';
import { HomeScreenSkeleton } from '../../components/SkeletonLoader';
import { ConnectionError } from '../../components/ConnectionError';

interface Categoria {
  id: number;
  nombre: string;
}

interface Variante {
  id?: number;
  talla: string;
  stock: number;
}

interface Producto {
  id: number;
  nombre: string;
  descripcion?: string;
  precio: string;
  imagenes: { id: number; imagen: string }[];
  categoria?: { id: number; nombre: string };
  variantes?: Variante[];
  calificacion_promedio?: string | number;
  total_resenas?: number;
}

const PAGE_SIZE_OPTIONS = [5, 10, 20];
const SIZE_OPTIONS = ['S', 'M', 'L', 'XL'];

export default function HomeScreen() {
  const { width } = useWindowDimensions();
  const cardWidth = (width - 44) / 2;
  const heroCardWidth = Math.min(width * 0.66, 275);
  const primerEnfoque = useRef(true);

  // Datos y carga
  const [productos, setProductos] = useState<Producto[]>([]);
  const [destacados, setDestacados] = useState<Producto[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [cargando, setCargando] = useState(true);
  const [cargandoPagina, setCargandoPagina] = useState(false);
  const [refrescando, setRefrescando] = useState(false);
  const [errorConexion, setErrorConexion] = useState(false);

  // Filtros y búsqueda en Inicio
  const [busqueda, setBusqueda] = useState('');
  const [busquedaDebounced, setBusquedaDebounced] = useState('');
  const [categoriaActiva, setCategoriaActiva] = useState<number | null>(null);
  const [tallaActiva, setTallaActiva] = useState<string | null>(null);
  const [ordenActivo, setOrdenActivo] = useState<
    '-id' | 'precio' | '-precio' | '-calificacion_promedio'
  >('-id');
  const [mostrarFiltros, setMostrarFiltros] = useState(false);

  // Paginación dinámica
  const [paginaActual, setPaginaActual] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [totalProductos, setTotalProductos] = useState(0);

  // Modal de compra rápida desde tarjeta
  const [productoModal, setProductoModal] = useState<Producto | null>(null);
  const [cargandoDetalleModal, setCargandoDetalleModal] = useState(false);
  const [tallaSeleccionadaModal, setTallaSeleccionadaModal] = useState<string | null>(null);

  // Notificación flotante
  const [aviso, setAviso] = useState<{ texto: string; esRutaCuenta?: boolean } | null>(null);

  const router = useRouter();
  const { addToCart, items, totalItems } = useCart();
  const { isAuthenticated } = useAuth();
  const { isFavorito, toggleFavorito } = useFavorites();
  const { colors, t, language } = usePreferences();

  const mostrarToast = (texto: string, esRutaCuenta = false) => {
    setAviso({ texto, esRutaCuenta });
    setTimeout(() => setAviso(null), 2600);
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setBusquedaDebounced(busqueda.trim());
      setPaginaActual(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [busqueda]);

  const cargarBase = useCallback(() => {
    Promise.all([
      api.get('/categorias/'),
      api.get('/productos/', { params: { page: 1, page_size: 4, ordering: '-id' } }),
    ])
      .then(([resCat, resTop]) => {
        const listaCat = resCat.data.results ? resCat.data.results : resCat.data;
        const listaTop = resTop.data.results ? resTop.data.results : resTop.data;
        setCategorias(listaCat);
        setDestacados(listaTop);
      })
      .catch(() => {});
  }, []);

  const cargarProductos = useCallback(
    (esRefresh = false, silencioso = false) => {
      if (esRefresh) {
        setRefrescando(true);
      } else if (!cargando && !silencioso) {
        setCargandoPagina(true);
      }
      setErrorConexion(false);

      const params: Record<string, any> = {
        page: paginaActual,
        page_size: pageSize,
        ordering: ordenActivo,
      };
      if (busquedaDebounced) params.search = busquedaDebounced;
      if (categoriaActiva !== null) params.categoria = categoriaActiva;
      if (tallaActiva !== null) params.talla = tallaActiva;

      api
        .get('/productos/', { params })
        .then((res) => {
          const lista = res.data.results ? res.data.results : res.data;
          const total = typeof res.data.count === 'number' ? res.data.count : lista.length;
          setProductos(lista);
          setTotalProductos(total);
          setCargando(false);
          setCargandoPagina(false);
          setRefrescando(false);
        })
        .catch((error) => {
          console.error('Error al cargar inicio:', error);
          setErrorConexion(true);
          setCargando(false);
          setCargandoPagina(false);
          setRefrescando(false);
        });
    },
    [paginaActual, pageSize, ordenActivo, busquedaDebounced, categoriaActiva, tallaActiva, cargando]
  );

  useFocusEffect(
    useCallback(() => {
      cargarBase();
      if (primerEnfoque.current) {
        primerEnfoque.current = false;
      } else {
        cargarProductos(false, true);
      }
    }, [cargarBase, cargarProductos, isAuthenticated])
  );

  useEffect(() => {
    cargarProductos();
  }, [paginaActual, pageSize, ordenActivo, busquedaDebounced, categoriaActiva, tallaActiva]);

  const handleToggleFavorito = async (e: any, productoId: number) => {
    e.stopPropagation();
    if (!isAuthenticated) {
      mostrarToast(t.loginForFavorites, true);
      return;
    }
    try {
      await toggleFavorito(productoId);
    } catch (error) {
      console.error('Error al cambiar favorito:', error);
    }
  };

  const abrirCompraRapida = async (e: any, item: Producto) => {
    e.stopPropagation();
    setProductoModal(item);
    setTallaSeleccionadaModal(null);

    if (item.variantes && item.variantes.length > 0) {
      const primeraDisponible = item.variantes.find((v) => v.stock > 0);
      if (primeraDisponible) setTallaSeleccionadaModal(primeraDisponible.talla);
      return;
    }

    setCargandoDetalleModal(true);
    try {
      const res = await api.get(`/productos/${item.id}/`);
      const detalle: Producto = res.data;
      setProductoModal(detalle);
      const primeraDisponible = detalle.variantes?.find((v) => v.stock > 0);
      if (primeraDisponible) setTallaSeleccionadaModal(primeraDisponible.talla);
    } catch (error) {
      console.error('Error al obtener tallas:', error);
    } finally {
      setCargandoDetalleModal(false);
    }
  };

  const confirmarCompraRapida = (irAlCarrito: boolean) => {
    if (!productoModal || !tallaSeleccionadaModal) return;
    const variante = productoModal.variantes?.find((v) => v.talla === tallaSeleccionadaModal);
    if (!variante || variante.stock <= 0) return;

    const yaEnCarrito = items.find(
      (i) => i.id === productoModal.id && i.talla === tallaSeleccionadaModal
    );
    if (yaEnCarrito && yaEnCarrito.cantidad >= variante.stock) {
      mostrarToast(t.maxInCart);
      return;
    }

    addToCart({
      id: productoModal.id,
      nombre: productoModal.nombre,
      precio: parseFloat(productoModal.precio),
      talla: tallaSeleccionadaModal,
      imagen: productoModal.imagenes?.[0]?.imagen,
      stockMax: variante.stock,
    });

    setProductoModal(null);

    if (irAlCarrito) {
      router.push('/(tabs)/carrito' as any);
    } else {
      mostrarToast(`${t.addedToCart} · ${tallaSeleccionadaModal}`);
    }
  };

  const limpiarFiltros = () => {
    setBusqueda('');
    setBusquedaDebounced('');
    setCategoriaActiva(null);
    setTallaActiva(null);
    setOrdenActivo('-id');
    setPaginaActual(1);
  };

  const hayFiltrosActivos =
    busquedaDebounced !== '' ||
    categoriaActiva !== null ||
    tallaActiva !== null ||
    ordenActivo !== '-id';

  const totalPaginas = Math.max(1, Math.ceil(totalProductos / pageSize));

  const nombreCategoriaActiva =
    categoriaActiva === null
      ? t.allProducts
      : categorias.find((c) => c.id === categoriaActiva)?.nombre.toUpperCase() || t.allProducts;

  const renderCalificacionChip = (item: Producto) => {
    const total = Number(item.total_resenas || 0);
    const prom = parseFloat(String(item.calificacion_promedio || 0));
    if (total === 0) return null;
    return (
      <View style={styles.ratingInlineRow}>
        <Ionicons name="star" size={11} color={colors.text} />
        <Text style={[styles.ratingInlineText, { color: colors.text }]}>
          {prom.toFixed(1)}
        </Text>
        <Text style={[styles.ratingInlineCount, { color: colors.subtext }]}>
          ({total})
        </Text>
      </View>
    );
  };

  const renderHeaderCatalogo = () => (
    <View style={styles.feedHeader}>
      {!hayFiltrosActivos && paginaActual === 1 && destacados.length > 0 && (
        <View style={styles.featuredSection}>
          <View style={styles.sectionTitleRow}>
            <View style={styles.titleWithBadge}>
              <View style={[styles.newPill, { backgroundColor: colors.btnBg }]}>
                <Text style={[styles.newPillText, { color: colors.btnText }]}>{t.newPill}</Text>
              </View>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>{t.recentlyAdded}</Text>
            </View>
            <Text style={[styles.sectionHint, { color: colors.subtext }]}>
              {t.latestCount} {destacados.length}
            </Text>
          </View>

          <FlatList
            data={destacados}
            horizontal
            showsHorizontalScrollIndicator={false}
            keyExtractor={(item) => `hero-${item.id}`}
            contentContainerStyle={styles.heroList}
            renderItem={({ item }) => (
              <Pressable
                style={[
                  styles.heroCard,
                  {
                    width: heroCardWidth,
                    borderColor: colors.border,
                    backgroundColor: colors.card,
                  },
                ]}
                onPress={() => router.push(`/producto/${item.id}` as any)}
              >
                <View style={[styles.heroImageContainer, { backgroundColor: colors.surface }]}>
                  {item.imagenes && item.imagenes.length > 0 && (
                    <Image source={{ uri: item.imagenes[0].imagen }} style={styles.heroImage} />
                  )}

                  <View style={[styles.dropTag, { backgroundColor: colors.btnBg }]}>
                    <Text style={[styles.dropTagText, { color: colors.btnText }]}>
                      {t.newArrivalTag}
                    </Text>
                  </View>

                  <Pressable
                    style={[
                      styles.heartButtonHero,
                      { backgroundColor: colors.card, borderColor: colors.border },
                    ]}
                    onPress={(e) => handleToggleFavorito(e, item.id)}
                  >
                    <Ionicons
                      name={isFavorito(item.id) ? 'heart' : 'heart-outline'}
                      size={18}
                      color={colors.text}
                    />
                  </Pressable>

                  <Pressable
                    style={[styles.quickAddFloatingHero, { backgroundColor: colors.btnBg }]}
                    onPress={(e) => abrirCompraRapida(e, item)}
                  >
                    <Ionicons name="bag-add-outline" size={15} color={colors.btnText} />
                    <Text style={[styles.quickAddFloatingText, { color: colors.btnText }]}>
                      + AÑADIR
                    </Text>
                  </Pressable>
                </View>

                <View style={styles.heroInfo}>
                  <View style={styles.heroTopMeta}>
                    {item.categoria?.nombre ? (
                      <Text style={[styles.heroCategory, { color: colors.subtext }]}>
                        {item.categoria.nombre.toUpperCase()}
                      </Text>
                    ) : (
                      <View />
                    )}
                    {renderCalificacionChip(item)}
                  </View>

                  <Text style={[styles.heroName, { color: colors.text }]} numberOfLines={1}>
                    {item.nombre}
                  </Text>
                  <View style={styles.heroBottomRow}>
                    <Text style={[styles.heroPrice, { color: colors.text }]}>
                      ${item.precio} MXN
                    </Text>
                    <View style={[styles.arrowCircle, { backgroundColor: colors.surface }]}>
                      <Ionicons name="arrow-forward" size={14} color={colors.text} />
                    </View>
                  </View>
                </View>
              </Pressable>
            )}
          />
        </View>
      )}

      <View style={styles.allProductsHeader}>
        <View style={styles.catalogTitleGroup}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{nombreCategoriaActiva}</Text>
          <View style={[styles.countPill, { backgroundColor: colors.surface }]}>
            <Text style={[styles.countBadgeText, { color: colors.subtext }]}>
              {totalProductos} {t.pcs}
            </Text>
          </View>
        </View>

        <View style={styles.pageSizeGroup}>
          <Text style={[styles.pageSizeLabel, { color: colors.subtext }]}>Ver:</Text>
          {PAGE_SIZE_OPTIONS.map((size) => {
            const seleccionado = pageSize === size;
            return (
              <Pressable
                key={size}
                onPress={() => {
                  setPageSize(size);
                  setPaginaActual(1);
                }}
                style={[
                  styles.pageSizePill,
                  {
                    backgroundColor: seleccionado ? colors.btnBg : colors.card,
                    borderColor: seleccionado ? colors.btnBg : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.pageSizePillText,
                    { color: seleccionado ? colors.btnText : colors.text },
                  ]}
                >
                  {size}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );

  const renderPaginacionFooter = () => {
    if (totalProductos === 0) return null;

    const paginas = Array.from({ length: totalPaginas }, (_, idx) => idx + 1);

    return (
      <View style={[styles.paginationContainer, { borderTopColor: colors.border }]}>
        <Text style={[styles.paginationSummary, { color: colors.subtext }]}>
          Página {paginaActual} de {totalPaginas} · {totalProductos} {t.pcs.toLowerCase()}
        </Text>

        <View style={styles.paginationControls}>
          <Pressable
            onPress={() => setPaginaActual((p) => Math.max(1, p - 1))}
            disabled={paginaActual === 1}
            style={[
              styles.pageNavBtn,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                opacity: paginaActual === 1 ? 0.4 : 1,
              },
            ]}
          >
            <Ionicons name="chevron-back" size={16} color={colors.text} />
          </Pressable>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pageNumbersRow}
          >
            {paginas.map((num) => {
              const activa = num === paginaActual;
              return (
                <Pressable
                  key={num}
                  onPress={() => setPaginaActual(num)}
                  style={[
                    styles.pageNumberPill,
                    {
                      backgroundColor: activa ? colors.btnBg : colors.card,
                      borderColor: activa ? colors.btnBg : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.pageNumberText,
                      { color: activa ? colors.btnText : colors.text },
                    ]}
                  >
                    {num}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Pressable
            onPress={() => setPaginaActual((p) => Math.min(totalPaginas, p + 1))}
            disabled={paginaActual >= totalPaginas}
            style={[
              styles.pageNavBtn,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                opacity: paginaActual >= totalPaginas ? 0.4 : 1,
              },
            ]}
          >
            <Ionicons name="chevron-forward" size={16} color={colors.text} />
          </Pressable>
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={[styles.header, { backgroundColor: colors.bg, borderBottomColor: colors.border }]}>
        <Text style={[styles.logo, { color: colors.text }]}>GRID27</Text>
        <View style={styles.headerIcons}>
          <Pressable
            onPress={() => router.push('/(tabs)/carrito' as any)}
            style={[
              styles.cartIconBox,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Ionicons name="bag-outline" size={20} color={colors.text} />
            {totalItems > 0 && (
              <View style={[styles.badge, { backgroundColor: colors.btnBg }]}>
                <Text style={[styles.badgeText, { color: colors.btnText }]}>{totalItems}</Text>
              </View>
            )}
          </Pressable>
        </View>
      </View>

      {aviso && (
        <Pressable
          style={[styles.toastBox, { backgroundColor: colors.btnBg }]}
          onPress={() => aviso.esRutaCuenta && router.push('/(tabs)/cuenta' as any)}
        >
          <Text style={[styles.toastText, { color: colors.btnText }]}>{aviso.texto}</Text>
        </Pressable>
      )}

      {!errorConexion && (
        <View style={[styles.topControlsWrapper, { borderBottomColor: colors.border }]}>
          <View style={styles.searchRow}>
            <View
              style={[
                styles.searchInputBox,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Ionicons name="search-outline" size={18} color={colors.subtext} />
              <TextInput
                value={busqueda}
                onChangeText={setBusqueda}
                placeholder={t.searchPlaceholder}
                placeholderTextColor={colors.subtext}
                style={[styles.searchInput, { color: colors.text }]}
              />
              {busqueda.length > 0 && (
                <Pressable onPress={() => setBusqueda('')}>
                  <Ionicons name="close-circle" size={18} color={colors.subtext} />
                </Pressable>
              )}
            </View>

            <Pressable
              onPress={() => setMostrarFiltros((prev) => !prev)}
              style={[
                styles.filterToggleBtn,
                {
                  backgroundColor:
                    mostrarFiltros || tallaActiva !== null || ordenActivo !== '-id'
                      ? colors.btnBg
                      : colors.card,
                  borderColor:
                    mostrarFiltros || tallaActiva !== null || ordenActivo !== '-id'
                      ? colors.btnBg
                      : colors.border,
                },
              ]}
            >
              <Ionicons
                name="options-outline"
                size={18}
                color={
                  mostrarFiltros || tallaActiva !== null || ordenActivo !== '-id'
                    ? colors.btnText
                    : colors.text
                }
              />
            </Pressable>
          </View>

          {mostrarFiltros && (
            <View
              style={[
                styles.filtersDrawer,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <View style={styles.filterGroup}>
                <Text style={[styles.filterGroupLabel, { color: colors.subtext }]}>
                  {t.sizeLabel}
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.filterChipsRow}
                >
                  <Pressable
                    onPress={() => {
                      setTallaActiva(null);
                      setPaginaActual(1);
                    }}
                    style={[
                      styles.miniPill,
                      {
                        backgroundColor: tallaActiva === null ? colors.btnBg : colors.surface,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.miniPillText,
                        { color: tallaActiva === null ? colors.btnText : colors.text },
                      ]}
                    >
                      {t.allSizes}
                    </Text>
                  </Pressable>
                  {SIZE_OPTIONS.map((sz) => {
                    const activa = tallaActiva === sz;
                    return (
                      <Pressable
                        key={sz}
                        onPress={() => {
                          setTallaActiva(activa ? null : sz);
                          setPaginaActual(1);
                        }}
                        style={[
                          styles.miniPill,
                          { backgroundColor: activa ? colors.btnBg : colors.surface },
                        ]}
                      >
                        <Text
                          style={[
                            styles.miniPillText,
                            { color: activa ? colors.btnText : colors.text },
                          ]}
                        >
                          {sz}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              <View style={styles.filterGroup}>
                <Text style={[styles.filterGroupLabel, { color: colors.subtext }]}>
                  {t.sortLabel}
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.filterChipsRow}
                >
                  {[
                    { key: '-id', label: t.sortRecent },
                    {
                      key: '-calificacion_promedio',
                      label: language === 'en' ? 'Top rated' : 'Mejor valoradas',
                    },
                    { key: 'precio', label: t.sortLowPrice },
                    { key: '-precio', label: t.sortHighPrice },
                  ].map((opt) => {
                    const activo = ordenActivo === opt.key;
                    return (
                      <Pressable
                        key={opt.key}
                        onPress={() => {
                          setOrdenActivo(opt.key as any);
                          setPaginaActual(1);
                        }}
                        style={[
                          styles.miniPill,
                          { backgroundColor: activo ? colors.btnBg : colors.surface },
                        ]}
                      >
                        <Text
                          style={[
                            styles.miniPillText,
                            { color: activo ? colors.btnText : colors.text },
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              {hayFiltrosActivos && (
                <Pressable onPress={limpiarFiltros} style={styles.clearFiltersLink}>
                  <Text style={[styles.clearFiltersText, { color: colors.subtext }]}>
                    {t.clear}
                  </Text>
                </Pressable>
              )}
            </View>
          )}

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoriesContainer}
          >
            <Pressable
              onPress={() => {
                setCategoriaActiva(null);
                setPaginaActual(1);
              }}
              style={[
                styles.catChip,
                {
                  borderColor: categoriaActiva === null ? colors.btnBg : colors.border,
                  backgroundColor: categoriaActiva === null ? colors.btnBg : colors.card,
                },
              ]}
            >
              <Text
                style={[
                  styles.catChipText,
                  { color: categoriaActiva === null ? colors.btnText : colors.text },
                ]}
              >
                {t.all}
              </Text>
            </Pressable>

            {categorias.map((cat) => {
              const activa = categoriaActiva === cat.id;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => {
                    setCategoriaActiva(cat.id);
                    setPaginaActual(1);
                  }}
                  style={[
                    styles.catChip,
                    {
                      borderColor: activa ? colors.btnBg : colors.border,
                      backgroundColor: activa ? colors.btnBg : colors.card,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.catChipText,
                      { color: activa ? colors.btnText : colors.text },
                    ]}
                  >
                    {cat.nombre}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {cargando ? (
        <HomeScreenSkeleton />
      ) : errorConexion ? (
        <ConnectionError
          onRetry={() => {
            setCargando(true);
            cargarBase();
            cargarProductos();
          }}
        />
      ) : (
        <FlatList
          data={productos}
          keyExtractor={(item) => item.id.toString()}
          numColumns={2}
          ListHeaderComponent={renderHeaderCatalogo}
          ListFooterComponent={renderPaginacionFooter}
          contentContainerStyle={styles.list}
          columnWrapperStyle={styles.row}
          style={{ opacity: cargandoPagina ? 0.65 : 1 }}
          refreshControl={
            <RefreshControl
              refreshing={refrescando}
              onRefresh={() => {
                cargarBase();
                cargarProductos(true);
              }}
              tintColor={colors.text}
              colors={[colors.text]}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={[styles.emptyText, { color: colors.subtext }]}>{t.emptyCategory}</Text>
              {hayFiltrosActivos && (
                <Pressable
                  onPress={limpiarFiltros}
                  style={[styles.resetEmptyBtn, { backgroundColor: colors.btnBg }]}
                >
                  <Text style={[styles.resetEmptyBtnText, { color: colors.btnText }]}>
                    {t.clear}
                  </Text>
                </Pressable>
              )}
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              style={[
                styles.card,
                { width: cardWidth, borderColor: colors.border, backgroundColor: colors.card },
              ]}
              onPress={() => router.push(`/producto/${item.id}` as any)}
            >
              <View style={[styles.imageContainer, { backgroundColor: colors.surface }]}>
                {item.imagenes && item.imagenes.length > 0 && (
                  <Image source={{ uri: item.imagenes[0].imagen }} style={styles.image} />
                )}

                <Pressable
                  style={[
                    styles.heartButton,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                  onPress={(e) => handleToggleFavorito(e, item.id)}
                >
                  <Ionicons
                    name={isFavorito(item.id) ? 'heart' : 'heart-outline'}
                    size={16}
                    color={colors.text}
                  />
                </Pressable>

                <Pressable
                  style={[styles.quickBagCircle, { backgroundColor: colors.btnBg }]}
                  onPress={(e) => abrirCompraRapida(e, item)}
                >
                  <Ionicons name="bag-add-outline" size={16} color={colors.btnText} />
                </Pressable>
              </View>

              <View style={styles.cardInfo}>
                <Text style={[styles.productName, { color: colors.text }]} numberOfLines={1}>
                  {item.nombre}
                </Text>

                <View style={styles.priceAndStarsRow}>
                  <Text style={[styles.productPrice, { color: colors.subtext }]}>
                    ${item.precio} MXN
                  </Text>
                  {renderCalificacionChip(item)}
                </View>

                <Pressable
                  style={[
                    styles.cardBuyBtn,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                  onPress={(e) => abrirCompraRapida(e, item)}
                >
                  <Ionicons name="add" size={15} color={colors.text} />
                  <Text style={[styles.cardBuyBtnText, { color: colors.text }]}>
                    Comprar
                  </Text>
                </Pressable>
              </View>
            </Pressable>
          )}
        />
      )}

      <Modal
        visible={productoModal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setProductoModal(null)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setProductoModal(null)}>
          <Pressable
            style={[
              styles.modalCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            {productoModal && (
              <>
                <View style={styles.modalHeader}>
                  <View style={styles.modalProductSummary}>
                    {productoModal.imagenes?.[0]?.imagen && (
                      <Image
                        source={{ uri: productoModal.imagenes[0].imagen }}
                        style={[styles.modalThumb, { backgroundColor: colors.surface }]}
                      />
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.modalTitle, { color: colors.text }]} numberOfLines={2}>
                        {productoModal.nombre}
                      </Text>
                      <Text style={[styles.modalPrice, { color: colors.subtext }]}>
                        ${productoModal.precio} MXN
                      </Text>
                    </View>
                  </View>
                  <Pressable onPress={() => setProductoModal(null)} style={styles.modalCloseBtn}>
                    <Ionicons name="close" size={22} color={colors.text} />
                  </Pressable>
                </View>

                <Text style={[styles.modalSizeLabel, { color: colors.subtext }]}>
                  {t.selectSize}
                </Text>

                {cargandoDetalleModal ? (
                  <ActivityIndicator color={colors.text} style={{ marginVertical: 20 }} />
                ) : (
                  <View style={styles.modalSizesGrid}>
                    {(productoModal.variantes || []).map((v) => {
                      const sinStock = v.stock <= 0;
                      const elegida = tallaSeleccionadaModal === v.talla;
                      return (
                        <Pressable
                          key={v.talla}
                          disabled={sinStock}
                          onPress={() => setTallaSeleccionadaModal(v.talla)}
                          style={[
                            styles.modalSizePill,
                            {
                              backgroundColor: elegida ? colors.btnBg : colors.surface,
                              borderColor: elegida ? colors.btnBg : colors.border,
                              opacity: sinStock ? 0.35 : 1,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.modalSizeText,
                              { color: elegida ? colors.btnText : colors.text },
                            ]}
                          >
                            {v.talla}
                          </Text>
                          <Text
                            style={[
                              styles.modalStockHint,
                              { color: elegida ? colors.btnText : colors.subtext },
                            ]}
                          >
                            {sinStock ? t.soldOut : `${v.stock} disp.`}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}

                <View style={styles.modalActionsRow}>
                  <Pressable
                    disabled={!tallaSeleccionadaModal}
                    onPress={() => confirmarCompraRapida(false)}
                    style={[
                      styles.modalSecondaryBtn,
                      {
                        borderColor: colors.border,
                        backgroundColor: colors.surface,
                        opacity: tallaSeleccionadaModal ? 1 : 0.4,
                      },
                    ]}
                  >
                    <Ionicons name="bag-add-outline" size={18} color={colors.text} />
                    <Text style={[styles.modalSecondaryBtnText, { color: colors.text }]}>
                      {t.addToCart}
                    </Text>
                  </Pressable>

                  <Pressable
                    disabled={!tallaSeleccionadaModal}
                    onPress={() => confirmarCompraRapida(true)}
                    style={[
                      styles.modalPrimaryBtn,
                      {
                        backgroundColor: colors.btnBg,
                        opacity: tallaSeleccionadaModal ? 1 : 0.4,
                      },
                    ]}
                  >
                    <Text style={[styles.modalPrimaryBtnText, { color: colors.btnText }]}>
                      Comprar ahora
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  logo: { fontSize: 22, fontWeight: '800', letterSpacing: 1.5 },
  headerIcons: { flexDirection: 'row', alignItems: 'center' },
  cartIconBox: {
    position: 'relative',
    width: 40,
    height: 40,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  badgeText: { fontSize: 10, fontWeight: '800' },

  toastBox: {
    marginHorizontal: 16,
    marginTop: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 999,
    alignSelf: 'center',
  },
  toastText: { fontSize: 12, fontWeight: '700', letterSpacing: 0.4, textAlign: 'center' },

  topControlsWrapper: {
    paddingTop: 10,
    paddingBottom: 6,
    borderBottomWidth: 1,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 10,
  },
  searchInputBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    height: 42,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
  },
  filterToggleBtn: {
    width: 42,
    height: 42,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  filtersDrawer: {
    marginHorizontal: 16,
    marginTop: 10,
    padding: 12,
    borderRadius: 18,
    borderWidth: 1,
    gap: 10,
  },
  filterGroup: { gap: 6 },
  filterGroupLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8 },
  filterChipsRow: { gap: 6 },
  miniPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  miniPillText: { fontSize: 11, fontWeight: '700' },
  clearFiltersLink: { alignSelf: 'flex-end', paddingTop: 2 },
  clearFiltersText: { fontSize: 11, fontWeight: '700', textDecorationLine: 'underline' },

  categoriesContainer: { paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
  catChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 7,
  },
  catChipText: { fontSize: 12, fontWeight: '700', letterSpacing: 0.3 },

  feedHeader: { marginBottom: 14 },
  featuredSection: {
    paddingTop: 14,
    paddingBottom: 16,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  titleWithBadge: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  newPill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  newPillText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  sectionTitle: { fontSize: 16, fontWeight: '800', letterSpacing: -0.2 },
  sectionHint: { fontSize: 11, fontWeight: '600' },

  heroList: { paddingRight: 8, gap: 14 },
  heroCard: {
    borderWidth: 1,
    borderRadius: 22,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  heroImageContainer: {
    width: '100%',
    height: 230,
    position: 'relative',
  },
  heroImage: { width: '100%', height: '100%', resizeMode: 'contain' },
  dropTag: {
    position: 'absolute',
    top: 12,
    left: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  dropTagText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  heartButtonHero: {
    position: 'absolute',
    top: 10,
    right: 10,
    borderWidth: 1,
    width: 34,
    height: 34,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickAddFloatingHero: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  quickAddFloatingText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.4 },
  heroInfo: { padding: 14 },
  heroTopMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  heroCategory: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8 },
  heroName: { fontSize: 15, fontWeight: '700' },
  heroBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  heroPrice: { fontSize: 14, fontWeight: '800' },
  arrowCircle: {
    width: 28,
    height: 28,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },

  ratingInlineRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  ratingInlineText: { fontSize: 11, fontWeight: '800' },
  ratingInlineCount: { fontSize: 10, fontWeight: '600' },

  allProductsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  catalogTitleGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  countPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  countBadgeText: { fontSize: 11, fontWeight: '700' },

  pageSizeGroup: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  pageSizeLabel: { fontSize: 11, fontWeight: '600', marginRight: 2 },
  pageSizePill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pageSizePillText: { fontSize: 11, fontWeight: '700' },

  list: { paddingHorizontal: 16, paddingBottom: 44 },
  row: { justifyContent: 'space-between' },
  emptyBox: { alignItems: 'center', marginTop: 44, gap: 12 },
  emptyText: { textAlign: 'center', fontWeight: '600', fontSize: 13 },
  resetEmptyBtn: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999 },
  resetEmptyBtnText: { fontSize: 12, fontWeight: '700' },

  card: {
    marginBottom: 14,
    borderWidth: 1,
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  imageContainer: {
    width: '100%',
    height: 170,
    position: 'relative',
  },
  image: { width: '100%', height: '100%', resizeMode: 'contain' },
  heartButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    borderWidth: 1,
    width: 30,
    height: 30,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickBagCircle: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardInfo: { padding: 11 },
  productName: { fontSize: 13, fontWeight: '700' },
  priceAndStarsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
  },
  productPrice: { fontSize: 12, fontWeight: '600' },
  cardBuyBtn: {
    marginTop: 9,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 7,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
  },
  cardBuyBtnText: { fontSize: 12, fontWeight: '700' },

  paginationContainer: {
    marginTop: 12,
    paddingTop: 16,
    borderTopWidth: 1,
    alignItems: 'center',
    gap: 10,
  },
  paginationSummary: { fontSize: 12, fontWeight: '600' },
  paginationControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pageNavBtn: {
    width: 36,
    height: 36,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pageNumbersRow: { gap: 6, alignItems: 'center' },
  pageNumberPill: {
    minWidth: 36,
    height: 36,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  pageNumberText: { fontSize: 12, fontWeight: '700' },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 26,
    borderWidth: 1,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  modalProductSummary: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  modalThumb: { width: 58, height: 58, borderRadius: 14, resizeMode: 'contain' },
  modalTitle: { fontSize: 15, fontWeight: '800' },
  modalPrice: { fontSize: 13, fontWeight: '600', marginTop: 3 },
  modalCloseBtn: { padding: 4 },
  modalSizeLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6, marginTop: 18, marginBottom: 10 },
  modalSizesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  modalSizePill: {
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
    minWidth: 70,
  },
  modalSizeText: { fontSize: 14, fontWeight: '800' },
  modalStockHint: { fontSize: 10, fontWeight: '600', marginTop: 2 },
  modalActionsRow: { flexDirection: 'row', gap: 10, marginTop: 20 },
  modalSecondaryBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 13,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  modalSecondaryBtnText: { fontSize: 12, fontWeight: '700' },
  modalPrimaryBtn: {
    flex: 1,
    borderRadius: 999,
    paddingVertical: 13,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalPrimaryBtnText: { fontSize: 12, fontWeight: '800' },
});