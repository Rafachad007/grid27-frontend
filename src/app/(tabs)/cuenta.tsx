import { View, Text, StyleSheet, TextInput, Pressable, ActivityIndicator, ScrollView } from 'react-native';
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

export default function CuentaScreen() {
  const { username, isAuthenticated, loadingAuth, login, register, logout } = useAuth();
  const { theme, setTheme, language, setLanguage, colors, t } = usePreferences();
  const router = useRouter();

  const [ordenes, setOrdenes] = useState<OrdenItem[]>([]);
  const [pedidosAbiertos, setPedidosAbiertos] = useState(true);
  const [configAbierta, setConfigAbierta] = useState(true);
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

  useFocusEffect(
    useCallback(() => {
      cargarOrdenes();
    }, [cargarOrdenes])
  );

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

            <View style={[styles.tokenBadge, { backgroundColor: colors.surface }]}>
              <Ionicons name="shield-checkmark" size={14} color={colors.text} />
              <Text style={[styles.tokenBadgeText, { color: colors.text }]}>
                {t.jwtAuthenticated}
              </Text>
            </View>
          </View>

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
                          • {det.cantidad}x {det.producto_nombre} ({det.talla})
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
    marginBottom: 14,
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
  tokenBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginTop: 10,
  },
  tokenBadgeText: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8 },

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