import React, { createContext, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';

export type ThemeMode = 'light' | 'dark';
export type Language = 'es' | 'en';

let memoryTheme: ThemeMode = 'light';
let memoryLang: Language = 'es';

const translations = {
  es: {
    tabHome: 'Inicio',
    tabSearch: 'Buscar',
    tabFavorites: 'Favoritos',
    tabCart: 'Carrito',
    tabAccount: 'Cuenta',

    all: 'TODO',
    newPill: 'NEW',
    recentlyAdded: 'RECIÉN AGREGADO',
    latestCount: 'ÚLTIMOS',
    newArrivalTag: 'NUEVO',
    allProducts: 'CATÁLOGO COMPLETO',
    pcs: 'PZAS',
    emptyCategory: 'No hay prendas disponibles en esta categoría.',
    loginForFavorites: 'Inicia sesión en Cuenta para guardar favoritos',

    connectionErrorTitle: 'SIN CONEXIÓN',
    connectionErrorSub: 'No pudimos conectar con el servidor de GRID27. Verifica tu red o que Django esté activo.',
    retryBtn: 'REINTENTAR',

    exploreTitle: 'EXPLORAR',
    clear: 'LIMPIAR',
    searchPlaceholder: 'Buscar playera, hoodie, corte...',
    categoryLabel: 'CATEGORÍA',
    allFem: 'TODAS',
    sizeLabel: 'TALLA',
    allSizes: 'TODAS',
    sortLabel: 'ORDENAR POR',
    sortRecent: 'MÁS RECIENTES',
    sortLowPrice: 'MENOR PRECIO',
    sortHighPrice: 'MAYOR PRECIO',
    resultsFound: 'PRENDAS',
    noMatches: 'SIN RESULTADOS',
    noMatchesSub: 'Prueba con otra palabra clave o limpia los filtros activos.',

    favoritesTitle: 'FAVORITOS',
    accessRequired: 'INICIA SESIÓN',
    accessRequiredSub: 'Guarda tus prendas favoritas y sincroniza tu lista en cualquier dispositivo.',
    goToAccount: 'IR A MI CUENTA',
    noFavorites: 'TU LISTA ESTÁ VACÍA',
    noFavoritesSub: 'Toca el ícono de corazón en cualquier prenda para guardarla aquí.',
    exploreCatalog: 'EXPLORAR CATÁLOGO',

    cartTitle: 'BOLSA',
    emptyCartBtn: 'VACIAR',
    emptyCartTitle: 'TU BOLSA ESTÁ VACÍA',
    emptyCartSub: 'Explora la colección y añade prendas para comenzar tu orden.',
    goToCatalog: 'EXPLORAR COLECCIÓN',
    sizePrefix: 'TALLA',
    shippingLabel: 'DIRECCIÓN DE ENTREGA',
    shippingPlaceholder: 'Calle, número, colonia, ciudad...',
    savedAddressesLabel: 'DIRECCIONES GUARDADAS',
    useNewAddressBtn: '+ Nueva dirección',
    useSavedAddressBtn: 'Elegir guardada',
    askSaveAddress: '¿Guardar esta dirección para futuras compras?',
    saveAddressYes: 'Sí, guardar',
    saveAddressNo: 'Solo esta vez',
    addressLabelOptional: 'ETIQUETA (OPCIONAL)',
    addressLabelPlaceholder: 'Ej. Casa, Trabajo, Depto...',
    savedBadge: 'GUARDADA',
    loginToCheckout: 'INICIA SESIÓN PARA COMPRAR',
    errShippingRequired: 'Ingresa o selecciona una dirección de entrega para continuar.',
    errShippingShort: 'Escribe una dirección más completa (mínimo 5 caracteres).',
    processingOrder: 'PROCESANDO...',
    totalToPay: 'TOTAL',
    checkoutBtn: 'FINALIZAR COMPRA',
    orderRegistered: 'ORDEN CONFIRMADA',
    orderRegisteredSub: 'Tu pedido fue registrado y el inventario se actualizó en tiempo real.',
    viewOrdersBtn: 'VER MIS PEDIDOS',
    backToStore: 'SEGUIR EXPLORANDO',

    backBtn: 'VOLVER',
    notFound: 'PRENDA NO ENCONTRADA',
    selectSize: 'SELECCIONA TU TALLA',
    availableStock: 'DISPONIBLES',
    soldOut: 'AGOTADO',
    maxInCart: 'LÍMITE DE STOCK EN BOLSA',
    noSizesConfigured: 'SIN TALLAS DISPONIBLES',
    detailsLabel: 'DETALLES DE LA PRENDA',
    addToCart: 'AÑADIR A LA BOLSA',
    addedToCart: '✓ AÑADIDO A LA BOLSA',

    loadMore: 'VER MÁS PRENDAS',
    loadingMore: 'CARGANDO...',
    sizeGuideBtn: 'GUÍA DE TALLAS',
    sizeGuideTitle: 'GUÍA DE MEDIDAS · BOX-FIT',
    sizeGuideSubtitle: 'Corte cuadrado y ligeramente holgado (medidas en centímetros).',
    colSize: 'TALLA',
    colChest: 'PECHO',
    colLength: 'LARGO',
    colShoulder: 'HOMBRO',
    closeModalBtn: 'CERRAR',

    myAccount: 'MI CUENTA',
    activeSession: 'SESIÓN ACTIVA',
    jwtAuthenticated: 'VERIFICADO',
    myOrders: 'HISTORIAL DE PEDIDOS',
    noOrdersYet: 'Aún no has realizado compras con esta cuenta.',
    orderNumber: 'ORDEN #',
    deliveredTo: 'ENVÍO A:',
    myFavorites: 'MIS FAVORITOS',
    viewMyCart: 'VER MI BOLSA',
    settings: 'PREFERENCIAS',
    themeLabel: 'APARIENCIA',
    lightMode: 'CLARO',
    darkMode: 'OSCURO',
    languageLabel: 'IDIOMA',
    spanish: 'ESPAÑOL',
    english: 'ENGLISH',
    logout: 'CERRAR SESIÓN',
    accessTitle: 'GRID27',
    loginTab: 'INICIAR SESIÓN',
    registerTab: 'CREAR CUENTA',
    userLabel: 'USUARIO',
    nameLabel: 'NOMBRE',
    namePlaceholder: 'Tu nombre',
    emailLabel: 'CORREO ELECTRÓNICO',
    passwordLabel: 'CONTRASEÑA',
    confirmPasswordLabel: 'CONFIRMAR CONTRASEÑA',
    processing: 'PROCESANDO...',
    createAccount: 'CREAR CUENTA',
    enterBtn: 'ENTRAR',
    errFillFields: 'Completa usuario y contraseña.',
    errPassLength: 'La contraseña debe tener al menos 6 caracteres.',
    errPassMismatch: 'Las contraseñas no coinciden.',
    errBadCreds: 'Usuario o contraseña incorrectos.',
    errServer: 'No se pudo conectar con el servidor.',
  },
  en: {
    tabHome: 'Home',
    tabSearch: 'Search',
    tabFavorites: 'Favorites',
    tabCart: 'Bag',
    tabAccount: 'Account',

    all: 'ALL',
    newPill: 'NEW',
    recentlyAdded: 'JUST DROPPED',
    latestCount: 'LATEST',
    newArrivalTag: 'NEW',
    allProducts: 'FULL CATALOG',
    pcs: 'ITEMS',
    emptyCategory: 'No items available in this category.',
    loginForFavorites: 'Sign in under Account to save favorites',

    connectionErrorTitle: 'OFFLINE',
    connectionErrorSub: 'Could not reach the GRID27 server. Check your network or verify Django is running.',
    retryBtn: 'RETRY',

    exploreTitle: 'EXPLORE',
    clear: 'CLEAR',
    searchPlaceholder: 'Search t-shirt, hoodie, fit...',
    categoryLabel: 'CATEGORY',
    allFem: 'ALL',
    sizeLabel: 'SIZE',
    allSizes: 'ALL',
    sortLabel: 'SORT BY',
    sortRecent: 'NEWEST',
    sortLowPrice: 'PRICE: LOW TO HIGH',
    sortHighPrice: 'PRICE: HIGH TO LOW',
    resultsFound: 'ITEMS',
    noMatches: 'NO RESULTS',
    noMatchesSub: 'Try another keyword or clear your active filters.',

    favoritesTitle: 'FAVORITES',
    accessRequired: 'SIGN IN REQUIRED',
    accessRequiredSub: 'Save your favorite pieces and sync your wishlist across devices.',
    goToAccount: 'GO TO ACCOUNT',
    noFavorites: 'YOUR WISHLIST IS EMPTY',
    noFavoritesSub: 'Tap the heart icon on any piece to save it here.',
    exploreCatalog: 'EXPLORE CATALOG',

    cartTitle: 'BAG',
    emptyCartBtn: 'CLEAR',
    emptyCartTitle: 'YOUR BAG IS EMPTY',
    emptyCartSub: 'Browse the collection and add pieces to start your order.',
    goToCatalog: 'EXPLORE COLLECTION',
    sizePrefix: 'SIZE',
    shippingLabel: 'SHIPPING ADDRESS',
    shippingPlaceholder: 'Street, number, neighborhood, city...',
    savedAddressesLabel: 'SAVED ADDRESSES',
    useNewAddressBtn: '+ New address',
    useSavedAddressBtn: 'Choose saved',
    askSaveAddress: 'Save this address for future purchases?',
    saveAddressYes: 'Yes, save it',
    saveAddressNo: 'Just this time',
    addressLabelOptional: 'LABEL (OPTIONAL)',
    addressLabelPlaceholder: 'e.g. Home, Work, Apt...',
    savedBadge: 'SAVED',
    loginToCheckout: 'SIGN IN TO CHECKOUT',
    errShippingRequired: 'Please enter or select a shipping address to continue.',
    errShippingShort: 'Enter a valid shipping address (at least 5 characters).',
    processingOrder: 'PROCESSING...',
    totalToPay: 'TOTAL',
    checkoutBtn: 'CHECKOUT',
    orderRegistered: 'ORDER CONFIRMED',
    orderRegisteredSub: 'Your order has been placed and inventory updated in real time.',
    viewOrdersBtn: 'VIEW MY ORDERS',
    backToStore: 'CONTINUE SHOPPING',

    backBtn: 'BACK',
    notFound: 'ITEM NOT FOUND',
    selectSize: 'SELECT SIZE',
    availableStock: 'AVAILABLE',
    soldOut: 'SOLD OUT',
    maxInCart: 'BAG STOCK LIMIT REACHED',
    noSizesConfigured: 'NO SIZES AVAILABLE',
    detailsLabel: 'GARMENT DETAILS',
    addToCart: 'ADD TO BAG',
    addedToCart: '✓ ADDED TO BAG',

    loadMore: 'LOAD MORE',
    loadingMore: 'LOADING...',
    sizeGuideBtn: 'SIZE GUIDE',
    sizeGuideTitle: 'SIZE CHART · BOX-FIT',
    sizeGuideSubtitle: 'Boxy, slightly oversized streetwear cut (measurements in cm).',
    colSize: 'SIZE',
    colChest: 'CHEST',
    colLength: 'LENGTH',
    colShoulder: 'SHOULDER',
    closeModalBtn: 'CLOSE',

    myAccount: 'MY ACCOUNT',
    activeSession: 'ACTIVE SESSION',
    jwtAuthenticated: 'VERIFIED',
    myOrders: 'ORDER HISTORY',
    noOrdersYet: 'You have not placed any orders with this account yet.',
    orderNumber: 'ORDER #',
    deliveredTo: 'SHIP TO:',
    myFavorites: 'MY FAVORITES',
    viewMyCart: 'VIEW MY BAG',
    settings: 'PREFERENCES',
    themeLabel: 'APPEARANCE',
    lightMode: 'LIGHT',
    darkMode: 'DARK',
    languageLabel: 'LANGUAGE',
    spanish: 'ESPAÑOL',
    english: 'ENGLISH',
    logout: 'SIGN OUT',
    accessTitle: 'GRID27',
    loginTab: 'SIGN IN',
    registerTab: 'SIGN UP',
    userLabel: 'USERNAME',
    nameLabel: 'FIRST NAME',
    namePlaceholder: 'Your name',
    emailLabel: 'EMAIL ADDRESS',
    passwordLabel: 'PASSWORD',
    confirmPasswordLabel: 'CONFIRM PASSWORD',
    processing: 'PROCESSING...',
    createAccount: 'CREATE ACCOUNT',
    enterBtn: 'SIGN IN',
    errFillFields: 'Please enter username and password.',
    errPassLength: 'Password must be at least 6 characters long.',
    errPassMismatch: 'Passwords do not match.',
    errBadCreds: 'Invalid username or password.',
    errServer: 'Could not connect to the server.',
  },
};

export interface ThemeColors {
  bg: string;
  card: string;
  surface: string;
  border: string;
  borderStrong: string;
  text: string;
  subtext: string;
  btnBg: string;
  btnText: string;
  skeleton: string;
  danger: string;
  success: string;
}

interface PreferencesContextType {
  theme: ThemeMode;
  isDark: boolean;
  setTheme: (mode: ThemeMode) => void;
  language: Language;
  setLanguage: (lang: Language) => void;
  colors: ThemeColors;
  t: typeof translations.es;
}

const PreferencesContext = createContext<PreferencesContextType | undefined>(undefined);

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(memoryTheme);
  const [language, setLanguageState] = useState<Language>(memoryLang);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const savedTheme = window.localStorage.getItem('grid27_theme') as ThemeMode | null;
      const savedLang = window.localStorage.getItem('grid27_lang') as Language | null;
      if (savedTheme === 'light' || savedTheme === 'dark') {
        memoryTheme = savedTheme;
        setThemeState(savedTheme);
      }
      if (savedLang === 'es' || savedLang === 'en') {
        memoryLang = savedLang;
        setLanguageState(savedLang);
      }
    }
  }, []);

  const setTheme = (mode: ThemeMode) => {
    memoryTheme = mode;
    setThemeState(mode);
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.localStorage.setItem('grid27_theme', mode);
    }
  };

  const setLanguage = (lang: Language) => {
    memoryLang = lang;
    setLanguageState(lang);
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.localStorage.setItem('grid27_lang', lang);
    }
  };

  const isDark = theme === 'dark';

  const colors: ThemeColors = {
    bg: isDark ? '#09090B' : '#F8F8F7',
    card: isDark ? '#121215' : '#FFFFFF',
    surface: isDark ? '#1C1C20' : '#EFEFED',
    border: isDark ? '#27272A' : '#E4E4E1',
    borderStrong: isDark ? '#FAFAFA' : '#111111',
    text: isDark ? '#FAFAFA' : '#111111',
    subtext: isDark ? '#8E8E93' : '#6E6E73',
    btnBg: isDark ? '#FAFAFA' : '#111111',
    btnText: isDark ? '#09090B' : '#FFFFFF',
    skeleton: isDark ? '#1F1F23' : '#E6E6E3',
    danger: isDark ? '#EF4444' : '#DC2626',
    success: isDark ? '#22C55E' : '#16A34A',
  };

  return (
    <PreferencesContext.Provider
      value={{
        theme,
        isDark,
        setTheme,
        language,
        setLanguage,
        colors,
        t: translations[language],
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const context = useContext(PreferencesContext);
  if (!context) throw new Error('usePreferences debe usarse dentro de un PreferencesProvider');
  return context;
}