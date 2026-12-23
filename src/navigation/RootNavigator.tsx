import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { NavigationContainer, DefaultTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import { mediaById } from "@/data/media";
import { MediaDetailScreen } from "@/screens/MediaDetailScreen";
import { MediaListScreen } from "@/screens/MediaListScreen";
import { PlaygroundScreen } from "@/screens/PlaygroundScreen";
import { SettingsDetailScreen } from "@/screens/SettingsDetailScreen";
import { SettingsScreen } from "@/screens/SettingsScreen";
import { StackDemoScreen } from "@/screens/StackDemoScreen";
import { colors } from "@/theme";

import { FloatingTabBar } from "./FloatingTabBar";
import type {
  HomeStackParamList,
  PlaygroundStackParamList,
  RootTabParamList,
  SettingsStackParamList,
} from "./types";

const HomeStack = createNativeStackNavigator<HomeStackParamList>();
const PlaygroundStack = createNativeStackNavigator<PlaygroundStackParamList>();
const SettingsStack = createNativeStackNavigator<SettingsStackParamList>();
const Tabs = createBottomTabNavigator<RootTabParamList>();

const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: colors.background,
    card: colors.card,
    text: colors.text,
    border: colors.line,
    primary: colors.accent,
    notification: colors.accent,
  },
};

const stackScreenOptions = {
  headerShadowVisible: false,
  headerStyle: { backgroundColor: colors.background },
  headerTintColor: colors.text,
  headerTitleStyle: { fontWeight: "600" as const },
  contentStyle: { backgroundColor: colors.background },
};

function HomeNavigator() {
  return (
    <HomeStack.Navigator screenOptions={stackScreenOptions}>
      <HomeStack.Screen
        name="MediaList"
        component={MediaListScreen}
        options={{ headerShown: false }}
      />
      <HomeStack.Screen
        name="MediaDetail"
        component={MediaDetailScreen}
        options={({ route }) => ({
          title: mediaById(route.params.id)?.title ?? "详情",
        })}
      />
    </HomeStack.Navigator>
  );
}

function PlaygroundNavigator() {
  return (
    <PlaygroundStack.Navigator screenOptions={stackScreenOptions}>
      <PlaygroundStack.Screen
        name="Plaza"
        component={PlaygroundScreen}
        options={{ headerShown: false }}
      />
      <PlaygroundStack.Screen
        name="StackDemo"
        component={StackDemoScreen}
        options={{ title: "原生页面栈" }}
      />
    </PlaygroundStack.Navigator>
  );
}

function SettingsNavigator() {
  return (
    <SettingsStack.Navigator screenOptions={stackScreenOptions}>
      <SettingsStack.Screen
        name="SettingsHome"
        component={SettingsScreen}
        options={{ headerShown: false }}
      />
      <SettingsStack.Screen
        name="SettingsDetail"
        component={SettingsDetailScreen}
        options={({ route }) => ({ title: route.params.title })}
      />
    </SettingsStack.Navigator>
  );
}

export function RootNavigator() {
  return (
    <NavigationContainer theme={navigationTheme}>
      <Tabs.Navigator
        initialRouteName="Home"
        tabBar={(props) => <FloatingTabBar {...props} />}
        screenOptions={{ headerShown: false }}
      >
        <Tabs.Screen name="Home" component={HomeNavigator} options={{ title: "首页" }} />
        <Tabs.Screen
          name="Playground"
          component={PlaygroundNavigator}
          options={{ title: "广场" }}
        />
        <Tabs.Screen name="Settings" component={SettingsNavigator} options={{ title: "设置" }} />
      </Tabs.Navigator>
    </NavigationContainer>
  );
}
