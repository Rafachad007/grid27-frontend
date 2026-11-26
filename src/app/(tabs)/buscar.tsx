import {
  View,
  Text,
  StyleSheet,
  TextInput,
  FlatList,
  Image,
  Pressable,
  ScrollView,
  RefreshControl,
  Modal,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import api from '../../services/api';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useFavorites } from '../../context/FavoritesContext';
import { usePreferences } from '../../context/PreferencesContext';
import { ProductGridSkeleton } from '../../components/SkeletonLoader';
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
  precio: string;
  talla?: string;
  imagenes: { id: number; imagen: string }[];
  variantes?: Variante[];
}

export default function BuscarScreen() {
  const { width } = useWindowDimensions();
  const cardWidth = (width - 44) / 2;
  const router = useRouter();
  const { addToCart, items } = useCart();
  const { isAuthenticated } = useAuth();
  const { isFavorito, toggleFavorito } = useFavorites();
  const { colors, t } = usePreferences();

  const [busqueda, setBusqueda] = useState('');
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [categoriaId, setCategoriaId] = useState<number | null>(null);
  const [talla, setTalla] = useState<string>('TODAS');
  const [orden, setOrden] = useState<string>('-id');
  const [mostrarFiltros, setMostrarFiltros] = useState(false);

  const [resultados, setResultados] = useState<Producto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [errorConexion, setErrorConexion] = useState(false);
  const [nextPageUrl, setNextPageUrl] = useState<string | null>(null);
  const [cargandoMas, setCargandoMas] = useState(false);

  // Modal de compra rápida
  const [productoModal, setProductoModal] = useState<Producto | null>(null);
  const [cargandoDetalleModal, setCargandoDetalleModal] = useState(false);
  const [tallaSeleccionadaModal, setTallaSeleccionadaModal] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ texto: string; esRutaCuenta?: boolean } | null>(null);

  const mostrarToast = (texto: string, esRutaCuenta = false) => {
    setAviso({ texto, esRutaCuenta });
    setTimeout(() => setAviso(null), 2500);
  };

  const cargarCategorias = useCallback(() => {
    api
      .get('/categorias/')
      .then((res) => {
        const lista = res.data.results ? res.data.results : res.data;
        setCategorias(lista);
      })
      .catch((err) => console.error('Error al cargar categorías:', err));
  }, []);

  useEffect(() => {
    cargarCategorias();
  }, [cargarCategorias]);

  const buscarProductos = useCallback(
    (esRefresh = false) => {
      if (esRefresh) {
        setRefrescando(true);
      } else {
        setCargando(true);
      }
      setErrorConexion(false);

      const params: Record<string, any> = { ordering: orden };
      if (busqueda.trim()) params.search = busqueda.trim();
      if (categoriaId !== null) params.categoria = categoriaId;
      if (talla !== 'TODAS') params.talla = talla;

      api
        .get('/productos/', { params })
        .then((res) => {
          const lista = res.data.results ? res.data.results : res.data;
          setResultados(lista);
          setNextPageUrl(res.data.next || null);
        })
        .catch((err) => {
          console.error('Error al buscar productos:', err);
          setErrorConexion(true);
        })
        .finally(() => {
          setCargando(false);
          setRefrescando(false);
        });
    },
    [busqueda, categoriaId, talla, orden]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      buscarProductos(false);
    }, 300);

    return () => clearTimeout(timer);
  }, [buscarProductos]);

  const cargarMasResultados = () => {
    if (!nextPageUrl || cargandoMas) return;
    setCargandoMas(true);
    api
      .get(nextPageUrl)
      .then((res) => {
        const nuevos = res.data.results ? res.data.results : res.data;
        setResultados((prev) => {
          const ids = new Set(prev.map((p) => p.id));
          return [...prev, ...nuevos.filter((p: Producto) => !ids.has(p.id))];
        });
        setNextPageUrl(res.data.next || null);
      })
      .catch((err) => console.error('Error al cargar más resultados:', err))
      .finally(() => setCargandoMas(false));
  };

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
    setCategoriaId(null);
    setTalla('TODAS');
    setOrden('-id');
  };

  const filtrosActivosCount =
    (categoriaId !== null ? 1 : 0) +
    (talla !== 'TODAS' ? 1 : 0) +
    (orden !== '-id' ? 1 : 0);

  const hayFiltrosActivos = busqueda.trim() !== '' || filtrosActivosCount > 0;

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t.exploreTitle}</Text>
        {hayFiltrosActivos && (
          <Pressable
            onPress={limpiarFiltros}
            style={[
              styles.resetPill,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.resetText, { color: colors.text }]}>{t.clear}</Text>
          </Pressable>
        )}
      </View>

      {aviso && (
        <Pressable
          style={[styles.toastBox, { backgroundColor: colors.btnBg }]}
          onPress={() => aviso.esRutaCuenta && router.push('/(tabs)/cuenta' as any)}
        >
          <Text style={[styles.toastText, { color: colors.btnText }]}>{aviso.texto}</Text>
        </Pressable>
      )}

      <View
        style={[
          styles.searchSection,
          { borderBottomColor: colors.border, backgroundColor: colors.bg },
        ]}
      >
        <View style={styles.searchRow}>
          <View
            style={[
              styles.searchBox,
              { borderColor: colors.border, backgroundColor: colors.card },
            ]}
          >
            <Ionicons name="search-outline" size={18} color={colors.subtext} />
            <TextInput
              style={[styles.searchInput, { color: colors.text }]}
              placeholder={t.searchPlaceholder}
              placeholderTextColor={colors.subtext}
              value={busqueda}
              onChangeText={setBusqueda}
              autoCapitalize="none"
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
                borderColor:
                  mostrarFiltros || filtrosActivosCount > 0 ? colors.btnBg : colors.border,
                backgroundColor:
                  mostrarFiltros || filtrosActivosCount > 0 ? colors.btnBg : colors.card,
              },
            ]}
          >
            <Ionicons
              name="options-outline"
              size={20}
              color={
                mostrarFiltros || filtrosActivosCount > 0 ? colors.btnText : colors.text
              }
            />
            {!mostrarFiltros && filtrosActivosCount > 0 && (
              <View
                style={[
                  styles.filterBadge,
                  { backgroundColor: colors.card, borderColor: colors.btnBg },
                ]}
              >
                <Text style={[styles.filterBadgeText, { color: colors.text }]}>
                  {filtrosActivosCount}
                </Text>
              </View>
            )}
          </Pressable>
        </View>

        {mostrarFiltros && (
          <View
            style={[
              styles.filtersDrawer,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            {categorias.length > 0 && (
              <View style={styles.filterGroup}>
                <Text style={[styles.filterLabel, { color: colors.subtext }]}>
                  {t.categoryLabel}
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <Pressable
                    style={[
                      styles.chip,
                      {
                        borderColor: categoriaId === null ? colors.btnBg : colors.border,
                        backgroundColor: categoriaId === null ? colors.btnBg : colors.surface,
                      },
                    ]}
                    onPress={() => setCategoriaId(null)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: categoriaId === null ? colors.btnText : colors.text },
                      ]}
                    >
                      {t.allFem}
                    </Text>
                  </Pressable>

                  {categorias.map((cat) => {
                    const activa = categoriaId === cat.id;
                    return (
                      <Pressable
                        key={cat.id}
                        style={[
                          styles.chip,
                          {
                            borderColor: activa ? colors.btnBg : colors.border,
                            backgroundColor: activa ? colors.btnBg : colors.surface,
                          },
                        ]}
                        onPress={() => setCategoriaId(cat.id)}
                      >
                        <Text
                          style={[
                            styles.chipText,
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

            <View style={styles.filterGroup}>
              <Text style={[styles.filterLabel, { color: colors.subtext }]}>{t.sizeLabel}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {['TODAS', 'S', 'M', 'L', 'XL', 'U'].map((sz) => {
                  const activa = talla === sz;
                  return (
                    <Pressable
                      key={sz}
                      style={[
                        styles.chip,
                        {
                          borderColor: activa ? colors.btnBg : colors.border,
                          backgroundColor: activa ? colors.btnBg : colors.surface,
                        },
                      ]}
                      onPress={() => setTalla(sz)}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          { color: activa ? colors.btnText : colors.text },
                        ]}
                      >
                        {sz === 'TODAS' ? t.allSizes : sz}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            <View style={styles.filterGroup}>
              <Text style={[styles.filterLabel, { color: colors.subtext }]}>{t.sortLabel}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {[
                  { label: t.sortRecent, val: '-id' },
                  { label: t.sortLowPrice, val: 'precio' },
                  { label: t.sortHighPrice, val: '-precio' },
                ].map((opt) => {
                  const activo = orden === opt.val;
                  return (
                    <Pressable
                      key={opt.val}
                      style={[
                        styles.chip,
                        {
                          borderColor: activo ? colors.btnBg : colors.border,
                          backgroundColor: activo ? colors.btnBg : colors.surface,
                        },
                      ]}
                      onPress={() => setOrden(opt.val)}
                    >
                      <Text
                        style={[
                          styles.chipText,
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
          </View>
        )}
      </View>

      {cargando ? (
        <ProductGridSkeleton count={4} />
      ) : errorConexion ? (
        <ConnectionError
          onRetry={() => {
            cargarCategorias();
            buscarProductos(false);
          }}
        />
      ) : (
        <FlatList
          data={resultados}
          keyExtractor={(item) => item.id.toString()}
          numColumns={2}
          contentContainerStyle={styles.list}
          columnWrapperStyle={styles.row}
          refreshControl={
            <RefreshControl
              refreshing={refrescando}
              onRefresh={() => buscarProductos(true)}
              tintColor={colors.text}
              colors={[colors.text]}
            />
          }
          ListHeaderComponent={
            <View style={styles.resultsHeaderRow}>
              <View style={[styles.countPill, { backgroundColor: colors.surface }]}>
                <Text style={[styles.resultsCount, { color: colors.subtext }]}>
                  {resultados.length} {t.resultsFound}
                </Text>
              </View>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <View style={[styles.emptyIconCircle, { backgroundColor: colors.surface }]}>
                <Ionicons name="search-outline" size={34} color={colors.subtext} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>{t.noMatches}</Text>
              <Text style={[styles.emptySub, { color: colors.subtext }]}>{t.noMatchesSub}</Text>
            </View>
          }
          ListFooterComponent={
            nextPageUrl ? (
              <Pressable
                style={[
                  styles.loadMoreBtn,
                  { borderColor: colors.border, backgroundColor: colors.card },
                  cargandoMas && { opacity: 0.6 },
                ]}
                onPress={cargarMasResultados}
                disabled={cargandoMas}
              >
                <Text style={[styles.loadMoreText, { color: colors.text }]}>
                  {cargandoMas ? t.loadingMore : t.loadMore}
                </Text>
              </Pressable>
            ) : null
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
                <Text style={[styles.productPrice, { color: colors.subtext }]}>
                  ${item.precio} MXN
                </Text>

                <Pressable
                  style={[
                    styles.cardBuyBtn,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                  onPress={(e) => abrirCompraRapida(e, item)}
                >
                  <Ionicons name="add" size={15} color={colors.text} />
                  <Text style={[styles.cardBuyBtnText, { color: colors.text }]}>Comprar</Text>
                </Pressable>
              </View>
            </Pressable>
          )}
        />
      )}

      {/* Modal de Compra Rápida */}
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
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 20, fontWeight: '800', letterSpacing: 0.4 },
  resetPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  resetText: { fontSize: 11, fontWeight: '700' },

  toastBox: {
    marginHorizontal: 16,
    marginTop: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 999,
    alignSelf: 'center',
  },
  toastText: { fontSize: 12, fontWeight: '700', letterSpacing: 0.4, textAlign: 'center' },

  searchSection: { padding: 14, borderBottomWidth: 1 },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    height: 44,
  },
  searchInput: { flex: 1, marginLeft: 8, fontSize: 14, fontWeight: '500' },
  filterToggleBtn: {
    width: 44,
    height: 44,
    borderWidth: 1,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  filterBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  filterBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  filtersDrawer: {
    marginTop: 12,
    padding: 14,
    borderRadius: 20,
    borderWidth: 1,
    gap: 12,
  },
  filterGroup: { gap: 6 },
  filterLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8 },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
    marginRight: 8,
  },
  chipText: { fontSize: 11, fontWeight: '700' },

  list: { padding: 16, paddingBottom: 44 },
  row: { justifyContent: 'space-between' },
  resultsHeaderRow: { flexDirection: 'row', marginBottom: 12 },
  countPill: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999 },
  resultsCount: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },

  emptyBox: { alignItems: 'center', marginTop: 48, paddingHorizontal: 24 },
  emptyIconCircle: {
    width: 76,
    height: 76,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyTitle: { fontSize: 17, fontWeight: '800', marginTop: 14 },
  emptySub: { fontSize: 13, textAlign: 'center', marginTop: 6, lineHeight: 19 },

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
  productPrice: { fontSize: 12, fontWeight: '600', marginTop: 3 },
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

  loadMoreBtn: {
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  loadMoreText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
  },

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