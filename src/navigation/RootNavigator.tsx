import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Home, MapPin, Users, Play, User, Watch, Sparkles, BrainCircuit, Trophy, BarChart3 } from "lucide-react-native";

import HomeScreen from "../screens/HomeScreen";
import CourtFinderScreen from "../screens/CourtFinderScreen";
import UserMapScreen from "../screens/UserMapScreen";
import LiveMatchScreen from "../screens/LiveMatchScreen";
import ProfileScreen from "../screens/ProfileScreen";
import WatchWorkoutScreen from "../screens/WatchWorkoutScreen";
import MatchPosterScreen from "../screens/MatchPosterScreen";
import AiCoachScreen from "../screens/AiCoachScreen";
import LadderRankingsScreen from "../screens/LadderRankingsScreen";
import MatchAnalyticsScreen from "../screens/MatchAnalyticsScreen";
import AiInsightsScreen from "../screens/AiInsightsScreen";

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function TabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#1e2b11",
        tabBarInactiveTintColor: "#8e9889",
        tabBarStyle: {
          backgroundColor: "#ffffff",
          borderTopColor: "rgba(38, 54, 31, 0.08)",
          height: 66,
          paddingBottom: 10,
          paddingTop: 8,
        },
        tabBarLabelStyle: {
          fontSize: 9.5,
          fontWeight: "800",
        },
      }}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          tabBarLabel: "Home",
          tabBarIcon: ({ color, size }) => <Home color={color} size={19} />,
        }}
      />
      <Tab.Screen
        name="Live"
        component={LiveMatchScreen}
        options={{
          tabBarLabel: "Score",
          tabBarIcon: ({ color, size }) => <Play color={color} size={19} />,
        }}
      />
      <Tab.Screen
        name="Ladder"
        component={LadderRankingsScreen}
        options={{
          tabBarLabel: "Ladder",
          tabBarIcon: ({ color, size }) => <Trophy color={color} size={19} />,
        }}
      />
      <Tab.Screen
        name="Stats"
        component={MatchAnalyticsScreen}
        options={{
          tabBarLabel: "Stats",
          tabBarIcon: ({ color, size }) => <BarChart3 color={color} size={19} />,
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          tabBarLabel: "Profile",
          tabBarIcon: ({ color, size }) => <User color={color} size={19} />,
        }}
      />
    </Tab.Navigator>
  );
}

export default function RootNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Main" component={TabNavigator} />
      <Stack.Screen name="AiInsights" component={AiInsightsScreen} />
      <Stack.Screen name="Coach" component={AiCoachScreen} />
      <Stack.Screen name="Poster" component={MatchPosterScreen} />
      <Stack.Screen name="Watch" component={WatchWorkoutScreen} />
      <Stack.Screen name="Courts" component={CourtFinderScreen} />
    </Stack.Navigator>
  );
}



