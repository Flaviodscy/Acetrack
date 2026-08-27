import React, { useState } from 'react';
import {
  BrainCircuit,
  TrendingUp,
  Dumbbell,
  Users,
  Share2,
  ChevronRight,
  Activity,
  Trophy,
  Zap
} from 'lucide-react';

const TennisDark = {
  bg: '#1e2b11',
  lime: '#cdea5f',
  surface: '#f8faf0',
  border: '#e2e8f0',
  textSub: '#64748b'
};

const SmartFeaturePreview = () => {
  const [activeTab, setActiveTab] = useState('analyst');

  const mockMatchData = {
    score: "6-4, 6-2",
    winner: "Flavio",
    momentum: [
      { point: 1, winner: 'p1', type: 'standard' },
      { point: 2, winner: 'p1', type: 'standard' },
      { point: 3, winner: 'p2', type: 'standard' },
      { point: 4, winner: 'p1', type: 'ace' },
      { point: 5, winner: 'p1', type: 'winner' },
      { point: 6, winner: 'p1', type: 'clutch' }, // Momentum shift
      { point: 7, winner: 'p2', type: 'standard' },
      { point: 8, winner: 'p1', type: 'winner' },
    ],
    insights: {
      psychology: "Flavio showed extreme resilience during Deuce points, winning 80% of high-pressure exchanges.",
      weakness: "Second serve consistency dipped in the mid-second set, allowing 3 break point opportunities.",
      prescription: "Drill: High-Toss Stability & Depth Control"
    }
  };

  return (
    <div className="min-h-screen p-4 md:p-8" style={{ backgroundColor: TennisDark.surface, color: TennisDark.bg, fontFamily: 'Inter, sans-serif' }}>
      <div className="max-w-md mx-auto bg-white rounded-[40px] shadow-2xl overflow-hidden border border-gray-200 relative">

        {/* Status Bar Mock */}
        <div className="px-6 py-3 flex justify-between items-center text-[10px] font-bold opacity-40">
          <span>9:41</span>
          <div className="flex space-x-1">
            <div className="w-3 h-3 rounded-full bg-black"></div>
            <div className="w-3 h-3 rounded-full bg-black"></div>
          </div>
        </div>

        {/* Header */}
        <div className="p-6 pb-4">
          <div className="flex justify-between items-start mb-6">
            <div>
              <h1 className="text-3xl font-black tracking-tighter">AceTrack <span style={{ color: TennisDark.lime }}>AI</span></h1>
              <p className="text-xs font-bold opacity-50 uppercase tracking-widest">Intelligence Layer Preview</p>
            </div>
            <div className="p-2 rounded-full bg-tennis-lime" style={{ backgroundColor: TennisDark.lime }}>
              <BrainCircuit size={20} color={TennisDark.bg} />
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex space-x-2 p-1 bg-gray-100 rounded-2xl">
            {['analyst', 'coach', 'story', 'match'].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex-1 py-2 text-[10px] font-black uppercase tracking-wider rounded-xl transition-all ${
                  activeTab === tab
                    ? 'bg-white shadow-sm text-black'
                    : 'text-gray-400 hover:text-gray-600'
                }`}
              >
                {tab === 'analyst' ? 'Analyst' : tab === 'coach' ? 'Coach' : tab === 'story' ? 'Story' : 'Match'}
              </button>
            ))}
          </div>
        </div>

        {/* Content Area */}
        <div className="p-6 pt-0 min-h-[500px]">

          {activeTab === 'analyst' && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="bg-tennis-dark text-white p-6 rounded-[32px] shadow-xl relative overflow-hidden" style={{ backgroundColor: TennisDark.bg }}>
                <div className="absolute top-0 right-0 p-4 opacity-20">
                  <Activity size={80} color="white" />
                </div>
                <div className="relative z-10">
                  <div className="flex items-center space-x-2 mb-2">
                    <TrendingUp size={16} color={TennisDark.lime} />
                    <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: TennisDark.lime }}>Momentum Analysis</span>
                  </div>
                  <h3 className="text-2xl font-black mb-4">Clutch Performance</h3>

                  {/* Momentum Graph Mock */}
                  <div className="flex items-end space-x-1 h-20 mb-4">
                    {mockMatchData.momentum.map((p, i) => (
                      <div
                        key={i}
                        className={`flex-1 rounded-t-sm transition-all ${p.winner === 'p1' ? 'bg-tennis-lime' : 'bg-gray-500'}`}
                        style={{
                          backgroundColor: p.winner === 'p1' ? TennisDark.lime : '#6b7280',
                          height: p.type === 'clutch' ? '100%' : p.type === 'winner' ? '80%' : '40%'
                        }}
                      />
                    ))}
                  </div>

                  <p className="text-sm font-medium leading-relaxed opacity-90">
                    {mockMatchData.insights.psychology}
                  </p>
                </div>
              </div>

              <div className="p-5 border border-gray-100 rounded-[32px] bg-gray-50">
                <h4 className="text-xs font-black uppercase tracking-widest opacity-40 mb-3">AI Insight</h4>
                <p className="text-sm font-bold leading-relaxed">
                  "Your composure at 30-30 was the turning point. You've developed a 'wall' mentality in the second set."
                </p>
              </div>
            </div>
          )}

          {activeTab === 'coach' && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="p-6 rounded-[32px] border-2 border-tennis-lime bg-white relative overflow-hidden">
                <div className="absolute -top-4 -right-4 w-20 h-20 bg-tennis-lime/10 rounded-full blur-2xl"></div>
                <div className="flex items-center space-x-3 mb-4">
                  <div className="p-2 bg-tennis-dark rounded-lg text-white">
                    <Dumbbell size={20} />
                  </div>
                  <h3 className="text-xl font-black tracking-tight">Prescribed Drill</h3>
                </div>

                <div className="mb-6">
                  <span className="status-pill bg-red-100 text-red-800 text-[10px] font-black px-2 py-1 rounded-full uppercase mb-2 inline-block">Weakness Detected</span>
                  <p className="text-sm font-bold opacity-70">{mockMatchData.insights.weakness}</p>
                </div>

                <div className="bg-tennis-surface p-4 rounded-2xl border border-gray-100 mb-6">
                  <h4 className="text-xs font-black uppercase mb-1 opacity-40">The Solution</h4>
                  <p className="text-lg font-black" style={{ color: TennisDark.bg }}>{mockMatchData.insights.prescription}</p>
                </div>

                <button className="w-full py-4 bg-tennis-dark text-white rounded-2xl font-black text-xs uppercase tracking-widest flex items-center justify-center space-x-2" style={{ backgroundColor: TennisDark.bg }}>
                  <span>Start Training Session</span>
                  <ChevronRight size={16} color={TennisDark.lime} />
                </button>
              </div>
            </div>
          )}

          {activeTab === 'story' && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="p-6 rounded-[32px] bg-white border border-gray-200 shadow-sm">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center space-x-2">
                    <Share2 size={18} color={TennisDark.bg} />
                    <h3 className="font-black text-lg">Social Recap</h3>
                  </div>
                  <Zap size={18} color="#eab308" fill="#eab308" />
                </div>

                <div className="aspect-square bg-tennis-dark rounded-3xl mb-6 relative overflow-hidden flex items-center justify-center p-8 text-center" style={{ backgroundColor: TennisDark.bg }}>
                  <div className="absolute inset-0 opacity-30 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')]"></div>
                  <div className="relative z-10">
                    <Trophy size={48} color={TennisDark.lime} className="mx-auto mb-4" />
                    <h4 className="text-white text-2xl font-black mb-2 leading-tight">CINEMATIC VICTORY</h4>
                    <p className="text-tennis-lime font-black text-4xl mb-2">{mockMatchData.score}</p>
                    <p className="text-white/60 text-xs font-bold uppercase tracking-widest">Flavio vs Opponent</p>
                  </div>
                </div>

                <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100">
                  <p className="text-sm italic font-medium leading-relaxed text-gray-600">
                    "Flavio dominated the baseline from the first serve, breaking the opponent's spirit in a clinical second set. A masterclass in depth and precision."
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'match' && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="p-6 rounded-[32px] bg-white border border-gray-200">
                <div className="flex items-center space-x-3 mb-6">
                  <Users size={20} color={TennisDark.bg} />
                  <h3 className="font-black text-lg">Smart Matchmaking</h3>
                </div>

                <div className="space-y-4">
                  {[
                    { name: 'Alex Chen', rating: '4.2', match: '98%', distance: '1.2km' },
                    { name: 'Sarah Jenkins', rating: '3.9', match: '85%', distance: '3.5km' },
                  ].map((player, i) => (
                    <div key={i} className="flex items-center justify-between p-4 rounded-2xl bg-tennis-surface border border-gray-100">
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center font-black text-xs">
                          {player.name[0]}
                        </div>
                        <div>
                          <h4 className="text-sm font-black">{player.name}</h4>
                          <p className="text-[10px] font-bold opacity-50">Rating: {player.rating} · {player.distance}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-black text-tennis-dark bg-tennis-lime px-2 py-1 rounded-full">
                          {player.match} Match
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <button className="w-full mt-6 py-4 bg-tennis-dark text-white rounded-2xl font-black text-xs uppercase tracking-widest" style={{ backgroundColor: TennisDark.bg }}>
                  Find More Opponents
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SmartFeaturePreview;
