import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  ActivityIndicator,
  ScrollView,
  Modal,
} from 'react-native';
import { useCallback, useState } from 'react';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { usePreferences } from '../../context/PreferencesContext';

interface OrdenItem {
  id: number;
  fecha: string;
  direccion_envio: string;
  total: string;
  estado: string;
  detalles: {
    id: number;
    producto_nombre: string;
    talla: string;
    cantidad: number;
    precio_unitario: string;
  }[];
}

interface DireccionGuardada {
  id: number;
  etiqueta: string;
  direccion: string;
  fecha_creacion: string;
}

export default function CuentaScreen() {
  const { username, isAuthenticated, isAdmin, loadingAuth, login, register, logout } = useAuth();
  const { theme, setTheme, language, setLanguage, colors, t } = usePreferences();
  const router = useRouter();

  const [ordenes, setOrdenes] = useState<OrdenItem[]>([]);
  const [direcciones, setDirecciones] = useState<DireccionGuardada[]>([]);
  const [cargandoDirecciones, setCargandoDirecciones] = useState(false);

  const [pedidosAbiertos, setPedidosAbiertos] = useState(false);
  const [direccionesAbiertas, setDireccionesAbiertas] = useState(false);
  const [configAbierta, setConfigAbierta] = useState(false);

  // Modal crear / editar dirección
  const [modalDireccionVisible, setModalDireccionVisible] = useState(false);
  const [direccionEditando, setDireccionEditando] = useState<DireccionGuardada | null>(null);
  const [etiquetaDirInput, setEtiquetaDirInput] = useState('');
  const [textoDirInput, setTextoDirInput] = useState('');
  const [guardandoDir, setGuardandoDir] = useState(false);
  const [errorDir, setErrorDir] = useState<string | null>(null);
  const [direccionAEliminar, setDireccionAEliminar] = useState<DireccionGuardada | null>(null);
  const [eliminandoDir, setEliminandoDir] = useState(false);

  const [modoRegistro, setModoRegistro] = useState(false);
  const [userInput, setUserInput] = useState('');
  const [nombreInput, setNombreInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [mostrarConfirmPassword, setMostrarConfirmPassword] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const cargarOrdenes = useCallback(() => {
    if (!isAuthenticated) {
      setOrdenes([]);
      return;
    }
    api
      .get('/ordenes/')
      .then((res) => {
        const lista = res.data.results ? res.data.results : res.data;
        setOrdenes(lista);
      })
      .catch((err) => console.error('Error al cargar órdenes:', err));
  }, [isAuthenticated]);

  const cargarDirecciones = useCallback(() => {
    if (!isAuthenticated) {
      setDirecciones([]);
      return;
    }
    setCargandoDirecciones(true);
    api
      .get('/direcciones/')
      .then((res) => {
        const lista = res.data.results ? res.data.results : res.data;
        setDirecciones(lista);
      })
      .catch((err) => console.error('Error al cargar direcciones:', err))
      .finally(() => setCargandoDirecciones(false));
  }, [isAuthenticated]);

  useFocusEffect(
    useCallback(() => {
      cargarOrdenes();
      cargarDirecciones();
    }, [cargarOrdenes, cargarDirecciones])
  );

  const abrirModalDireccion = (editar?: DireccionGuardada | null) => {
    setErrorDir(null);
    if (editar) {
      setDireccionEditando(editar);
      setEtiquetaDirInput(editar.etiqueta || '');
      setTextoDirInput(editar.direccion || '');
    } else {
      setDireccionEditando(null);
      setEtiquetaDirInput('');
      setTextoDirInput('');
    }
    setModalDireccionVisible(true);
  };

  const guardarDireccion = async () => {
    setErrorDir(null);
    const limpia = textoDirInput.trim();
    if (limpia.length < 5) {
      setErrorDir(t.errShippingShort);
      return;
    }

    setGuardandoDir(true);
    try {
      const payload = {
        etiqueta: etiquetaDirInput.trim(),
        direccion: limpia,
      };

      if (direccionEditando) {
        await api.patch(`/direcciones/${direccionEditando.id}/`, payload);
      } else {
        await api.post('/direcciones/', payload);
      }

      setModalDireccionVisible(false);
      cargarDirecciones();
    } catch (err: any) {
      const data = err?.response?.data;
      if (data?.direccion) {
        setErrorDir(Array.isArray(data.direccion) ? data.direccion[0] : String(data.direccion));
      } else if (data?.detail) {
        setErrorDir(String(data.detail));
      } else {
        setErrorDir(t.errServer);
      }
    } finally {
      setGuardandoDir(false);
    }
  };

  const confirmarEliminarDireccion = async () => {
    if (!direccionAEliminar) return;
    setEliminandoDir(true);
    try {
      await api.delete(`/direcciones/${direccionAEliminar.id}/`);
      setDirecciones((prev) => prev.filter((d) => d.id !== direccionAEliminar.id));
      setDireccionAEliminar(null);
    } catch (err) {
      console.error('Error al eliminar dirección:', err);
    } finally {
      setEliminandoDir(false);
    }
  };

  const handleSubmit = async () => {
    setErrorMsg(null);

    if (!userInput.trim() || !passwordInput.trim()) {
      setErrorMsg(t.errFillFields);
      return;
    }

    if (modoRegistro && passwordInput.length < 6) {
      setErrorMsg(t.errPassLength);
      return;
    }

    if (modoRegistro && passwordInput !== confirmPassword) {
      setErrorMsg(t.errPassMismatch);
      return;
    }

    try {
      setEnviando(true);
      if (modoRegistro) {
        await register({
          username: userInput,
          email: emailInput,
          first_name: nombreInput,
          password: passwordInput,
        });
      } else {
        await login(userInput, passwordInput);
      }
      setPasswordInput('');
      setConfirmPassword('');
    } catch (err: any) {
      const data = err?.response?.data;
      if (data?.detail) {
        setErrorMsg(t.errBadCreds);
      } else if (data?.username) {
        setErrorMsg(`${data.username[0]}`);
      } else if (data?.email) {
        setErrorMsg(`${data.email[0]}`);
      } else {
        setErrorMsg(t.errServer);
      }
    } finally {
      setEnviando(false);
    }
  };

  const renderPanelConfiguracion = () => (
    <View
      style={[
        styles.accordionCard,
        { borderColor: colors.border, backgroundColor: colors.card },
      ]}
    >
      <Pressable
        style={styles.accordionHeader}
        onPress={() => setConfigAbierta(!configAbierta)}
      >
        <View style={styles.rowCenter}>
          <View style={[styles.iconCircleSmall, { backgroundColor: colors.surface }]}>
            <Ionicons name="settings-outline" size={17} color={colors.text} />
          </View>
          <Text style={[styles.menuBtnText, { color: colors.text }]}>{t.settings}</Text>
        </View>
        <Ionicons
          name={configAbierta ? 'chevron-up' : 'chevron-down'}
          size={19}
          color={colors.subtext}
        />
      </Pressable>

      {configAbierta && (
        <View style={[styles.accordionBody, { borderTopColor: colors.border }]}>
          <Text style={[styles.settingGroupTitle, { color: colors.subtext }]}>{t.themeLabel}</Text>
          <View style={[styles.toggleGroup, { backgroundColor: colors.surface }]}>
            <Pressable
              style={[
                styles.toggleOption,
                { backgroundColor: theme === 'light' ? colors.btnBg : 'transparent' },
              ]}
              onPress={() => setTheme('light')}
            >
              <Ionicons
                name="sunny-outline"
                size={15}
                color={theme === 'light' ? colors.btnText : colors.text}
              />
              <Text
                style={[
                  styles.toggleOptionText,
                  { color: theme === 'light' ? colors.btnText : colors.text },
                ]}
              >
                {t.lightMode}
              </Text>
            </Pressable>

            <Pressable
              style={[
                styles.toggleOption,
                { backgroundColor: theme === 'dark' ? colors.btnBg : 'transparent' },
              ]}
              onPress={() => setTheme('dark')}
            >
              <Ionicons
                name="moon-outline"
                size={15}
                color={theme === 'dark' ? colors.btnText : colors.text}
              />
              <Text
                style={[
                  styles.toggleOptionText,
                  { color: theme === 'dark' ? colors.btnText : colors.text },
                ]}
              >
                {t.darkMode}
              </Text>
            </Pressable>
          </View>

          <Text style={[styles.settingGroupTitle, { color: colors.subtext, marginTop: 16 }]}>
            {t.languageLabel}
          </Text>
          <View style={[styles.toggleGroup, { backgroundColor: colors.surface }]}>
            <Pressable
              style={[
                styles.toggleOption,
                { backgroundColor: language === 'es' ? colors.btnBg : 'transparent' },
              ]}
              onPress={() => setLanguage('es')}
            >
              <Text
                style={[
                  styles.toggleOptionText,
                  { color: language === 'es' ? colors.btnText : colors.text },
                ]}
              >
                {t.spanish}
              </Text>
            </Pressable>

            <Pressable
              style={[
                styles.toggleOption,
                { backgroundColor: language === 'en' ? colors.btnBg : 'transparent' },
              ]}
              onPress={() => setLanguage('en')}
            >
              <Text
                style={[
                  styles.toggleOptionText,
                  { color: language === 'en' ? colors.btnText : colors.text },
                ]}
              >
                {t.english}
              </Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );

  if (loadingAuth) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <ActivityIndicator size="large" color={colors.text} />
      </View>
    );
  }

  if (isAuthenticated) {
    return (
      <ScrollView
        style={[styles.container, { backgroundColor: colors.bg }]}
        contentContainerStyle={{ paddingBottom: 44 }}
      >
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>{t.myAccount}</Text>
        </View>

        <View style={styles.profileBox}>
          <View
            style={[
              styles.profileCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={[styles.avatar, { backgroundColor: colors.btnBg }]}>
              <Text style={[styles.avatarText, { color: colors.btnText }]}>
                {username ? username.slice(0, 2).toUpperCase() : 'G27'}
              </Text>
            </View>

            <Text style={[styles.welcomeLabel, { color: colors.subtext }]}>{t.activeSession}</Text>
            <Text style={[styles.usernameTitle, { color: colors.text }]}>@{username}</Text>

            <View style={styles.badgesRow}>
              <View style={[styles.tokenBadge, { backgroundColor: colors.surface }]}>
                <Ionicons name="shield-checkmark" size={14} color={colors.text} />
                <Text style={[styles.tokenBadgeText, { color: colors.text }]}>
                  {t.jwtAuthenticated}
                </Text>
              </View>

              {isAdmin && (
                <View style={[styles.tokenBadge, { backgroundColor: colors.btnBg }]}>
                  <Ionicons name="key-outline" size={13} color={colors.btnText} />
                  <Text style={[styles.tokenBadgeText, { color: colors.btnText }]}>
                    ADMIN
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* BOTÓN EXCLUSIVO DE ADMINISTRADOR */}
          {isAdmin && (
            <Pressable
              style={[styles.adminEntryCard, { backgroundColor: colors.btnBg }]}
              onPress={() => router.push('/admin' as any)}
            >
              <View style={styles.adminEntryLeft}>
                <View
                  style={[
                    styles.adminIconCircle,
                    { backgroundColor: colors.btnText },
                  ]}
                >
                  <Ionicons name="grid-outline" size={18} color={colors.btnBg} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.adminEntryTitle, { color: colors.btnText }]}>
                    {language === 'en' ? 'ADMIN PANEL' : 'PANEL ADMINISTRADOR'}
                  </Text>
                  <Text
                    style={[
                      styles.adminEntrySub,
                      { color: colors.btnText, opacity: 0.78 },
                    ]}
                  >
                    {language === 'en'
                      ? 'Manage categories, products, stock, orders & users'
                      : 'Categorías, productos, stock, órdenes y usuarios'}
                  </Text>
                </View>
              </View>
              <Ionicons name="arrow-forward" size={19} color={colors.btnText} />
            </Pressable>
          )}

          {/* MIS PEDIDOS */}
          <View
            style={[
              styles.accordionCard,
              { borderColor: colors.border, backgroundColor: colors.card },
            ]}
          >
            <Pressable
              style={styles.accordionHeader}
              onPress={() => setPedidosAbiertos(!pedidosAbiertos)}
            >
              <View style={styles.rowCenter}>
                <View style={[styles.iconCircleSmall, { backgroundColor: colors.surface }]}>
                  <Ionicons name="receipt-outline" size={17} color={colors.text} />
                </View>
                <Text style={[styles.menuBtnText, { color: colors.text }]}>
                  {t.myOrders} ({ordenes.length})
                </Text>
              </View>
              <Ionicons
                name={pedidosAbiertos ? 'chevron-up' : 'chevron-down'}
                size={19}
                color={colors.subtext}
              />
            </Pressable>

            {pedidosAbiertos && (
              <View style={[styles.accordionBody, { borderTopColor: colors.border }]}>
                {ordenes.length === 0 ? (
                  <Text style={[styles.emptyOrderText, { color: colors.subtext }]}>
                    {t.noOrdersYet}
                  </Text>
                ) : (
                  ordenes.map((ord) => (
                    <View
                      key={ord.id}
                      style={[
                        styles.orderCard,
                        { borderColor: colors.border, backgroundColor: colors.bg },
                      ]}
                    >
                      <View style={styles.orderTopRow}>
                        <Text style={[styles.orderIdText, { color: colors.text }]}>
                          {t.orderNumber}{ord.id}
                        </Text>
                        <View style={[styles.statusBadge, { backgroundColor: colors.btnBg }]}>
                          <Text style={[styles.statusText, { color: colors.btnText }]}>
                            {ord.estado}
                          </Text>
                        </View>
                      </View>

                      <Text style={[styles.orderDateText, { color: colors.subtext }]}>
                        {new Date(ord.fecha).toLocaleDateString()} · {t.deliveredTo}{' '}
                        {ord.direccion_envio}
                      </Text>

                      {ord.detalles.map((det) => (
                        <Text key={det.id} style={[styles.orderDetailLine, { color: colors.text }]}>
                          - {det.cantidad}x {det.producto_nombre} ({det.talla})
                        </Text>
                      ))}

                      <Text style={[styles.orderTotalText, { color: colors.text }]}>
                        TOTAL: ${ord.total} MXN
                      </Text>
                    </View>
                  ))
                )}
              </View>
            )}
          </View>

          {/* MIS DIRECCIONES GUARDADAS */}
          <View
            style={[
              styles.accordionCard,
              { borderColor: colors.border, backgroundColor: colors.card },
            ]}
          >
            <Pressable
              style={styles.accordionHeader}
              onPress={() => setDireccionesAbiertas(!direccionesAbiertas)}
            >
              <View style={styles.rowCenter}>
                <View style={[styles.iconCircleSmall, { backgroundColor: colors.surface }]}>
                  <Ionicons name="location-outline" size={17} color={colors.text} />
                </View>
                <Text style={[styles.menuBtnText, { color: colors.text }]}>
                  {language === 'en' ? 'MY ADDRESSES' : 'MIS DIRECCIONES'} ({direcciones.length})
                </Text>
              </View>
              <Ionicons
                name={direccionesAbiertas ? 'chevron-up' : 'chevron-down'}
                size={19}
                color={colors.subtext}
              />
            </Pressable>

            {direccionesAbiertas && (
              <View style={[styles.accordionBody, { borderTopColor: colors.border }]}>
                {cargandoDirecciones ? (
                  <ActivityIndicator color={colors.text} style={{ marginVertical: 10 }} />
                ) : direcciones.length === 0 ? (
                  <Text style={[styles.emptyOrderText, { color: colors.subtext, marginBottom: 12 }]}>
                    {language === 'en'
                      ? 'You have no saved shipping addresses yet.'
                      : 'Aún no tienes direcciones de envío guardadas.'}
                  </Text>
                ) : (
                  <View style={{ gap: 10, marginBottom: 12 }}>
                    {direcciones.map((dir) => (
                      <View
                        key={dir.id}
                        style={[
                          styles.addressCard,
                          { borderColor: colors.border, backgroundColor: colors.bg },
                        ]}
                      >
                        <View style={styles.addressCardBody}>
                          <View style={styles.addressBadgeRow}>
                            <View style={[styles.addressLabelPill, { backgroundColor: colors.btnBg }]}>
                              <Text style={[styles.addressLabelText, { color: colors.btnText }]}>
                                {dir.etiqueta ? dir.etiqueta.toUpperCase() : t.savedBadge}
                              </Text>
                            </View>
                          </View>
                          <Text style={[styles.addressText, { color: colors.text }]}>
                            {dir.direccion}
                          </Text>
                        </View>

                        <View style={styles.addressActionsRow}>
                          <Pressable
                            onPress={() => abrirModalDireccion(dir)}
                            style={[styles.iconCircleBtn, { backgroundColor: colors.surface }]}
                          >
                            <Ionicons name="create-outline" size={15} color={colors.text} />
                          </Pressable>
                          <Pressable
                            onPress={() => setDireccionAEliminar(dir)}
                            style={[styles.iconCircleBtn, { backgroundColor: colors.surface }]}
                          >
                            <Ionicons name="trash-outline" size={15} color={colors.danger} />
                          </Pressable>
                        </View>
                      </View>
                    ))}
                  </View>
                )}

                <Pressable
                  onPress={() => abrirModalDireccion(null)}
                  style={[
                    styles.addAddressBtn,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Ionicons name="add-circle-outline" size={16} color={colors.text} />
                  <Text style={[styles.addAddressBtnText, { color: colors.text }]}>
                    {language === 'en' ? 'Add new address' : 'Agregar nueva dirección'}
                  </Text>
                </Pressable>
              </View>
            )}
          </View>

          <Pressable
            style={[styles.menuBtn, { borderColor: colors.border, backgroundColor: colors.card }]}
            onPress={() => router.push('/(tabs)/favoritos' as any)}
          >
            <View style={styles.rowCenter}>
              <View style={[styles.iconCircleSmall, { backgroundColor: colors.surface }]}>
                <Ionicons name="heart-outline" size={17} color={colors.text} />
              </View>
              <Text style={[styles.menuBtnText, { color: colors.text }]}>{t.myFavorites}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.subtext} />
          </Pressable>

          <Pressable
            style={[styles.menuBtn, { borderColor: colors.border, backgroundColor: colors.card }]}
            onPress={() => router.push('/(tabs)/carrito' as any)}
          >
            <View style={styles.rowCenter}>
              <View style={[styles.iconCircleSmall, { backgroundColor: colors.surface }]}>
                <Ionicons name="bag-outline" size={17} color={colors.text} />
              </View>
              <Text style={[styles.menuBtnText, { color: colors.text }]}>{t.viewMyCart}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.subtext} />
          </Pressable>

          {renderPanelConfiguracion()}

          <Pressable
            style={[
              styles.logoutBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
            onPress={logout}
          >
            <Ionicons name="log-out-outline" size={18} color={colors.text} />
            <Text style={[styles.logoutBtnText, { color: colors.text }]}>{t.logout}</Text>
          </Pressable>
        </View>

        {/* MODAL CREAR / EDITAR DIRECCIÓN */}
        <Modal
          visible={modalDireccionVisible}
          transparent
          animationType="fade"
          onRequestClose={() => !guardandoDir && setModalDireccionVisible(false)}
        >
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => !guardandoDir && setModalDireccionVisible(false)}
          >
            <Pressable
              style={[
                styles.modalCard,
                { borderColor: colors.border, backgroundColor: colors.card },
              ]}
              onPress={(e) => e.stopPropagation()}
            >
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  {direccionEditando
                    ? language === 'en'
                      ? 'Edit Address'
                      : 'Editar Dirección'
                    : language === 'en'
                    ? 'New Address'
                    : 'Nueva Dirección'}
                </Text>
                <Pressable
                  onPress={() => !guardandoDir && setModalDireccionVisible(false)}
                  style={{ padding: 4 }}
                >
                  <Ionicons name="close" size={22} color={colors.text} />
                </Pressable>
              </View>

              {errorDir && (
                <View
                  style={[
                    styles.errorBox,
                    { borderColor: colors.border, backgroundColor: colors.surface, marginTop: 10 },
                  ]}
                >
                  <Ionicons name="alert-circle-outline" size={16} color={colors.danger} />
                  <Text style={[styles.errorText, { color: colors.danger }]}>{errorDir}</Text>
                </View>
              )}

              <Text style={[styles.label, { color: colors.subtext, marginTop: 14 }]}>
                {t.addressLabelOptional}
              </Text>
              <TextInput
                style={[
                  styles.input,
                  { borderColor: colors.border, color: colors.text, backgroundColor: colors.bg },
                ]}
                placeholder={t.addressLabelPlaceholder}
                placeholderTextColor={colors.subtext}
                value={etiquetaDirInput}
                onChangeText={setEtiquetaDirInput}
              />

              <Text style={[styles.label, { color: colors.subtext }]}>{t.shippingLabel} *</Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    borderColor: colors.border,
                    color: colors.text,
                    backgroundColor: colors.bg,
                    minHeight: 74,
                    textAlignVertical: 'top',
                  },
                ]}
                multiline
                placeholder={t.shippingPlaceholder}
                placeholderTextColor={colors.subtext}
                value={textoDirInput}
                onChangeText={(txt) => {
                  setTextoDirInput(txt);
                  if (errorDir) setErrorDir(null);
                }}
              />

              <Pressable
                disabled={guardandoDir}
                onPress={guardarDireccion}
                style={[
                  styles.submitBtn,
                  { backgroundColor: colors.btnBg },
                  guardandoDir && { opacity: 0.6 },
                ]}
              >
                <Text style={[styles.submitBtnText, { color: colors.btnText }]}>
                  {guardandoDir
                    ? t.processing
                    : language === 'en'
                    ? 'SAVE ADDRESS'
                    : 'GUARDAR DIRECCIÓN'}
                </Text>
              </Pressable>
            </Pressable>
          </Pressable>
        </Modal>

        {/* MODAL CONFIRMAR ELIMINACIÓN DE DIRECCIÓN */}
        <Modal
          visible={direccionAEliminar !== null}
          transparent
          animationType="fade"
          onRequestClose={() => !eliminandoDir && setDireccionAEliminar(null)}
        >
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => !eliminandoDir && setDireccionAEliminar(null)}
          >
            <Pressable
              style={[
                styles.modalCard,
                { borderColor: colors.border, backgroundColor: colors.card },
              ]}
              onPress={(e) => e.stopPropagation()}
            >
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                {language === 'en' ? 'Delete address' : 'Eliminar dirección'}
              </Text>
              <Text style={[styles.modalSubText, { color: colors.subtext }]}>
                {language === 'en'
                  ? 'Remove this address from your saved list?'
                  : '¿Seguro que deseas quitar esta dirección de tu lista guardada?'}
              </Text>

              <View style={styles.confirmRow}>
                <Pressable
                  disabled={eliminandoDir}
                  onPress={() => setDireccionAEliminar(null)}
                  style={[
                    styles.confirmCancelBtn,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.confirmCancelText, { color: colors.text }]}>
                    {language === 'en' ? 'Cancel' : 'Cancelar'}
                  </Text>
                </Pressable>
                <Pressable
                  disabled={eliminandoDir}
                  onPress={confirmarEliminarDireccion}
                  style={[styles.confirmDeleteBtn, { backgroundColor: colors.danger }]}
                >
                  <Text style={styles.confirmDeleteText}>
                    {eliminandoDir
                      ? '...'
                      : language === 'en'
                      ? 'Delete'
                      : 'Eliminar'}
                  </Text>
                </Pressable>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      </ScrollView>
    );
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bg }]}
      contentContainerStyle={{ paddingBottom: 44 }}
    >
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t.accessTitle}</Text>
      </View>

      <View style={styles.formBox}>
        <View style={[styles.switchRow, { backgroundColor: colors.surface }]}>
          <Pressable
            style={[
              styles.switchTab,
              { backgroundColor: !modoRegistro ? colors.btnBg : 'transparent' },
            ]}
            onPress={() => {
              setModoRegistro(false);
              setConfirmPassword('');
              setErrorMsg(null);
            }}
          >
            <Text
              style={[
                styles.switchText,
                { color: !modoRegistro ? colors.btnText : colors.text },
              ]}
            >
              {t.loginTab}
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.switchTab,
              { backgroundColor: modoRegistro ? colors.btnBg : 'transparent' },
            ]}
            onPress={() => {
              setModoRegistro(true);
              setConfirmPassword('');
              setErrorMsg(null);
            }}
          >
            <Text
              style={[
                styles.switchText,
                { color: modoRegistro ? colors.btnText : colors.text },
              ]}
            >
              {t.registerTab}
            </Text>
          </Pressable>
        </View>

        <View
          style={[
            styles.formCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          {errorMsg && (
            <View
              style={[
                styles.errorBox,
                { borderColor: colors.border, backgroundColor: colors.surface },
              ]}
            >
              <Ionicons name="alert-circle-outline" size={16} color={colors.text} />
              <Text style={[styles.errorText, { color: colors.text }]}>{errorMsg}</Text>
            </View>
          )}

          <Text style={[styles.label, { color: colors.subtext }]}>{t.userLabel}</Text>
          <TextInput
            style={[
              styles.input,
              { borderColor: colors.border, color: colors.text, backgroundColor: colors.bg },
            ]}
            placeholder="ej. rafa27"
            placeholderTextColor={colors.subtext}
            autoCapitalize="none"
            value={userInput}
            onChangeText={setUserInput}
          />

          {modoRegistro && (
            <>
              <Text style={[styles.label, { color: colors.subtext }]}>{t.nameLabel}</Text>
              <TextInput
                style={[
                  styles.input,
                  { borderColor: colors.border, color: colors.text, backgroundColor: colors.bg },
                ]}
                placeholder={t.namePlaceholder}
                placeholderTextColor={colors.subtext}
                value={nombreInput}
                onChangeText={setNombreInput}
              />

              <Text style={[styles.label, { color: colors.subtext }]}>{t.emailLabel}</Text>
              <TextInput
                style={[
                  styles.input,
                  { borderColor: colors.border, color: colors.text, backgroundColor: colors.bg },
                ]}
                placeholder="correo@ejemplo.com"
                placeholderTextColor={colors.subtext}
                autoCapitalize="none"
                keyboardType="email-address"
                value={emailInput}
                onChangeText={setEmailInput}
              />
            </>
          )}

          <Text style={[styles.label, { color: colors.subtext }]}>{t.passwordLabel}</Text>
          <View
            style={[
              styles.passwordWrapper,
              { borderColor: colors.border, backgroundColor: colors.bg },
            ]}
          >
            <TextInput
              style={[styles.passwordInput, { color: colors.text }]}
              placeholder="••••••••"
              placeholderTextColor={colors.subtext}
              secureTextEntry={!mostrarPassword}
              autoCapitalize="none"
              value={passwordInput}
              onChangeText={setPasswordInput}
            />
            <Pressable
              onPress={() => setMostrarPassword((prev) => !prev)}
              style={styles.eyeBtn}
            >
              <Ionicons
                name={mostrarPassword ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color={colors.subtext}
              />
            </Pressable>
          </View>

          {modoRegistro && (
            <>
              <Text style={[styles.label, { color: colors.subtext }]}>{t.confirmPasswordLabel}</Text>
              <View
                style={[
                  styles.passwordWrapper,
                  { borderColor: colors.border, backgroundColor: colors.bg },
                ]}
              >
                <TextInput
                  style={[styles.passwordInput, { color: colors.text }]}
                  placeholder="••••••••"
                  placeholderTextColor={colors.subtext}
                  secureTextEntry={!mostrarConfirmPassword}
                  autoCapitalize="none"
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                />
                <Pressable
                  onPress={() => setMostrarConfirmPassword((prev) => !prev)}
                  style={styles.eyeBtn}
                >
                  <Ionicons
                    name={mostrarConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={colors.subtext}
                  />
                </Pressable>
              </View>
            </>
          )}

          <Pressable
            style={[styles.submitBtn, { backgroundColor: colors.btnBg }, enviando && { opacity: 0.7 }]}
            onPress={handleSubmit}
            disabled={enviando}
          >
            <Text style={[styles.submitBtnText, { color: colors.btnText }]}>
              {enviando ? t.processing : modoRegistro ? t.createAccount : t.enterBtn}
            </Text>
          </Pressable>
        </View>

        <View style={{ marginTop: 16 }}>{renderPanelConfiguracion()}</View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 40 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 20, fontWeight: '800', letterSpacing: 0.4 },

  formBox: { padding: 16 },
  switchRow: {
    flexDirection: 'row',
    borderRadius: 999,
    padding: 4,
    marginBottom: 16,
  },
  switchTab: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 999,
    alignItems: 'center',
  },
  switchText: { fontSize: 12, fontWeight: '800', letterSpacing: 0.5 },

  formCard: {
    borderWidth: 1,
    borderRadius: 24,
    padding: 18,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    padding: 11,
    marginBottom: 14,
  },
  errorText: { fontWeight: '600', fontSize: 12, flex: 1 },
  label: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 16,
  },
  passwordWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 16,
    marginBottom: 16,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    fontWeight: '500',
  },
  eyeBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  submitBtn: {
    paddingVertical: 16,
    borderRadius: 999,
    alignItems: 'center',
    marginTop: 6,
  },
  submitBtnText: { fontSize: 13, fontWeight: '800', letterSpacing: 1 },

  profileBox: { padding: 16 },
  profileCard: {
    width: '100%',
    borderWidth: 1,
    borderRadius: 24,
    padding: 22,
    alignItems: 'center',
    marginBottom: 12,
  },
  avatar: {
    width: 76,
    height: 76,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { fontSize: 24, fontWeight: '800', letterSpacing: 1 },
  welcomeLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 1.2, marginTop: 14 },
  usernameTitle: { fontSize: 24, fontWeight: '800', marginTop: 2 },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  tokenBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  tokenBadgeText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.7 },

  adminEntryCard: {
    width: '100%',
    borderRadius: 22,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  adminEntryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  adminIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  adminEntryTitle: { fontSize: 13, fontWeight: '800', letterSpacing: 0.6 },
  adminEntrySub: { fontSize: 11, fontWeight: '500', marginTop: 2 },

  accordionCard: {
    width: '100%',
    borderWidth: 1,
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 12,
  },
  accordionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
  },
  accordionBody: {
    borderTopWidth: 1,
    padding: 15,
  },
  menuBtn: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 20,
    padding: 15,
    marginBottom: 12,
  },
  iconCircleSmall: {
    width: 34,
    height: 34,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rowCenter: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  menuBtnText: { fontSize: 13, fontWeight: '700', letterSpacing: 0.4 },

  emptyOrderText: { fontSize: 13, fontWeight: '500' },
  orderCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 13,
    marginBottom: 10,
  },
  orderTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  orderIdText: { fontSize: 13, fontWeight: '800' },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  statusText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  orderDateText: { fontSize: 11, fontWeight: '500', marginBottom: 8 },
  orderDetailLine: { fontSize: 12, fontWeight: '600', marginBottom: 3 },
  orderTotalText: { fontSize: 13, fontWeight: '800', marginTop: 8 },

  // Mis direcciones
  addressCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
  },
  addressCardBody: { flex: 1, gap: 4 },
  addressBadgeRow: { flexDirection: 'row' },
  addressLabelPill: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  addressLabelText: { fontSize: 9, fontWeight: '800', letterSpacing: 0.6 },
  addressText: { fontSize: 13, fontWeight: '600', lineHeight: 18 },
  addressActionsRow: { flexDirection: 'row', gap: 6 },
  iconCircleBtn: {
    width: 32,
    height: 32,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addAddressBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 11,
  },
  addAddressBtnText: { fontSize: 12, fontWeight: '700' },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    borderWidth: 1,
    borderRadius: 26,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: { fontSize: 16, fontWeight: '800', letterSpacing: -0.2 },
  modalSubText: { fontSize: 13, fontWeight: '500', marginTop: 8, marginBottom: 18, lineHeight: 19 },
  confirmRow: { flexDirection: 'row', gap: 10 },
  confirmCancelBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 13,
    alignItems: 'center',
  },
  confirmCancelText: { fontSize: 13, fontWeight: '700' },
  confirmDeleteBtn: {
    flex: 1,
    borderRadius: 999,
    paddingVertical: 13,
    alignItems: 'center',
  },
  confirmDeleteText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },

  settingGroupTitle: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8, marginBottom: 8 },
  toggleGroup: {
    flexDirection: 'row',
    borderRadius: 999,
    padding: 4,
  },
  toggleOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 999,
  },
  toggleOptionText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },

  logoutBtn: {
    width: '100%',
    paddingVertical: 15,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  logoutBtnText: { fontSize: 13, fontWeight: '800', letterSpacing: 0.8 },
});