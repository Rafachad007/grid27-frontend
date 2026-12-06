import {
  View,
  Text,
  StyleSheet,
  Image,
  Pressable,
  ScrollView,
  Modal,
  TextInput,
  ActivityIndicator,
  Platform,
  useWindowDimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import api from '../../services/api';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useFavorites } from '../../context/FavoritesContext';
import { usePreferences } from '../../context/PreferencesContext';
import { ProductDetailSkeleton } from '../../components/SkeletonLoader';

interface Variante {
  id: number;
  talla: string;
  stock: number;
}

interface ImagenItem {
  id: number;
  imagen: string;
}

interface ImagenResena {
  id: number;
  resena?: number;
  imagen: string;
}

interface ResenaItem {
  id: number;
  producto: number;
  producto_nombre?: string;
  usuario_username: string;
  calificacion: number;
  comentario: string;
  fecha: string;
  actualizada: string;
  imagenes: ImagenResena[];
}

interface ElegibilidadResena {
  tiene_compra_entregada: boolean;
  ya_reseno: boolean;
  puede_resenar: boolean;
  mi_resena: ResenaItem | null;
}

interface NuevaFotoLocal {
  uri: string;
  name: string;
  type: string;
  file?: File;
}

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const galleryWidth = width - 32;
  const galleryRef = useRef<ScrollView>(null);

  const { items, addToCart, totalItems } = useCart();
  const { isAuthenticated, username, isAdmin } = useAuth();
  const { isFavorito, toggleFavorito } = useFavorites();
  const { colors, t, language } = usePreferences();

  const [producto, setProducto] = useState<any>(null);
  const [cargando, setCargando] = useState(true);
  const [tallaSeleccionada, setTallaSeleccionada] = useState<string>('');
  const [agregado, setAgregado] = useState(false);
  const [imagenActiva, setImagenActiva] = useState(0);
  const [avisoToast, setAvisoToast] = useState<{ texto: string; irACuenta?: boolean } | null>(null);
  const [guiaVisible, setGuiaVisible] = useState(false);
  const [descExpandida, setDescExpandida] = useState(false);

  // Estado de reseñas
  const [resenas, setResenas] = useState<ResenaItem[]>([]);
  const [cargandoResenas, setCargandoResenas] = useState(false);
  const [elegibilidad, setElegibilidad] = useState<ElegibilidadResena | null>(null);

  // Modal crear/editar reseña
  const [modalResenaVisible, setModalResenaVisible] = useState(false);
  const [resenaEditando, setResenaEditando] = useState<ResenaItem | null>(null);
  const [califInput, setCalifInput] = useState<number>(5);
  const [comentarioInput, setComentarioInput] = useState('');
  const [fotosExistentes, setFotosExistentes] = useState<ImagenResena[]>([]);
  const [fotosAEliminar, setFotosAEliminar] = useState<number[]>([]);
  const [fotosNuevas, setFotosNuevas] = useState<NuevaFotoLocal[]>([]);
  const [guardandoResena, setGuardandoResena] = useState(false);
  const [errorResena, setErrorResena] = useState<string | null>(null);

  // Confirmar borrado y visor de foto
  const [resenaAEliminar, setResenaAEliminar] = useState<ResenaItem | null>(null);
  const [eliminandoResena, setEliminandoResena] = useState(false);
  const [fotoAmpliada, setFotoAmpliada] = useState<string | null>(null);

  const mostrarToast = (texto: string, irACuenta = false) => {
    setAvisoToast({ texto, irACuenta });
    setTimeout(() => setAvisoToast(null), 2600);
  };

  const cargarProducto = useCallback(() => {
    api
      .get(`/productos/${id}/`)
      .then((response) => {
        setProducto(response.data);
        setImagenActiva(0);
        const vars: Variante[] = response.data.variantes || [];
        if (vars.length > 0) {
          const disponible = vars.find((v) => v.stock > 0);
          setTallaSeleccionada((prev) =>
            vars.some((v) => v.talla === prev) ? prev : disponible ? disponible.talla : vars[0].talla
          );
        }
        setCargando(false);
      })
      .catch((error) => {
        console.error('Error al cargar detalle:', error);
        setCargando(false);
      });
  }, [id]);

  const cargarResenas = useCallback(async () => {
    setCargandoResenas(true);
    try {
      const resLista = await api.get('/resenas/', { params: { producto: id } });
      const lista: ResenaItem[] = resLista.data.results ? resLista.data.results : resLista.data;
      setResenas(lista);

      if (isAuthenticated) {
        try {
          const resEleg = await api.get('/resenas/elegibilidad/', { params: { producto: id } });
          setElegibilidad(resEleg.data);
        } catch {
          setElegibilidad(null);
        }
      } else {
        setElegibilidad(null);
      }
    } catch (error) {
      console.error('Error al cargar reseñas:', error);
    } finally {
      setCargandoResenas(false);
    }
  }, [id, isAuthenticated]);

  useFocusEffect(
    useCallback(() => {
      cargarProducto();
      cargarResenas();
    }, [cargarProducto, cargarResenas])
  );

  const handleScrollGaleria = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = e.nativeEvent.contentOffset.x;
    const indice = Math.round(offsetX / galleryWidth);
    if (indice !== imagenActiva && indice >= 0) {
      setImagenActiva(indice);
    }
  };

  const irAImagen = (indice: number) => {
    setImagenActiva(indice);
    galleryRef.current?.scrollTo({ x: indice * galleryWidth, animated: true });
  };

  const handleToggleFavorito = async () => {
    if (!producto) return;

    if (!isAuthenticated) {
      mostrarToast(t.loginForFavorites, true);
      return;
    }

    try {
      await toggleFavorito(producto.id);
    } catch (error) {
      console.error('Error al cambiar favorito:', error);
    }
  };

  // ---------------- RESEÑAS ----------------
  const abrirModalResena = (editar?: ResenaItem | null) => {
    setErrorResena(null);
    if (editar) {
      setResenaEditando(editar);
      setCalifInput(editar.calificacion);
      setComentarioInput(editar.comentario);
      setFotosExistentes(editar.imagenes || []);
    } else {
      setResenaEditando(null);
      setCalifInput(5);
      setComentarioInput('');
      setFotosExistentes([]);
    }
    setFotosAEliminar([]);
    setFotosNuevas([]);
    setModalResenaVisible(true);
  };

  const seleccionarFotosResena = async () => {
    setErrorResena(null);
    try {
      if (Platform.OS !== 'web') {
        const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permiso.granted) {
          setErrorResena(
            language === 'en'
              ? 'Allow gallery access to attach photos.'
              : 'Permite el acceso a tu galería para adjuntar fotos.'
          );
          return;
        }
      }

      const resultado = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: 6,
        quality: 0.8,
      });

      if (resultado.canceled || !resultado.assets?.length) return;

      const seleccionadas: NuevaFotoLocal[] = resultado.assets.map((asset, idx) => {
        const mimeType = asset.mimeType || 'image/jpeg';
        const ext = mimeType.split('/')[1] || 'jpg';
        return {
          uri: asset.uri,
          name: asset.fileName || `resena_${Date.now()}_${idx}.${ext}`,
          type: mimeType,
          file: (asset as any).file,
        };
      });

      setFotosNuevas((prev) => [...prev, ...seleccionadas].slice(0, 6));
    } catch (err) {
      console.error('Error seleccionando fotos:', err);
      setErrorResena(
        language === 'en' ? 'Could not pick images.' : 'No se pudieron seleccionar las fotos.'
      );
    }
  };

  const quitarFotoExistente = (imagenId: number) => {
    setFotosExistentes((prev) => prev.filter((f) => f.id !== imagenId));
    setFotosAEliminar((prev) => [...prev, imagenId]);
  };

  const quitarFotoNueva = (index: number) => {
    setFotosNuevas((prev) => prev.filter((_, idx) => idx !== index));
  };

  const extraerError = (err: any, fallback: string) => {
    const data = err?.response?.data;
    if (!data) return fallback;
    if (typeof data === 'string') return data;
    if (data.detail) return data.detail;
    if (Array.isArray(data.non_field_errors) && data.non_field_errors.length) {
      return data.non_field_errors[0];
    }
    const primeraLlave = Object.keys(data)[0];
    if (primeraLlave) {
      const val = data[primeraLlave];
      return Array.isArray(val) ? String(val[0]) : String(val);
    }
    return fallback;
  };

  const guardarResena = async () => {
    setErrorResena(null);
    if (comentarioInput.trim().length < 3) {
      setErrorResena(
        language === 'en'
          ? 'Write a comment of at least 3 characters.'
          : 'Escribe un comentario de al menos 3 caracteres.'
      );
      return;
    }

    setGuardandoResena(true);
    try {
      let resenaId: number;

      if (resenaEditando) {
        const res = await api.patch(`/resenas/${resenaEditando.id}/`, {
          calificacion: califInput,
          comentario: comentarioInput.trim(),
        });
        resenaId = res.data.id;
      } else {
        const res = await api.post('/resenas/', {
          producto: producto.id,
          calificacion: califInput,
          comentario: comentarioInput.trim(),
        });
        resenaId = res.data.id;
      }

      for (const imgId of fotosAEliminar) {
        await api.delete(`/imagenes-resena/${imgId}/`);
      }

      for (const foto of fotosNuevas) {
        const formData = new FormData();
        formData.append('resena', String(resenaId));

        if (Platform.OS === 'web') {
          if (foto.file) {
            formData.append('imagen', foto.file);
          } else {
            const resp = await fetch(foto.uri);
            const blob = await resp.blob();
            const ext = blob.type?.split('/')[1] || 'jpg';
            const file = new File([blob], foto.name || `resena_${Date.now()}.${ext}`, {
              type: blob.type || 'image/jpeg',
            });
            formData.append('imagen', file);
          }
        } else {
          formData.append('imagen', {
            uri: foto.uri,
            name: foto.name,
            type: foto.type,
          } as any);
        }

        await api.post(
          '/imagenes-resena/',
          formData,
          Platform.OS === 'web'
            ? undefined
            : { headers: { 'Content-Type': 'multipart/form-data' } }
        );
      }

      setModalResenaVisible(false);
      mostrarToast(
        resenaEditando
          ? language === 'en'
            ? 'Review updated'
            : 'Reseña actualizada'
          : language === 'en'
          ? 'Review published'
          : 'Reseña publicada'
      );
      await Promise.all([cargarProducto(), cargarResenas()]);
    } catch (err) {
      setErrorResena(
        extraerError(
          err,
          language === 'en' ? 'Could not save your review.' : 'No se pudo guardar tu reseña.'
        )
      );
    } finally {
      setGuardandoResena(false);
    }
  };

  const confirmarEliminarResena = async () => {
    if (!resenaAEliminar) return;
    setEliminandoResena(true);
    try {
      await api.delete(`/resenas/${resenaAEliminar.id}/`);
      setResenaAEliminar(null);
      mostrarToast(language === 'en' ? 'Review deleted' : 'Reseña eliminada');
      await Promise.all([cargarProducto(), cargarResenas()]);
    } catch (err) {
      mostrarToast(extraerError(err, 'No se pudo eliminar la reseña.'));
    } finally {
      setEliminandoResena(false);
    }
  };

  const renderEstrellas = (valor: number, size = 14) => {
    return (
      <View style={styles.starsRow}>
        {[1, 2, 3, 4, 5].map((i) => {
          const iconName =
            valor >= i ? 'star' : valor >= i - 0.5 ? 'star-half' : 'star-outline';
          return <Ionicons key={i} name={iconName} size={size} color={colors.text} />;
        })}
      </View>
    );
  };

  if (cargando) {
    return <ProductDetailSkeleton />;
  }

  if (!producto) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <Text style={[styles.errorText, { color: colors.text }]}>{t.notFound}</Text>
      </View>
    );
  }

  const imagenes: ImagenItem[] = producto.imagenes || [];
  const variantes: Variante[] = producto.variantes || [];
  const varianteActiva = variantes.find((v) => v.talla === tallaSeleccionada);
  const stockDisponible = varianteActiva ? varianteActiva.stock : 0;

  const enCarritoActual =
    items.find((i) => i.id === producto.id && i.talla === tallaSeleccionada)?.cantidad || 0;

  const agotado = stockDisponible <= 0;
  const limiteAlcanzado = !agotado && enCarritoActual >= stockDisponible;
  const botonDeshabilitado = variantes.length === 0 || agotado || limiteAlcanzado;
  const esFav = isFavorito(producto.id);

  const promedioCalif = parseFloat(String(producto.calificacion_promedio || 0));
  const totalResenas = Number(producto.total_resenas || 0);

  const handleAgregarAlCarrito = (irAlCarrito = false) => {
    if (botonDeshabilitado) return;

    addToCart({
      id: producto.id,
      nombre: producto.nombre,
      precio: parseFloat(producto.precio),
      talla: tallaSeleccionada,
      imagen: imagenes[0]?.imagen,
      stockMax: stockDisponible,
    });

    if (irAlCarrito) {
      router.push('/(tabs)/carrito' as any);
      return;
    }

    setAgregado(true);
    setTimeout(() => setAgregado(false), 1400);
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* Top Bar Minimalista */}
      <View
        style={[
          styles.header,
          { borderBottomColor: colors.border, backgroundColor: colors.bg },
        ]}
      >
        <Pressable
          onPress={() => router.back()}
          style={[
            styles.backBtn,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Ionicons name="chevron-back" size={18} color={colors.text} />
          <Text style={[styles.backBtnText, { color: colors.text }]}>{t.backBtn}</Text>
        </Pressable>

        <Pressable
          onPress={() => router.push('/(tabs)/carrito' as any)}
          style={[
            styles.cartBtn,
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

      {avisoToast && (
        <Pressable
          style={[styles.toastBox, { backgroundColor: colors.btnBg }]}
          onPress={() => avisoToast.irACuenta && router.push('/(tabs)/cuenta' as any)}
        >
          <Text style={[styles.toastText, { color: colors.btnText }]}>{avisoToast.texto}</Text>
        </Pressable>
      )}

      {/* Tarjeta de Galería Redondeada */}
      <View
        style={[
          styles.imageContainer,
          { borderColor: colors.border, backgroundColor: colors.card },
        ]}
      >
        {imagenes.length > 0 ? (
          <ScrollView
            ref={galleryRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={handleScrollGaleria}
            scrollEventThrottle={16}
          >
            {imagenes.map((img) => (
              <View
                key={img.id}
                style={{ width: galleryWidth, height: 370, backgroundColor: colors.surface }}
              >
                <Image source={{ uri: img.imagen }} style={styles.image} />
              </View>
            ))}
          </ScrollView>
        ) : (
          <View style={[styles.emptyImgBox, { width: galleryWidth, backgroundColor: colors.surface }]}>
            <Ionicons name="shirt-outline" size={64} color={colors.subtext} />
          </View>
        )}

        <Pressable
          onPress={handleToggleFavorito}
          style={[
            styles.favFloatingBtn,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Ionicons
            name={esFav ? 'heart' : 'heart-outline'}
            size={20}
            color={colors.text}
          />
        </Pressable>

        {imagenes.length > 1 && (
          <>
            <View style={[styles.pageCounter, { backgroundColor: colors.btnBg }]}>
              <Text style={[styles.pageCounterText, { color: colors.btnText }]}>
                {imagenActiva + 1} / {imagenes.length}
              </Text>
            </View>

            <View style={styles.dotsRow}>
              {imagenes.map((img, idx) => {
                const activo = idx === imagenActiva;
                return (
                  <Pressable
                    key={img.id}
                    onPress={() => irAImagen(idx)}
                    style={[
                      styles.dotBar,
                      {
                        backgroundColor: activo ? colors.btnBg : colors.border,
                        width: activo ? 24 : 8,
                      },
                    ]}
                  />
                );
              })}
            </View>
          </>
        )}
      </View>

      {/* Información y Compra */}
      <View style={styles.infoBox}>
        {producto.categoria?.nombre && (
          <Text style={[styles.categoryEyebrow, { color: colors.subtext }]}>
            {producto.categoria.nombre.toUpperCase()}
          </Text>
        )}
        <Text style={[styles.title, { color: colors.text }]}>{producto.nombre}</Text>

        <View style={styles.priceRatingRow}>
          <Text style={[styles.price, { color: colors.text }]}>${producto.precio} MXN</Text>
          <View
            style={[
              styles.ratingSummaryPill,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            {renderEstrellas(promedioCalif, 13)}
            <Text style={[styles.ratingPillText, { color: colors.text }]}>
              {totalResenas > 0 ? `${promedioCalif.toFixed(1)} (${totalResenas})` : 'Sin reseñas'}
            </Text>
          </View>
        </View>

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <View style={styles.sizeHeaderRow}>
          <Text style={[styles.sectionTitle, { color: colors.subtext, marginBottom: 0 }]}>
            {t.selectSize}
          </Text>
          {variantes.length > 0 && (
            <View
              style={[
                styles.stockPill,
                {
                  borderColor: colors.border,
                  backgroundColor: agotado ? colors.surface : colors.card,
                },
              ]}
            >
              <Text
                style={[
                  styles.stockPillText,
                  { color: agotado ? colors.subtext : colors.text },
                ]}
              >
                {agotado ? t.soldOut : `${stockDisponible} ${t.availableStock}`}
              </Text>
            </View>
          )}
        </View>

        {variantes.length === 0 ? (
          <Text style={[styles.noSizesText, { color: colors.subtext }]}>
            {t.noSizesConfigured}
          </Text>
        ) : (
          <View style={styles.sizesRow}>
            {variantes.map((v) => {
              const activa = tallaSeleccionada === v.talla;
              const sinStock = v.stock <= 0;
              return (
                <Pressable
                  key={v.talla}
                  onPress={() => setTallaSeleccionada(v.talla)}
                  style={[
                    styles.sizeBox,
                    {
                      borderColor: activa ? colors.btnBg : colors.border,
                      backgroundColor: activa ? colors.btnBg : colors.card,
                      opacity: sinStock && !activa ? 0.4 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.sizeText,
                      {
                        color: activa ? colors.btnText : colors.text,
                        textDecorationLine: sinStock ? 'line-through' : 'none',
                      },
                    ]}
                  >
                    {v.talla}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        <Pressable
          onPress={() => setGuiaVisible(true)}
          style={[
            styles.sizeGuideTrigger,
            { borderColor: colors.border, backgroundColor: colors.card },
          ]}
        >
          <Ionicons name="resize-outline" size={15} color={colors.text} />
          <Text style={[styles.sizeGuideTriggerText, { color: colors.text }]}>
            {t.sizeGuideBtn}
          </Text>
        </Pressable>

        {producto.descripcion ? (
          <View
            style={[
              styles.descCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: colors.subtext }]}>{t.detailsLabel}</Text>
            <Text
              style={[styles.desc, { color: colors.text }]}
              numberOfLines={descExpandida ? undefined : 4}
            >
              {producto.descripcion}
            </Text>

            {producto.descripcion.length > 140 && (
              <Pressable
                onPress={() => setDescExpandida((prev) => !prev)}
                style={styles.verMasBtn}
              >
                <Text style={[styles.verMasText, { color: colors.text }]}>
                  {descExpandida
                    ? language === 'en'
                      ? 'Show less'
                      : 'Ver menos'
                    : language === 'en'
                    ? 'Read more'
                    : 'Ver más'}
                </Text>
                <Ionicons
                  name={descExpandida ? 'chevron-up' : 'chevron-down'}
                  size={15}
                  color={colors.text}
                />
              </Pressable>
            )}
          </View>
        ) : null}

        {/* Botones de Acción Redondeados */}
        <View style={styles.actionsColumn}>
          <Pressable
            onPress={() => handleAgregarAlCarrito(false)}
            disabled={botonDeshabilitado}
            style={[
              styles.buyButton,
              { backgroundColor: colors.btnBg },
              botonDeshabilitado && { opacity: 0.4 },
            ]}
          >
            <Ionicons
              name={agregado ? 'checkmark-circle' : 'bag-add-outline'}
              size={19}
              color={colors.btnText}
            />
            <Text style={[styles.buyButtonText, { color: colors.btnText }]}>
              {agotado
                ? t.soldOut
                : limiteAlcanzado
                ? t.maxInCart
                : agregado
                ? t.addedToCart
                : t.addToCart}
            </Text>
          </Pressable>

          {!botonDeshabilitado && (
            <Pressable
              onPress={() => handleAgregarAlCarrito(true)}
              style={[
                styles.buyNowSecondaryBtn,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.buyNowSecondaryText, { color: colors.text }]}>
                {language === 'en' ? 'Buy now' : 'Comprar ahora'}
              </Text>
            </Pressable>
          )}
        </View>

        <View style={[styles.divider, { backgroundColor: colors.border, marginTop: 28 }]} />

        {/* ================= SECCIÓN DE RESEÑAS ================= */}
        <View style={styles.reviewsSection}>
          <View style={styles.reviewsHeader}>
            <View>
              <Text style={[styles.sectionTitle, { color: colors.subtext, marginBottom: 4 }]}>
                {language === 'en' ? 'CUSTOMER REVIEWS' : 'RESEÑAS DE CLIENTES'}
              </Text>
              <View style={styles.avgScoreRow}>
                <Text style={[styles.avgScoreNumber, { color: colors.text }]}>
                  {totalResenas > 0 ? promedioCalif.toFixed(1) : '0.0'}
                </Text>
                <View>
                  {renderEstrellas(promedioCalif, 16)}
                  <Text style={[styles.avgCountText, { color: colors.subtext }]}>
                    {totalResenas} {totalResenas === 1 ? 'opinión verificada' : 'opiniones verificadas'}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Caja de Elegibilidad / Acción para Reseñar */}
          <View
            style={[
              styles.eligibilityCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            {!isAuthenticated ? (
              <Pressable
                style={styles.eligibilityRowBtn}
                onPress={() => router.push('/(tabs)/cuenta' as any)}
              >
                <Ionicons name="person-circle-outline" size={20} color={colors.text} />
                <Text style={[styles.eligibilityText, { color: colors.text }]}>
                  {language === 'en'
                    ? 'Sign in with a verified purchase to review this item.'
                    : 'Inicia sesión para dejar tu reseña si ya recibiste esta prenda.'}
                </Text>
                <Ionicons name="chevron-forward" size={18} color={colors.subtext} />
              </Pressable>
            ) : elegibilidad?.puede_resenar ? (
              <View style={styles.eligibilityColumn}>
                <View style={styles.verifiedTagRow}>
                  <Ionicons name="checkmark-circle" size={16} color={colors.text} />
                  <Text style={[styles.verifiedTagText, { color: colors.text }]}>
                    Compra entregada verificada
                  </Text>
                </View>
                <Pressable
                  style={[styles.writeReviewBtn, { backgroundColor: colors.btnBg }]}
                  onPress={() => abrirModalResena(null)}
                >
                  <Ionicons name="create-outline" size={16} color={colors.btnText} />
                  <Text style={[styles.writeReviewBtnText, { color: colors.btnText }]}>
                    {language === 'en' ? 'Write a review' : 'Escribir reseña y subir fotos'}
                  </Text>
                </Pressable>
              </View>
            ) : elegibilidad?.ya_reseno && elegibilidad.mi_resena ? (
              <View style={styles.eligibilityColumn}>
                <Text style={[styles.eligibilityText, { color: colors.text }]}>
                  Ya publicaste tu reseña para esta prenda.
                </Text>
                <View style={styles.myReviewActionsRow}>
                  <Pressable
                    style={[
                      styles.smallPillBtn,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                    onPress={() => abrirModalResena(elegibilidad.mi_resena)}
                  >
                    <Ionicons name="create-outline" size={14} color={colors.text} />
                    <Text style={[styles.smallPillBtnText, { color: colors.text }]}>
                      Editar mi reseña
                    </Text>
                  </Pressable>
                  <Pressable
                    style={[
                      styles.smallPillBtn,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                    onPress={() => setResenaAEliminar(elegibilidad.mi_resena)}
                  >
                    <Ionicons name="trash-outline" size={14} color={colors.danger} />
                    <Text style={[styles.smallPillBtnText, { color: colors.danger }]}>
                      Eliminar
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <View style={styles.verifiedTagRow}>
                <Ionicons name="lock-closed-outline" size={16} color={colors.subtext} />
                <Text style={[styles.eligibilityMutedText, { color: colors.subtext }]}>
                  Solo clientes con una orden en estado ENTREGADA de esta prenda pueden opinar.
                </Text>
              </View>
            )}
          </View>

          {/* Lista de Reseñas */}
          {cargandoResenas ? (
            <ActivityIndicator color={colors.text} style={{ marginVertical: 20 }} />
          ) : resenas.length === 0 ? (
            <View
              style={[
                styles.emptyReviewsCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Ionicons name="chatbubble-ellipses-outline" size={26} color={colors.subtext} />
              <Text style={[styles.emptyReviewsText, { color: colors.subtext }]}>
                Aún no hay reseñas para esta prenda. ¡Sé el primero cuando recibas tu pedido!
              </Text>
            </View>
          ) : (
            <View style={{ gap: 12 }}>
              {resenas.map((rev) => {
                const esAutor = username && rev.usuario_username === username;
                const puedeBorrar = Boolean(esAutor || isAdmin);
                return (
                  <View
                    key={rev.id}
                    style={[
                      styles.reviewCard,
                      { backgroundColor: colors.card, borderColor: colors.border },
                    ]}
                  >
                    <View style={styles.reviewTopRow}>
                      <View style={styles.reviewAuthorLeft}>
                        <View style={[styles.reviewAvatar, { backgroundColor: colors.btnBg }]}>
                          <Text style={[styles.reviewAvatarText, { color: colors.btnText }]}>
                            {rev.usuario_username.slice(0, 2).toUpperCase()}
                          </Text>
                        </View>
                        <View>
                          <View style={styles.authorBadgeRow}>
                            <Text style={[styles.reviewUsername, { color: colors.text }]}>
                              @{rev.usuario_username}
                            </Text>
                            <View style={[styles.verifiedMiniPill, { backgroundColor: colors.surface }]}>
                              <Ionicons name="checkmark-circle" size={11} color={colors.text} />
                              <Text style={[styles.verifiedMiniText, { color: colors.subtext }]}>
                                Verificado
                              </Text>
                            </View>
                          </View>
                          <View style={styles.reviewMetaRow}>
                            {renderEstrellas(rev.calificacion, 12)}
                            <Text style={[styles.reviewDate, { color: colors.subtext }]}>
                              {new Date(rev.fecha).toLocaleDateString()}
                            </Text>
                          </View>
                        </View>
                      </View>

                      <View style={styles.reviewCardActions}>
                        {esAutor && (
                          <Pressable
                            onPress={() => abrirModalResena(rev)}
                            style={[styles.iconRoundSmall, { backgroundColor: colors.surface }]}
                          >
                            <Ionicons name="create-outline" size={14} color={colors.text} />
                          </Pressable>
                        )}
                        {puedeBorrar && (
                          <Pressable
                            onPress={() => setResenaAEliminar(rev)}
                            style={[styles.iconRoundSmall, { backgroundColor: colors.surface }]}
                          >
                            <Ionicons name="trash-outline" size={14} color={colors.danger} />
                          </Pressable>
                        )}
                      </View>
                    </View>

                    <Text style={[styles.reviewComment, { color: colors.text }]}>
                      {rev.comentario}
                    </Text>

                    {rev.imagenes && rev.imagenes.length > 0 && (
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.reviewPhotosScroll}
                      >
                        {rev.imagenes.map((img) => (
                          <Pressable
                            key={img.id}
                            onPress={() => setFotoAmpliada(img.imagen)}
                            style={[
                              styles.reviewPhotoThumbBox,
                              { borderColor: colors.border, backgroundColor: colors.surface },
                            ]}
                          >
                            <Image source={{ uri: img.imagen }} style={styles.reviewPhotoThumb} />
                          </Pressable>
                        ))}
                      </ScrollView>
                    )}
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </View>

      {/* Modal Guía de Medidas Redondeado */}
      <Modal
        visible={guiaVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setGuiaVisible(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setGuiaVisible(false)}>
          <Pressable
            style={[
              styles.modalCard,
              { borderColor: colors.border, backgroundColor: colors.card },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>{t.sizeGuideTitle}</Text>
              <Pressable onPress={() => setGuiaVisible(false)} style={styles.modalCloseIcon}>
                <Ionicons name="close" size={22} color={colors.text} />
              </Pressable>
            </View>

            <Text style={[styles.modalSub, { color: colors.subtext }]}>{t.sizeGuideSubtitle}</Text>

            <View style={[styles.tableBox, { borderColor: colors.border }]}>
              <View style={[styles.tableRowHeader, { backgroundColor: colors.surface }]}>
                <Text style={[styles.tableHeadCell, { color: colors.text }]}>{t.colSize}</Text>
                <Text style={[styles.tableHeadCell, { color: colors.text }]}>{t.colChest}</Text>
                <Text style={[styles.tableHeadCell, { color: colors.text }]}>{t.colLength}</Text>
                <Text style={[styles.tableHeadCell, { color: colors.text }]}>{t.colShoulder}</Text>
              </View>

              {[
                { talla: 'S', pecho: '56 cm', largo: '68 cm', hombro: '54 cm' },
                { talla: 'M', pecho: '59 cm', largo: '71 cm', hombro: '57 cm' },
                { talla: 'L', pecho: '62 cm', largo: '74 cm', hombro: '60 cm' },
                { talla: 'XL', pecho: '65 cm', largo: '77 cm', hombro: '63 cm' },
              ].map((fila) => (
                <View
                  key={fila.talla}
                  style={[styles.tableRow, { borderTopColor: colors.border }]}
                >
                  <Text style={[styles.tableCellBold, { color: colors.text }]}>{fila.talla}</Text>
                  <Text style={[styles.tableCell, { color: colors.subtext }]}>{fila.pecho}</Text>
                  <Text style={[styles.tableCell, { color: colors.subtext }]}>{fila.largo}</Text>
                  <Text style={[styles.tableCell, { color: colors.subtext }]}>{fila.hombro}</Text>
                </View>
              ))}
            </View>

            <Pressable
              style={[styles.modalCloseBtn, { backgroundColor: colors.btnBg }]}
              onPress={() => setGuiaVisible(false)}
            >
              <Text style={[styles.modalCloseBtnText, { color: colors.btnText }]}>
                {t.closeModalBtn}
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Modal Crear / Editar Reseña con Múltiples Fotos */}
      <Modal
        visible={modalResenaVisible}
        transparent
        animationType="fade"
        onRequestClose={() => !guardandoResena && setModalResenaVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => !guardandoResena && setModalResenaVisible(false)}
        >
          <Pressable
            style={[
              styles.modalCard,
              { borderColor: colors.border, backgroundColor: colors.card, maxHeight: '88%' },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  {resenaEditando ? 'Editar Reseña' : 'Nueva Reseña'}
                </Text>
                <Pressable
                  onPress={() => !guardandoResena && setModalResenaVisible(false)}
                  style={styles.modalCloseIcon}
                >
                  <Ionicons name="close" size={22} color={colors.text} />
                </Pressable>
              </View>

              {errorResena && (
                <View
                  style={[
                    styles.errorAlertBox,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.errorAlertText, { color: colors.danger }]}>
                    {errorResena}
                  </Text>
                </View>
              )}

              <Text style={[styles.inputLabel, { color: colors.subtext }]}>CALIFICACIÓN</Text>
              <View style={styles.starPickerRow}>
                {[1, 2, 3, 4, 5].map((estrella) => (
                  <Pressable
                    key={estrella}
                    onPress={() => setCalifInput(estrella)}
                    style={[
                      styles.starPickerBtn,
                      {
                        backgroundColor:
                          califInput >= estrella ? colors.btnBg : colors.surface,
                        borderColor:
                          califInput >= estrella ? colors.btnBg : colors.border,
                      },
                    ]}
                  >
                    <Ionicons
                      name={califInput >= estrella ? 'star' : 'star-outline'}
                      size={22}
                      color={califInput >= estrella ? colors.btnText : colors.subtext}
                    />
                  </Pressable>
                ))}
              </View>

              <Text style={[styles.inputLabel, { color: colors.subtext }]}>TU OPINIÓN *</Text>
              <TextInput
                value={comentarioInput}
                onChangeText={setComentarioInput}
                multiline
                placeholder="Cuéntanos sobre la tela, talla, corte o calidad..."
                placeholderTextColor={colors.subtext}
                style={[
                  styles.commentInput,
                  {
                    backgroundColor: colors.bg,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
              />

              <View style={styles.photosLabelRow}>
                <Text style={[styles.inputLabel, { color: colors.subtext, marginTop: 0 }]}>
                  FOTOS ({fotosExistentes.length + fotosNuevas.length}/6)
                </Text>
                <Pressable
                  onPress={seleccionarFotosResena}
                  style={[
                    styles.addPhotosSmallBtn,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Ionicons name="images-outline" size={14} color={colors.text} />
                  <Text style={[styles.addPhotosSmallText, { color: colors.text }]}>
                    + Agregar fotos
                  </Text>
                </Pressable>
              </View>

              {(fotosExistentes.length > 0 || fotosNuevas.length > 0) && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.modalPhotosScroll}
                >
                  {fotosExistentes.map((img) => (
                    <View
                      key={`ex-${img.id}`}
                      style={[
                        styles.modalPhotoBox,
                        { borderColor: colors.border, backgroundColor: colors.surface },
                      ]}
                    >
                      <Image source={{ uri: img.imagen }} style={styles.modalPhotoImg} />
                      <Pressable
                        onPress={() => quitarFotoExistente(img.id)}
                        style={[styles.removePhotoBtn, { backgroundColor: colors.btnBg }]}
                      >
                        <Ionicons name="close" size={13} color={colors.btnText} />
                      </Pressable>
                    </View>
                  ))}

                  {fotosNuevas.map((img, idx) => (
                    <View
                      key={`new-${idx}`}
                      style={[
                        styles.modalPhotoBox,
                        { borderColor: colors.border, backgroundColor: colors.surface },
                      ]}
                    >
                      <Image source={{ uri: img.uri }} style={styles.modalPhotoImg} />
                      <Pressable
                        onPress={() => quitarFotoNueva(idx)}
                        style={[styles.removePhotoBtn, { backgroundColor: colors.btnBg }]}
                      >
                        <Ionicons name="close" size={13} color={colors.btnText} />
                      </Pressable>
                    </View>
                  ))}
                </ScrollView>
              )}

              <Pressable
                disabled={guardandoResena}
                onPress={guardarResena}
                style={[
                  styles.modalCloseBtn,
                  { backgroundColor: colors.btnBg, marginTop: 14 },
                  guardandoResena && { opacity: 0.6 },
                ]}
              >
                <Text style={[styles.modalCloseBtnText, { color: colors.btnText }]}>
                  {guardandoResena ? 'PUBLICANDO...' : 'GUARDAR RESEÑA'}
                </Text>
              </Pressable>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Modal Confirmar Eliminación de Reseña */}
      <Modal
        visible={resenaAEliminar !== null}
        transparent
        animationType="fade"
        onRequestClose={() => !eliminandoResena && setResenaAEliminar(null)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => !eliminandoResena && setResenaAEliminar(null)}
        >
          <Pressable
            style={[
              styles.modalCard,
              { borderColor: colors.border, backgroundColor: colors.card },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            <Text style={[styles.modalTitle, { color: colors.text }]}>Eliminar reseña</Text>
            <Text style={[styles.modalSub, { color: colors.subtext, marginBottom: 18 }]}>
              ¿Seguro que deseas eliminar esta reseña y sus fotos? El promedio de estrellas de la
              prenda se actualizará automáticamente.
            </Text>
            <View style={styles.confirmButtonsRow}>
              <Pressable
                disabled={eliminandoResena}
                onPress={() => setResenaAEliminar(null)}
                style={[
                  styles.confirmCancelBtn,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.confirmCancelText, { color: colors.text }]}>Cancelar</Text>
              </Pressable>
              <Pressable
                disabled={eliminandoResena}
                onPress={confirmarEliminarResena}
                style={[styles.confirmDeleteBtn, { backgroundColor: colors.danger }]}
              >
                <Text style={styles.confirmDeleteText}>
                  {eliminandoResena ? 'Borrando...' : 'Eliminar'}
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Modal Lightbox para Ver Foto de Reseña */}
      <Modal
        visible={fotoAmpliada !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setFotoAmpliada(null)}
      >
        <Pressable style={styles.lightboxBackdrop} onPress={() => setFotoAmpliada(null)}>
          <Pressable style={styles.lightboxCloseBtn} onPress={() => setFotoAmpliada(null)}>
            <Ionicons name="close" size={24} color="#FFFFFF" />
          </Pressable>
          {fotoAmpliada && (
            <Image source={{ uri: fotoAmpliada }} style={styles.lightboxImage} />
          )}
        </Pressable>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { fontWeight: '800', fontSize: 18 },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingTop: 42,
    borderBottomWidth: 1,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
  },
  backBtnText: { fontWeight: '700', fontSize: 12, letterSpacing: 0.4 },
  cartBtn: {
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
    borderRadius: 999,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  badgeText: { fontSize: 10, fontWeight: '800' },

  toastBox: {
    marginHorizontal: 16,
    marginTop: 10,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 999,
    alignSelf: 'center',
  },
  toastText: { fontSize: 12, fontWeight: '700', letterSpacing: 0.4, textAlign: 'center' },

  imageContainer: {
    marginHorizontal: 16,
    marginTop: 14,
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  image: { width: '100%', height: '100%', resizeMode: 'cover' },
  emptyImgBox: { height: 370, justifyContent: 'center', alignItems: 'center' },

  favFloatingBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 40,
    height: 40,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pageCounter: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  pageCounterText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  dotsRow: {
    position: 'absolute',
    bottom: 16,
    right: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dotBar: {
    height: 7,
    borderRadius: 999,
  },

  infoBox: { padding: 18, paddingBottom: 48 },
  categoryEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 4,
  },
  title: { fontSize: 26, fontWeight: '800', letterSpacing: -0.4 },
  priceRatingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
  },
  price: { fontSize: 20, fontWeight: '800' },
  ratingSummaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  ratingPillText: { fontSize: 12, fontWeight: '700' },
  starsRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },

  divider: { height: 1, marginVertical: 18 },

  sizeHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  stockPill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  stockPillText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  noSizesText: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 16,
  },
  sectionTitle: { fontSize: 11, fontWeight: '700', marginBottom: 8, letterSpacing: 0.8 },
  sizesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  sizeBox: {
    minWidth: 56,
    height: 48,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sizeText: { fontSize: 15, fontWeight: '800' },

  sizeGuideTrigger: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginBottom: 20,
  },
  sizeGuideTriggerText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },

  descCard: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
  },
  desc: { fontSize: 14, lineHeight: 21, fontWeight: '500' },
  verMasBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    marginTop: 10,
    paddingVertical: 4,
  },
  verMasText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.3,
  },

  actionsColumn: {
    marginTop: 24,
    gap: 10,
  },
  buyButton: {
    paddingVertical: 16,
    borderRadius: 999,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  buyButtonText: { fontSize: 14, fontWeight: '800', letterSpacing: 0.8 },
  buyNowSecondaryBtn: {
    paddingVertical: 15,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
  },
  buyNowSecondaryText: { fontSize: 14, fontWeight: '700', letterSpacing: 0.4 },

  // Reseñas
  reviewsSection: { marginTop: 4 },
  reviewsHeader: { marginBottom: 14 },
  avgScoreRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
  avgScoreNumber: { fontSize: 34, fontWeight: '800', letterSpacing: -1 },
  avgCountText: { fontSize: 12, fontWeight: '600', marginTop: 3 },

  eligibilityCard: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 15,
    marginBottom: 16,
  },
  eligibilityRowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  eligibilityColumn: { gap: 10 },
  eligibilityText: { flex: 1, fontSize: 13, fontWeight: '600', lineHeight: 18 },
  eligibilityMutedText: { flex: 1, fontSize: 12, fontWeight: '500', lineHeight: 18 },
  verifiedTagRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  verifiedTagText: { fontSize: 12, fontWeight: '700' },
  writeReviewBtn: {
    borderRadius: 999,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  writeReviewBtnText: { fontSize: 13, fontWeight: '800' },
  myReviewActionsRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  smallPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  smallPillBtnText: { fontSize: 12, fontWeight: '700' },

  emptyReviewsCard: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  emptyReviewsText: { fontSize: 13, fontWeight: '500', textAlign: 'center', lineHeight: 19 },

  reviewCard: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 15,
  },
  reviewTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  reviewAuthorLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  reviewAvatar: {
    width: 36,
    height: 36,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  reviewAvatarText: { fontSize: 12, fontWeight: '800' },
  authorBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  reviewUsername: { fontSize: 13, fontWeight: '800' },
  verifiedMiniPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  verifiedMiniText: { fontSize: 10, fontWeight: '700' },
  reviewMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 3 },
  reviewDate: { fontSize: 11, fontWeight: '500' },
  reviewCardActions: { flexDirection: 'row', gap: 6 },
  iconRoundSmall: {
    width: 30,
    height: 30,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  reviewComment: { fontSize: 13, lineHeight: 20, fontWeight: '500', marginTop: 10 },
  reviewPhotosScroll: { gap: 8, marginTop: 12 },
  reviewPhotoThumbBox: {
    width: 86,
    height: 86,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  reviewPhotoThumb: { width: '100%', height: '100%', resizeMode: 'cover' },

  // Modales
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
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  modalCloseIcon: { padding: 4 },
  modalSub: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 6,
    marginBottom: 16,
  },
  tableBox: {
    borderWidth: 1,
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 18,
  },
  tableRowHeader: {
    flexDirection: 'row',
    paddingVertical: 10,
  },
  tableHeadCell: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  tableRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingVertical: 10,
  },
  tableCellBold: {
    flex: 1,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '800',
  },
  tableCell: {
    flex: 1,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '600',
  },
  modalCloseBtn: {
    paddingVertical: 14,
    borderRadius: 999,
    alignItems: 'center',
  },
  modalCloseBtnText: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.8,
  },

  errorAlertBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 10,
    marginTop: 10,
  },
  errorAlertText: { fontSize: 12, fontWeight: '600' },
  inputLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginTop: 14,
    marginBottom: 8,
  },
  starPickerRow: { flexDirection: 'row', gap: 8, justifyContent: 'space-between' },
  starPickerBtn: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  commentInput: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 13,
    minHeight: 92,
    textAlignVertical: 'top',
    fontSize: 14,
    fontWeight: '500',
  },
  photosLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    marginBottom: 8,
  },
  addPhotosSmallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  addPhotosSmallText: { fontSize: 11, fontWeight: '700' },
  modalPhotosScroll: { gap: 10, paddingVertical: 6 },
  modalPhotoBox: {
    width: 88,
    height: 88,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  modalPhotoImg: { width: '100%', height: '100%', resizeMode: 'cover' },
  removePhotoBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },

  confirmButtonsRow: { flexDirection: 'row', gap: 10 },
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

  lightboxBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  lightboxCloseBtn: {
    position: 'absolute',
    top: 48,
    right: 22,
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.18)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  lightboxImage: { width: '100%', height: '75%', resizeMode: 'contain' },
});