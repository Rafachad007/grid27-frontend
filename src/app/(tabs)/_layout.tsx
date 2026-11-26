import { Tabs } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useCart } from '../../context/CartContext';
import { useFavorites } from '../../context/FavoritesContext';
import { usePreferences } from '../../context/PreferencesContext';

export default function TabLayout() {
  const { totalItems } = useCart();
  const { totalFavoritos } = useFavorites();
  const { colors, isDark, t } = usePreferences();

  const badgeStyle = {
    backgroundColor: colors.btnBg,
    color: colors.btnText,
    fontSize: 10,
    fontWeight: '800' as const,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.card,
    minWidth: 18,
    height: 18,
    lineHeight: 15,
  };

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.text,
          tabBarInactiveTintColor: colors.subtext,
          tabBarLabelStyle: {
            fontSize: 10,
            fontWeight: '700',
            letterSpacing: 0.2,
          },
          tabBarStyle: {
            backgroundColor: colors.card,
            borderTopWidth: 1,
            borderTopColor: colors.border,
            height: 64,
            paddingTop: 6,
            paddingBottom: 8,
            elevation: 0,
            shadowOpacity: 0,
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: t.tabHome,
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? 'home' : 'home-outline'} size={21} color={color} />
            ),
          }}
        />

        <Tabs.Screen
          name="buscar"
          options={{
            title: t.tabSearch,
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? 'search' : 'search-outline'} size={21} color={color} />
            ),
          }}
        />

        <Tabs.Screen
          name="favoritos"
          options={{
            title: t.tabFavorites,
            tabBarBadge: totalFavoritos > 0 ? totalFavoritos : undefined,
            tabBarBadgeStyle: badgeStyle,
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? 'heart' : 'heart-outline'} size={21} color={color} />
            ),
          }}
        />

        <Tabs.Screen
          name="carrito"
          options={{
            title: t.tabCart,
            tabBarBadge: totalItems > 0 ? totalItems : undefined,
            tabBarBadgeStyle: badgeStyle,
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? 'bag' : 'bag-outline'} size={21} color={color} />
            ),
          }}
        />

        <Tabs.Screen
          name="cuenta"
          options={{
            title: t.tabAccount,
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? 'person' : 'person-outline'} size={21} color={color} />
            ),
          }}
        />
      </Tabs>
    </>
  );
}