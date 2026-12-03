import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  Pressable,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useCallback, useState } from 'react';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import api from '../../services/api';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { usePreferences } from '../../context/PreferencesContext';

interface DireccionGuardada {
  id: number;
  etiqueta: string;
  direccion: string;
  fecha_creacion: string;
}

export default function CarritoScreen() {
  const { items, updateQuantity, removeFromCart, clearCart, totalItems, totalPrice } = useCart();
  const { isAuthenticated } = useAuth();
  const { colors, t } = usePreferences();
  const router = useRouter();

  // Direcciones guardadas y nueva dirección
  const [direccionesGuardadas, setDireccionesGuardadas] = useState<DireccionGuardada[]>([]);
  const [cargandoDirecciones, setCargandoDirecciones] = useState(false);
  const [modoDireccion, setModoDireccion] = useState<'guardada' | 'nueva'>('nueva');
  const [direccionSeleccionadaId, setDireccionSeleccionadaId] = useState<number | null>(null);

  const [direccion, setDireccion] = useState('');
  const [guardarDireccion, setGuardarDireccion] = useState(false);
  const [etiquetaDireccion, setEtiquetaDireccion] = useState('');

  const [enviandoOrden, setEnviandoOrden] = useState(false);
  const [errorCheckout, setErrorCheckout] = useState<string | null>(null);
  const [ordenCreadaId, setOrdenCreadaId] = useState<number | null>(null);

  const cargarDirecciones = useCallback(async () => {
    if (!isAuthenticated) {
      setDireccionesGuardadas([]);
      setModoDireccion('nueva');
      setDireccionSeleccionadaId(null);
      return;
    }

    setCargandoDirecciones(true);
    try {
      const res = await api.get('/direcciones/');
      const lista: DireccionGuardada[] = res.data.results ? res.data.results : res.data;
      setDireccionesGuardadas(lista);

      if (lista.length > 0) {
        setDireccionSeleccionadaId((prevId) =>
          prevId && lista.some((d) => d.id === prevId) ? prevId : lista[0].id
        );
        setModoDireccion((prevModo) => (prevModo === 'nueva' && direccion.trim() ? 'nueva' : 'guardada'));
      } else {
        setDireccionSeleccionadaId(null);
        setModoDireccion('nueva');
      }
    } catch (err) {
      console.error('Error al cargar direcciones guardadas:', err);
    } finally {
      setCargandoDirecciones(false);
    }
  }, [isAuthenticated, direccion]);

  useFocusEffect(
    useCallback(() => {
      cargarDirecciones();
    }, [isAuthenticated])
  );

  const eliminarDireccionGuardada = async (dirId: number) => {
    try {
      await api.delete(`/direcciones/${dirId}/`);
      const restantes = direccionesGuardadas.filter((d) => d.id !== dirId);
      setDireccionesGuardadas(restantes);

      if (restantes.length === 0) {
        setDireccionSeleccionadaId(null);
        setModoDireccion('nueva');
      } else if (direccionSeleccionadaId === dirId) {
        setDireccionSeleccionadaId(restantes[0].id);
      }
    } catch (err) {
      console.error('Error al eliminar dirección:', err);
    }
  };

  const handleFinalizarCompra = async () => {
    setErrorCheckout(null);

    if (!isAuthenticated) {
      router.push('/(tabs)/cuenta' as any);
      return;
    }

    let direccionFinal = '';
    let debeGuardar = false;
    let etiquetaFinal = '';

    if (modoDireccion === 'guardada' && direccionesGuardadas.length > 0) {
      const encontrada = direccionesGuardadas.find((d) => d.id === direccionSeleccionadaId);
      if (!encontrada) {
        setErrorCheckout(t.errShippingRequired);
        return;
      }
      direccionFinal = encontrada.direccion;
    } else {
      direccionFinal = direccion.trim();
      if (!direccionFinal) {
        setErrorCheckout(t.errShippingRequired);
        return;
      }
      if (direccionFinal.length < 5) {
        setErrorCheckout(t.errShippingShort);
        return;
      }
      debeGuardar = guardarDireccion;
      etiquetaFinal = guardarDireccion ? etiquetaDireccion.trim() : '';
    }

    try {
      setEnviandoOrden(true);
      const payload = {
        direccion_envio: direccionFinal,
        guardar_direccion: debeGuardar,
        etiqueta_direccion: etiquetaFinal,
        items: items.map((item) => ({
          producto_id: item.id,
          talla: item.talla,
          cantidad: item.cantidad,
        })),
      };

      const response = await api.post('/ordenes/', payload);
      clearCart();
      setDireccion('');
      setEtiquetaDireccion('');
      setGuardarDireccion(false);
      await cargarDirecciones();
      setOrdenCreadaId(response.data.id);
    } catch (err: any) {
      const data = err?.response?.data;
      if (Array.isArray(data)) {
        setErrorCheckout(data[0]);
      } else if (data?.non_field_errors) {
        setErrorCheckout(data.non_field_errors[0]);
      } else if (data?.detail) {
        setErrorCheckout(data.detail);
      } else {
        setErrorCheckout(t.errServer);
      }
    } finally {
      setEnviandoOrden(false);
    }
  };

  if (ordenCreadaId !== null) {
    return (
      <View style={[styles.centerBox, { backgroundColor: colors.bg }]}>
        <View
          style={[
            styles.confirmCard,
            { borderColor: colors.border, backgroundColor: colors.card },
          ]}
        >
          <View style={[styles.successCircle, { backgroundColor: colors.surface }]}>
            <Ionicons name="checkmark" size={38} color={colors.text} />
          </View>
          <Text style={[styles.confirmTitle, { color: colors.text }]}>
            {t.orderRegistered} #{ordenCreadaId}
          </Text>
          <Text style={[styles.confirmSub, { color: colors.subtext }]}>{t.orderRegisteredSub}</Text>

          <Pressable
            style={[styles.primaryBtn, { backgroundColor: colors.btnBg, marginBottom: 10, width: '100%' }]}
            onPress={() => {
              setOrdenCreadaId(null);
              router.push('/(tabs)/cuenta' as any);
            }}
          >
            <Text style={[styles.primaryBtnText, { color: colors.btnText, textAlign: 'center' }]}>
              {t.viewOrdersBtn}
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.secondaryBtn,
              { borderColor: colors.border, backgroundColor: colors.surface, width: '100%' },
            ]}
            onPress={() => {
              setOrdenCreadaId(null);
              router.push('/(tabs)/' as any);
            }}
          >
            <Text style={[styles.secondaryBtnText, { color: colors.text, textAlign: 'center' }]}>
              {t.backToStore}
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <View style={styles.headerTitleRow}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>{t.cartTitle}</Text>
          <View style={[styles.countPill, { backgroundColor: colors.surface }]}>
            <Text style={[styles.countPillText, { color: colors.subtext }]}>{totalItems}</Text>
          </View>
        </View>

        {items.length > 0 && (
          <Pressable
            onPress={clearCart}
            style={[
              styles.clearPill,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.clearText, { color: colors.text }]}>{t.emptyCartBtn}</Text>
          </Pressable>
        )}
      </View>

      {items.length === 0 ? (
        <View style={styles.centerBox}>
          <View style={[styles.emptyIconCircle, { backgroundColor: colors.surface }]}>
            <Ionicons name="bag-outline" size={38} color={colors.subtext} />
          </View>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>{t.emptyCartTitle}</Text>
          <Text style={[styles.emptySub, { color: colors.subtext }]}>{t.emptyCartSub}</Text>
          <Pressable
            style={[styles.primaryBtn, { backgroundColor: colors.btnBg }]}
            onPress={() => router.push('/(tabs)/' as any)}
          >
            <Text style={[styles.primaryBtnText, { color: colors.btnText }]}>{t.goToCatalog}</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <FlatList
            data={items}
            keyExtractor={(item) => `${item.id}-${item.talla}`}
            contentContainerStyle={styles.list}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <View
                style={[
                  styles.itemCard,
                  { borderColor: colors.border, backgroundColor: colors.card },
                ]}
              >
                {item.imagen ? (
                  <Image
                    source={{ uri: item.imagen }}
                    style={[styles.itemImage, { backgroundColor: colors.surface }]}
                  />
                ) : (
                  <View style={[styles.itemImage, { backgroundColor: colors.surface }]} />
                )}

                <View style={styles.itemInfo}>
                  <View style={styles.itemTopRow}>
                    <Text style={[styles.itemName, { color: colors.text }]} numberOfLines={1}>
                      {item.nombre}
                    </Text>
                    <Pressable
                      onPress={() => removeFromCart(item.id, item.talla)}
                      style={[styles.trashBtn, { backgroundColor: colors.surface }]}
                    >
                      <Ionicons name="trash-outline" size={16} color={colors.subtext} />
                    </Pressable>
                  </View>

                  <View style={styles.metaRow}>
                    <View style={[styles.sizeTag, { backgroundColor: colors.surface }]}>
                      <Text style={[styles.itemSize, { color: colors.subtext }]}>
                        {t.sizePrefix}: {item.talla}
                      </Text>
                    </View>
                    <Text style={[styles.stockHint, { color: colors.subtext }]}>
                      Max {item.stockMax}
                    </Text>
                  </View>

                  <View style={styles.bottomItemRow}>
                    <Text style={[styles.itemPrice, { color: colors.text }]}>
                      ${(item.precio * item.cantidad).toFixed(2)} MXN
                    </Text>

                    <View
                      style={[
                        styles.qtyPillContainer,
                        { backgroundColor: colors.surface, borderColor: colors.border },
                      ]}
                    >
                      <Pressable
                        style={styles.qtyBtn}
                        onPress={() => updateQuantity(item.id, item.talla, -1)}
                      >
                        <Ionicons name="remove" size={15} color={colors.text} />
                      </Pressable>
                      <Text style={[styles.qtyValue, { color: colors.text }]}>{item.cantidad}</Text>
                      <Pressable
                        style={[
                          styles.qtyBtn,
                          { opacity: item.cantidad >= item.stockMax ? 0.35 : 1 },
                        ]}
                        disabled={item.cantidad >= item.stockMax}
                        onPress={() => updateQuantity(item.id, item.talla, 1)}
                      >
                        <Ionicons name="add" size={15} color={colors.text} />
                      </Pressable>
                    </View>
                  </View>
                </View>
              </View>
            )}
            ListFooterComponent={
              isAuthenticated ? (
                <View
                  style={[
                    styles.shippingCard,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                >
                  <View style={styles.shippingCardHeader}>
                    <View style={styles.shippingTitleLeft}>
                      <Ionicons name="location-outline" size={16} color={colors.text} />
                      <Text style={[styles.shippingLabel, { color: colors.subtext, marginBottom: 0 }]}>
                        {direccionesGuardadas.length > 0 && modoDireccion === 'guardada'
                          ? t.savedAddressesLabel
                          : t.shippingLabel}
                      </Text>
                    </View>

                    {direccionesGuardadas.length > 0 && (
                      <Pressable
                        onPress={() => {
                          setErrorCheckout(null);
                          setModoDireccion((prev) => (prev === 'guardada' ? 'nueva' : 'guardada'));
                        }}
                        style={[
                          styles.switchModePill,
                          { backgroundColor: colors.surface, borderColor: colors.border },
                        ]}
                      >
                        <Text style={[styles.switchModeText, { color: colors.text }]}>
                          {modoDireccion === 'guardada'
                            ? t.useNewAddressBtn
                            : t.useSavedAddressBtn}
                        </Text>
                      </Pressable>
                    )}
                  </View>

                  {cargandoDirecciones ? (
                    <ActivityIndicator color={colors.text} style={{ marginVertical: 14 }} />
                  ) : modoDireccion === 'guardada' && direccionesGuardadas.length > 0 ? (
                    <View style={styles.savedAddressesList}>
                      {direccionesGuardadas.map((dir) => {
                        const seleccionada = direccionSeleccionadaId === dir.id;
                        return (
                          <Pressable
                            key={dir.id}
                            onPress={() => {
                              setDireccionSeleccionadaId(dir.id);
                              setErrorCheckout(null);
                            }}
                            style={[
                              styles.savedAddressOption,
                              {
                                backgroundColor: seleccionada ? colors.surface : colors.bg,
                                borderColor: seleccionada ? colors.btnBg : colors.border,
                              },
                            ]}
                          >
                            <Ionicons
                              name={seleccionada ? 'radio-button-on' : 'radio-button-off'}
                              size={18}
                              color={seleccionada ? colors.text : colors.subtext}
                            />

                            <View style={styles.savedAddressBody}>
                              <View style={styles.savedAddressBadgeRow}>
                                <View style={[styles.labelPill, { backgroundColor: colors.btnBg }]}>
                                  <Text style={[styles.labelPillText, { color: colors.btnText }]}>
                                    {dir.etiqueta ? dir.etiqueta.toUpperCase() : t.savedBadge}
                                  </Text>
                                </View>
                              </View>
                              <Text style={[styles.savedAddressText, { color: colors.text }]}>
                                {dir.direccion}
                              </Text>
                            </View>

                            <Pressable
                              onPress={(e) => {
                                e.stopPropagation();
                                eliminarDireccionGuardada(dir.id);
                              }}
                              style={[styles.deleteAddressBtn, { backgroundColor: colors.card }]}
                            >
                              <Ionicons name="trash-outline" size={14} color={colors.subtext} />
                            </Pressable>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : (
                    <View>
                      <TextInput
                        style={[
                          styles.shippingInput,
                          { borderColor: colors.border, color: colors.text, backgroundColor: colors.bg },
                        ]}
                        placeholder={t.shippingPlaceholder}
                        placeholderTextColor={colors.subtext}
                        value={direccion}
                        onChangeText={(txt) => {
                          setDireccion(txt);
                          if (errorCheckout) setErrorCheckout(null);
                        }}
                      />

                      <View
                        style={[
                          styles.saveQuestionBox,
                          { backgroundColor: colors.surface, borderColor: colors.border },
                        ]}
                      >
                        <Text style={[styles.saveQuestionText, { color: colors.text }]}>
                          {t.askSaveAddress}
                        </Text>

                        <View style={styles.saveChoiceRow}>
                          <Pressable
                            onPress={() => setGuardarDireccion(true)}
                            style={[
                              styles.saveChoicePill,
                              {
                                backgroundColor: guardarDireccion ? colors.btnBg : colors.card,
                                borderColor: guardarDireccion ? colors.btnBg : colors.border,
                              },
                            ]}
                          >
                            <Ionicons
                              name={guardarDireccion ? 'checkmark-circle' : 'ellipse-outline'}
                              size={15}
                              color={guardarDireccion ? colors.btnText : colors.subtext}
                            />
                            <Text
                              style={[
                                styles.saveChoiceText,
                                { color: guardarDireccion ? colors.btnText : colors.text },
                              ]}
                            >
                              {t.saveAddressYes}
                            </Text>
                          </Pressable>

                          <Pressable
                            onPress={() => setGuardarDireccion(false)}
                            style={[
                              styles.saveChoicePill,
                              {
                                backgroundColor: !guardarDireccion ? colors.btnBg : colors.card,
                                borderColor: !guardarDireccion ? colors.btnBg : colors.border,
                              },
                            ]}
                          >
                            <Ionicons
                              name={!guardarDireccion ? 'checkmark-circle' : 'ellipse-outline'}
                              size={15}
                              color={!guardarDireccion ? colors.btnText : colors.subtext}
                            />
                            <Text
                              style={[
                                styles.saveChoiceText,
                                { color: !guardarDireccion ? colors.btnText : colors.text },
                              ]}
                            >
                              {t.saveAddressNo}
                            </Text>
                          </Pressable>
                        </View>

                        {guardarDireccion && (
                          <View style={{ marginTop: 10 }}>
                            <Text style={[styles.shippingLabel, { color: colors.subtext }]}>
                              {t.addressLabelOptional}
                            </Text>
                            <TextInput
                              style={[
                                styles.labelInput,
                                {
                                  borderColor: colors.border,
                                  color: colors.text,
                                  backgroundColor: colors.card,
                                },
                              ]}
                              placeholder={t.addressLabelPlaceholder}
                              placeholderTextColor={colors.subtext}
                              value={etiquetaDireccion}
                              onChangeText={setEtiquetaDireccion}
                            />
                          </View>
                        )}
                      </View>
                    </View>
                  )}
                </View>
              ) : null
            }
          />

          <View
            style={[
              styles.footer,
              { borderTopColor: colors.border, backgroundColor: colors.card },
            ]}
          >
            {errorCheckout && (
              <View
                style={[
                  styles.errorBox,
                  { borderColor: colors.border, backgroundColor: colors.surface },
                ]}
              >
                <Ionicons name="alert-circle-outline" size={16} color={colors.text} />
                <Text style={[styles.errorText, { color: colors.text }]}>{errorCheckout}</Text>
              </View>
            )}

            <View style={styles.totalRow}>
              <Text style={[styles.totalLabel, { color: colors.subtext }]}>{t.totalToPay}</Text>
              <Text style={[styles.totalAmount, { color: colors.text }]}>
                ${totalPrice.toFixed(2)} MXN
              </Text>
            </View>

            <Pressable
              style={[
                styles.checkoutBtn,
                { backgroundColor: colors.btnBg },
                enviandoOrden && { opacity: 0.6 },
              ]}
              disabled={enviandoOrden}
              onPress={handleFinalizarCompra}
            >
              <Text style={[styles.checkoutBtnText, { color: colors.btnText }]}>
                {!isAuthenticated
                  ? t.loginToCheckout
                  : enviandoOrden
                  ? t.processingOrder
                  : t.checkoutBtn}
              </Text>
              <Ionicons name="arrow-forward" size={17} color={colors.btnText} />
            </Pressable>
          </View>
        </>
      )}
    </KeyboardAvoidingView>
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
  headerTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerTitle: { fontSize: 20, fontWeight: '800', letterSpacing: 0.4 },
  countPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  countPillText: { fontSize: 12, fontWeight: '700' },
  clearPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  clearText: { fontSize: 11, fontWeight: '700' },

  centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 28 },
  emptyIconCircle: {
    width: 84,
    height: 84,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyTitle: { fontSize: 18, fontWeight: '800', marginTop: 16 },
  emptySub: { fontSize: 13, textAlign: 'center', marginTop: 8, marginBottom: 24, lineHeight: 19 },

  confirmCard: {
    width: '100%',
    maxWidth: 400,
    borderWidth: 1,
    borderRadius: 26,
    padding: 28,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  successCircle: {
    width: 72,
    height: 72,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  confirmTitle: { fontSize: 20, fontWeight: '800', marginTop: 16, textAlign: 'center' },
  confirmSub: { fontSize: 13, textAlign: 'center', marginVertical: 12, lineHeight: 19 },
  primaryBtn: { paddingHorizontal: 26, paddingVertical: 15, borderRadius: 999 },
  primaryBtnText: { fontWeight: '800', letterSpacing: 0.8, fontSize: 12 },
  secondaryBtn: { borderWidth: 1, paddingHorizontal: 26, paddingVertical: 14, borderRadius: 999 },
  secondaryBtnText: { fontWeight: '700', letterSpacing: 0.6, fontSize: 12 },

  list: { padding: 16, paddingBottom: 24 },
  itemCard: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 20,
    padding: 10,
    marginBottom: 12,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  itemImage: { width: 92, height: 104, borderRadius: 14, resizeMode: 'contain' },
  itemInfo: { flex: 1, justifyContent: 'space-between', paddingVertical: 2 },
  itemTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  itemName: { fontSize: 14, fontWeight: '700', flex: 1 },
  trashBtn: {
    width: 28,
    height: 28,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  sizeTag: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  itemSize: { fontSize: 11, fontWeight: '700' },
  stockHint: { fontSize: 11, fontWeight: '500' },
  bottomItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  itemPrice: { fontSize: 14, fontWeight: '800' },
  qtyPillContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 4,
    height: 32,
  },
  qtyBtn: {
    width: 26,
    height: 26,
    justifyContent: 'center',
    alignItems: 'center',
  },
  qtyValue: { marginHorizontal: 8, fontSize: 13, fontWeight: '800' },

  // Bloque de direcciones en el carrito
  shippingCard: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 14,
    marginTop: 6,
    gap: 12,
  },
  shippingCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  shippingTitleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  switchModePill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  switchModeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  savedAddressesList: {
    gap: 8,
  },
  savedAddressOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
  },
  savedAddressBody: {
    flex: 1,
    gap: 4,
  },
  savedAddressBadgeRow: {
    flexDirection: 'row',
  },
  labelPill: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  labelPillText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  savedAddressText: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  deleteAddressBtn: {
    width: 28,
    height: 28,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },

  shippingLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8, marginBottom: 6 },
  shippingInput: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    fontWeight: '500',
  },
  saveQuestionBox: {
    marginTop: 10,
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
  },
  saveQuestionText: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 10,
  },
  saveChoiceRow: {
    flexDirection: 'row',
    gap: 8,
  },
  saveChoicePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 9,
    paddingHorizontal: 10,
  },
  saveChoiceText: {
    fontSize: 12,
    fontWeight: '700',
  },
  labelInput: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    fontWeight: '500',
  },

  footer: {
    padding: 18,
    borderTopWidth: 1,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    padding: 11,
    marginBottom: 12,
  },
  errorText: { fontSize: 12, fontWeight: '600', flex: 1 },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  totalLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8 },
  totalAmount: { fontSize: 20, fontWeight: '800' },
  checkoutBtn: {
    paddingVertical: 16,
    borderRadius: 999,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  checkoutBtnText: { fontSize: 13, fontWeight: '800', letterSpacing: 0.8 },
});