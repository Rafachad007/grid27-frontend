import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  Pressable,
  Modal,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { useCallback, useState } from 'react';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useFavorites } from '../../context/FavoritesContext';
import { usePreferences } from '../../context/PreferencesContext';
import { ProductGridSkeleton } from '../../components/SkeletonLoader';

interface Variante {
  id?: number;
  talla: string;
  stock: number;
}

interface Producto {
  id: number;
  nombre: string;
  precio: string;
  imagenes: { id: number; imagen: string }[];
  variantes?: Variante[];
}

export default function FavoritosScreen() {
  const { width } = useWindowDimensions();
  const cardWidth = (width - 44) / 2;

  const { isAuthenticated } = useAuth();
  const { addToCart, items } = useCart();
  const { toggleFavorito } = useFavorites();
  const { colors, t } = usePreferences();
  const router = useRouter();

  const [favoritos, setFavoritos] = useState<Producto[]>([]);
  const [cargando, setCargando] = useState(false);

  // Modal de compra rápida desde Favoritos
  const [productoModal, setProductoModal] = useState<Producto | null>(null);
  const [cargandoDetalleModal, setCargandoDetalleModal] = useState(false);
  const [tallaSeleccionadaModal, setTallaSeleccionadaModal] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const mostrarToast = (texto: string) => {
    setAviso(texto);
    setTimeout(() => setAviso(null), 2400);
  };

  const cargarFavoritos = useCallback(() => {
    if (!isAuthenticated) {
      setFavoritos([]);
      return;
    }

    setCargando(true);
    api
      .get('/productos/mis_favoritos/')
      .then((response) => {
        const lista = response.data.results ? response.data.results : response.data;
        setFavoritos(lista);
        setCargando(false);
      })
      .catch((error) => {
        console.error('Error al cargar favoritos:', error);
        setCargando(false);
      });
  }, [isAuthenticated]);

  useFocusEffect(
    useCallback(() => {
      cargarFavoritos();
    }, [cargarFavoritos])
  );

  const quitarFavorito = async (e: any, productoId: number) => {
    e.stopPropagation();
    try {
      await toggleFavorito(productoId);
      setFavoritos((prev) => prev.filter((item) => item.id !== productoId));
    } catch (error) {
      console.error('Error al quitar favorito:', error);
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

  if (!isAuthenticated) {
    return (
      <View style={[styles.container, { backgroundColor: colors.bg }]}>
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>{t.favoritesTitle}</Text>
        </View>
        <View style={styles.centerBox}>
          <View style={[styles.emptyIconCircle, { backgroundColor: colors.surface }]}>
            <Ionicons name="heart-outline" size={38} color={colors.text} />
          </View>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>{t.accessRequired}</Text>
          <Text style={[styles.emptySub, { color: colors.subtext }]}>{t.accessRequiredSub}</Text>
          <Pressable
            style={[styles.primaryBtn, { backgroundColor: colors.btnBg }]}
            onPress={() => router.push('/(tabs)/cuenta' as any)}
          >
            <Text style={[styles.primaryBtnText, { color: colors.btnText }]}>{t.goToAccount}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t.favoritesTitle}</Text>
        <View style={[styles.countPill, { backgroundColor: colors.surface }]}>
          <Text style={[styles.countPillText, { color: colors.subtext }]}>
            {favoritos.length}
          </Text>
        </View>
      </View>

      {aviso && (
        <View style={[styles.toastBox, { backgroundColor: colors.btnBg }]}>
          <Text style={[styles.toastText, { color: colors.btnText }]}>{aviso}</Text>
        </View>
      )}

      {cargando ? (
        <ProductGridSkeleton count={4} />
      ) : (
        <FlatList
          data={favoritos}
          keyExtractor={(item) => item.id.toString()}
          numColumns={2}
          contentContainerStyle={styles.list}
          columnWrapperStyle={styles.row}
          ListEmptyComponent={
            <View style={[styles.centerBox, { marginTop: 72 }]}>
              <View style={[styles.emptyIconCircle, { backgroundColor: colors.surface }]}>
                <Ionicons name="heart-dislike-outline" size={36} color={colors.subtext} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>{t.noFavorites}</Text>
              <Text style={[styles.emptySub, { color: colors.subtext }]}>{t.noFavoritesSub}</Text>
              <Pressable
                style={[styles.primaryBtn, { backgroundColor: colors.btnBg }]}
                onPress={() => router.push('/(tabs)/' as any)}
              >
                <Text style={[styles.primaryBtnText, { color: colors.btnText }]}>
                  {t.exploreCatalog}
                </Text>
              </Pressable>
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
                  onPress={(e) => quitarFavorito(e, item.id)}
                >
                  <Ionicons name="heart" size={16} color={colors.text} />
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
                  <Ionicons name="bag-add-outline" size={14} color={colors.text} />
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
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 20, fontWeight: '800', letterSpacing: 0.4 },
  countPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  countPillText: { fontSize: 12, fontWeight: '700' },

  toastBox: {
    marginHorizontal: 16,
    marginTop: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 999,
    alignSelf: 'center',
  },
  toastText: { fontSize: 12, fontWeight: '700', letterSpacing: 0.4, textAlign: 'center' },

  centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 28 },
  emptyIconCircle: {
    width: 84,
    height: 84,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyTitle: { fontSize: 18, fontWeight: '800', marginTop: 16 },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 24,
    lineHeight: 19,
  },
  primaryBtn: { paddingHorizontal: 26, paddingVertical: 15, borderRadius: 999 },
  primaryBtnText: { fontWeight: '800', letterSpacing: 0.8, fontSize: 12 },

  list: { padding: 16, paddingBottom: 44 },
  row: { justifyContent: 'space-between' },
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
    gap: 5,
  },
  cardBuyBtnText: { fontSize: 12, fontWeight: '700' },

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