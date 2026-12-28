import React from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, CartesianGrid
} from 'recharts';
import { BarChart3, Download, Info } from 'lucide-react';

// Explicitly labeled illustrative sample data (not live user telemetry)
const SAMPLE_DAILY_ACTIVITY = [
  { day: 'Mon', designs: 18, recolours: 42 },
  { day: 'Tue', designs: 25, recolours: 38 },
  { day: 'Wed', designs: 32, recolours: 35 },
  { day: 'Thu', designs: 28, recolours: 40 },
  { day: 'Fri', designs: 44, recolours: 36 },
  { day: 'Sat', designs: 52, recolours: 34 },
  { day: 'Sun', designs: 38, recolours: 37 },
];

const SAMPLE_MOTIF_DISTRIBUTION = [
  { name: 'Lotus (Kamala)', value: 34, color: '#C9A24B' },
  { name: 'Temple Teeth (Mokkulu)', value: 26, color: '#6B1A2F' },
  { name: 'Peacock (Mayil)', value: 18, color: '#1F4FBF' },
  { name: 'Mango (Kalka)', value: 12, color: '#1F6B45' },
  { name: 'Elephant (Gaja)', value: 10, color: '#5B2A86' },
];

export const EvaluationDashboard: React.FC = () => {
  const exportSampleCsv = () => {
    const headers = 'Day,Sample Designs,Sample Colour Edits\n';
    const rows = SAMPLE_DAILY_ACTIVITY.map((m) => `${m.day},${m.designs},${m.recolours}`).join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sample-handloom-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[#E4D3B0]">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#4A1020] flex items-center gap-3">
            <BarChart3 className="w-7 h-7 sm:w-8 sm:h-8 text-[#C9A24B] shrink-0" />
            <span>Analytics Overview</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#7A6656] mt-1">
            Visual preview of studio activity and traditional motif distribution.
          </p>
        </div>

        <button
          type="button"
          onClick={exportSampleCsv}
          className="self-start sm:self-auto px-4 py-2 rounded-xl bg-[#4A1020] text-[#E3C77E] hover:bg-[#551325] text-xs font-bold flex items-center gap-2 shadow cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Export Sample CSV</span>
        </button>
      </div>

      {/* Prominent Honest Notice */}
      <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs flex items-start gap-3">
        <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Simulated / Sample Evaluation Data:</strong> The charts and counts below are illustrative sample figures for previewing the analytics layout. They are not live telemetry, benchmarked latency claims, or results from real participant trials.
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#F5EBDD] p-4 rounded-2xl border border-[#E4D3B0] shadow-sm">
          <p className="text-[11px] font-bold text-[#7A6656] uppercase">Sample Weekly Designs</p>
          <p className="font-serif text-3xl font-bold text-[#4A1020] mt-1">237</p>
          <p className="text-[11px] text-[#7A6656] mt-1">Simulated dataset</p>
        </div>

        <div className="bg-[#F5EBDD] p-4 rounded-2xl border border-[#E4D3B0] shadow-sm">
          <p className="text-[11px] font-bold text-[#7A6656] uppercase">Sample Colour Edits</p>
          <p className="font-serif text-3xl font-bold text-[#4A1020] mt-1">262</p>
          <p className="text-[11px] text-[#7A6656] mt-1">Simulated dataset</p>
        </div>

        <div className="bg-[#F5EBDD] p-4 rounded-2xl border border-[#E4D3B0] shadow-sm">
          <p className="text-[11px] font-bold text-[#7A6656] uppercase">Top Motif (Sample)</p>
          <p className="font-serif text-2xl font-bold text-[#4A1020] mt-1">Lotus</p>
          <p className="text-[11px] text-[#7A6656] mt-1">34% share (illustrative)</p>
        </div>

        <div className="bg-[#F5EBDD] p-4 rounded-2xl border border-[#E4D3B0] shadow-sm">
          <p className="text-[11px] font-bold text-[#7A6656] uppercase">Live User Trials</p>
          <p className="font-serif text-2xl font-bold text-[#4A1020] mt-1">Not recorded</p>
          <p className="text-[11px] text-[#7A6656] mt-1">No live SUS survey stored</p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#F5EBDD] p-5 rounded-2xl border border-[#E4D3B0] shadow-sm min-w-0">
          <h2 className="font-serif text-base font-bold text-[#4A1020] mb-1">
            Sample Designs vs. Colour Edits
          </h2>
          <p className="text-xs text-[#7A6656] mb-4">Illustrative 7-day volume distribution.</p>

          <div className="h-[280px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={SAMPLE_DAILY_ACTIVITY}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4D3B0" opacity={0.6} />
                <XAxis dataKey="day" stroke="#7A6656" fontSize={12} />
                <YAxis stroke="#7A6656" fontSize={12} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#FAF5EE', borderColor: '#C9A24B', borderRadius: 8, color: '#2B1A14' }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="designs" name="Sample Designs" fill="#6B1A2F" radius={[4, 4, 0, 0]} />
                <Bar dataKey="recolours" name="Sample Colour Edits" fill="#C9A24B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[#F5EBDD] p-5 rounded-2xl border border-[#E4D3B0] shadow-sm min-w-0">
          <h2 className="font-serif text-base font-bold text-[#4A1020] mb-1">
            Sample Motif Usage Distribution
          </h2>
          <p className="text-xs text-[#7A6656] mb-4">Illustrative breakdown of motif categories.</p>

          <div className="h-[280px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={SAMPLE_MOTIF_DISTRIBUTION}
                  cx="50%"
                  cy="45%"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={3}
                  dataKey="value"
                  nameKey="name"
                >
                  {SAMPLE_MOTIF_DISTRIBUTION.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => [`${value ?? 0}%`, 'Sample Share']}
                  contentStyle={{ backgroundColor: '#FAF5EE', borderColor: '#C9A24B', borderRadius: 8, color: '#2B1A14' }}
                />
                <Legend
                  verticalAlign="bottom"
                  height={48}
                  wrapperStyle={{ fontSize: 11 }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
