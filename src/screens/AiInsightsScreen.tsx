import React, { useState, useEffect } from "react";
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  BrainCircuit, TrendingUp, Dumbbell, Users,
  Share2, ChevronRight, Activity, Trophy, Zap
} from "lucide-react-native";
import { usePlayerProfile } from "../context/ProfileContext";
import { getMatchInsights } from "../lib/nvidiaAi";

const TennisDark = {
  bg: "#1e2b11",
  lime: "#cdea5f",
  surface: "#f8faf0",
  border: "#e2e8f0",
  textSub: "#64748b"
};

export default function AiInsightsScreen({ navigation }: any) {
  const { profile } = usePlayerProfile();
  const [activeTab, setActiveTab] = useState("analyst");
  const [loading, setLoading] = useState(false);
  const [insights, setInsights] = useState<any>(null);

  const fetchAiInsights = async () => {
    setLoading(true);
    try {
      const mockMatchData = {
        score: "6-4, 6-2",
        opponent: "Alex Chen",
      };

      const result = await getMatchInsights(mockMatchData, profile);
      if (result) {
        setInsights(result);
      } else {
        Alert.alert("AI Error", "Could not synthesize insights. Please try again.");
      }
    } catch (error) {
      console.warn("AI Insight Error:", error);
      Alert.alert("AI Error", "Failed to connect to the Intelligence Layer.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAiInsights();
  }, []);

  return (
    <SafeAreaView className="flex-1 bg-tennis-surface">
      <ScrollView className="p-5" showsVerticalScrollIndicator={false}>
        <View className="flex-row justify-between items-center mb-6">
          <View>
            <Text className="text-3xl font-black tracking-tighter text-tennis-dark">
              AceTrack <Text style={{ color: TennisDark.lime }}>AI</Text>
            </Text>
            <Text className="text-xs font-bold text-tennis-sub uppercase tracking-widest">Intelligence Layer</Text>
          </View>
          <View className="p-2 rounded-full bg-tennis-lime">
            <BrainCircuit size={24} color={TennisDark.bg} />
          </View>
        </View>

        <View className="flex-row space-x-2 p-1 bg-white rounded-2xl border border-tennis-border mb-6">
          {["analyst", "coach", "story", "match"].map((tab) => (
            <TouchableOpacity
              key={tab}
              onPress={() => setActiveTab(tab)}
              className={`flex-1 py-2 rounded-xl ${
                activeTab === tab ? "bg-tennis-dark shadow-sm" : "bg-transparent"
              }`}
            >
              <Text
                className={`text-[10px] font-black uppercase tracking-wider text-center ${
                  activeTab === tab ? "text-tennis-lime" : "text-tennis-sub"
                }`}
              >
                {tab === "analyst" ? "Analyst" : tab === "coach" ? "Coach" : tab === "story" ? "Story" : "Match"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {loading ? (
          <View className="flex-1 items-center justify-center py-20">
            <ActivityIndicator size="large" color={TennisDark.bg} />
            <Text className="mt-4 text-tennis-sub font-bold text-xs uppercase tracking-widest">Synthesizing Intelligence...</Text>
          </View>
        ) : insights ? (
          <>
            {activeTab === "analyst" && (
              <View className="space-y-6">
                <View className="p-6 rounded-[32px] bg-tennis-dark shadow-xl relative overflow-hidden">
                  <View className="absolute top-0 right-0 p-4 opacity-20">
                    <Activity size={80} color="white" />
                  </View>
                  <View className="relative z-10">
                    <View className="flex-row items-center space-x-2 mb-2">
                      <TrendingUp size={16} color={TennisDark.lime} />
                      <Text style={{ color: TennisDark.lime }} className="text-[10px] font-black uppercase tracking-widest">Momentum Analysis</Text>
                    </View>
                    <Text className="text-2xl font-black text-white mb-4">Mental Edge</Text>
                    <Text className="text-sm font-medium text-white/90 leading-relaxed">
                      {insights.momentum}
                    </Text>
                  </View>
                </View>

                <View className="p-5 border border-tennis-border rounded-[32px] bg-white">
                  <Text className="text-xs font-black text-tennis-sub uppercase tracking-widest mb-3">AI Insight</Text>
                  <Text className="text-sm font-bold text-tennis-dark leading-relaxed">
                    {insights.psychology}
                  </Text>
                </View>
              </View>
            )}

            {activeTab === "coach" && (
              <View className="space-y-6">
                <View className="p-6 rounded-[32px] border-2 border-tennis-lime bg-white relative">
                  <View className="flex-row items-center space-x-3 mb-4">
                    <View className="p-2 bg-tennis-dark rounded-lg">
                      <Dumbbell size={20} color="white" />
                    </View>
                    <Text className="text-xl font-black tracking-tight text-tennis-dark">Prescribed Drill</Text>
                  </View>

                  <View className="mb-6">
                    <View className="bg-red-100 px-2 py-0.5 rounded-full w-fit mb-2">
                      <Text className="text-red-800 text-[10px] font-black uppercase">Weakness Detected</Text>
                    </View>
                    <Text className="text-sm font-bold text-tennis-sub opacity-70">{insights.weakness}</Text>
                  </View>

                  <View className="bg-tennis-surface p-4 rounded-2xl border border-tennis-border mb-6">
                    <Text className="text-xs font-black text-tennis-sub uppercase mb-1 opacity-40">The Solution</Text>
                    <Text className="text-lg font-black text-tennis-dark">{insights.prescription}</Text>
                  </View>

                  <TouchableOpacity
                    className="w-full py-4 bg-tennis-dark rounded-2xl flex-row items-center justify-center space-x-2"
                    onPress={() => {}}
                  >
                    <Text className="text-tennis-lime font-black text-xs uppercase tracking-widest">Start Training Session</Text>
                    <ChevronRight size={16} color={TennisDark.lime} />
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {activeTab === "story" && (
              <View className="space-y-6">
                <View className="p-6 rounded-[32px] bg-white border border-tennis-border shadow-sm">
                  <View className="flex-row justify-between items-center mb-6">
                    <View className="flex-row items-center space-x-2">
                      <Share2 size={18} color={TennisDark.bg} />
                      <Text className="font-black text-lg text-tennis-dark">Social Recap</Text>
                    </View>
                    <Zap size={18} color="#eab308" fill="#eab308" />
                  </View>

                  <View className="aspect-square bg-tennis-dark rounded-3xl mb-6 items-center justify-center p-8 text-center">
                    <Trophy size={48} color={TennisDark.lime} className="mb-4" />
                    <Text className="text-white text-2xl font-black mb-2">CINEMATIC VICTORY</Text>
                    <Text className="text-tennis-lime font-black text-4xl mb-2">6-4, 6-2</Text>
                    <Text className="text-white/60 text-xs font-bold uppercase tracking-widest">{profile.name} vs Opponent</Text>
                  </View>

                  <View className="bg-tennis-surface p-4 rounded-2xl border border-tennis-border">
                    <Text className="text-sm italic font-medium leading-relaxed text-tennis-sub">
                      {insights.recap}
                    </Text>
                  </View>
                </View>
              </View>
            )}

            {activeTab === "match" && (
              <View className="space-y-6">
                <View className="p-6 rounded-[32px] bg-white border border-tennis-border">
                  <View className="flex-row items-center space-x-3 mb-6">
                    <Users size={20} color={TennisDark.bg} />
                    <Text className="font-black text-lg text-tennis-dark">Smart Matchmaking</Text>
                  </View>

                  <View className="space-y-4">
                    {[
                      { name: "Alex Chen", rating: "4.2", match: "98%", distance: "1.2km" },
                      { name: "Sarah Jenkins", rating: "3.9", match: "85%", distance: "3.5km" },
                    ].map((player, i) => (
                      <View key={i} className="flex-row items-center justify-between p-4 rounded-2xl bg-tennis-surface border border-tennis-border">
                        <View className="flex-row items-center space-x-3">
                          <View className="w-10 h-10 rounded-full bg-gray-200 items-center justify-center">
                            <Text className="font-black text-xs">{player.name[0]}</Text>
                          </View>
                          <View>
                            <Text className="text-sm font-black text-tennis-dark">{player.name}</Text>
                            <Text className="text-[10px] font-bold text-tennis-sub opacity-50">Rating: {player.rating} · {player.distance}</Text>
                          </View>
                        </View>
                        <View className="bg-tennis-lime px-2 py-1 rounded-full">
                          <Text className="text-xs font-black text-tennis-dark">{player.match} Match</Text>
                        </View>
                      </View>
                    ))}
                  </View>

                  <TouchableOpacity
                    className="w-full mt-6 py-4 bg-tennis-dark rounded-2xl items-center justify-center"
                    onPress={() => {}}
                  >
                    <Text className="text-white font-black text-xs uppercase tracking-widest">Find More Opponents</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </>
        ) : (
          <View className="flex-1 items-center justify-center py-20">
            <Text className="text-tennis-sub font-bold text-sm">No insights available. Play a match first!</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
