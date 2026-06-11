import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Zap, Thermometer, Flame, Cable, Gauge, Beaker,
  RotateCcw, Wind, ShieldAlert, Activity, Timer, Weight
} from 'lucide-react';

// ─── MATERIAIS UNIFICADOS ────────────────────────────────────────────────────
// resistivity em µΩ·m (= Ω·mm²/m), density em g/cm³, heatCapacity em J/(g·K)
const MATERIALS = {
  kanthalA1:  { label: 'Kanthal A1',      resistivity: 1.45,  tcr: 0.00014, density: 7.10, heatCapacity: 0.46, emissivity: 0.72, maxTemp: 1400, tc: false, color: '#f97316' },
  kanthalD:   { label: 'Kanthal D',       resistivity: 1.35,  tcr: 0.00015, density: 7.10, heatCapacity: 0.46, emissivity: 0.72, maxTemp: 1300, tc: false, color: '#fb923c' },
  nichrome80: { label: 'Nichrome N80',    resistivity: 1.10,  tcr: 0.00004, density: 8.30, heatCapacity: 0.44, emissivity: 0.65, maxTemp: 1200, tc: false, color: '#a78bfa' },
  nichrome60: { label: 'Nichrome N60',    resistivity: 1.11,  tcr: 0.00015, density: 8.40, heatCapacity: 0.44, emissivity: 0.65, maxTemp: 1150, tc: false, color: '#c084fc' },
  ss316L:     { label: 'SS 316L',         resistivity: 0.75,  tcr: 0.00092, density: 8.00, heatCapacity: 0.50, emissivity: 0.59, maxTemp: 925,  tc: true,  color: '#67e8f9' },
  ss304:      { label: 'SS 304',          resistivity: 0.72,  tcr: 0.00105, density: 7.93, heatCapacity: 0.50, emissivity: 0.59, maxTemp: 870,  tc: true,  color: '#38bdf8' },
  nickel200:  { label: 'Nickel Ni200',    resistivity: 0.096, tcr: 0.006,   density: 8.90, heatCapacity: 0.46, emissivity: 0.45, maxTemp: 350,  tc: true,  color: '#4ade80' },
  titanium:   { label: 'Titânio Ti',      resistivity: 0.56,  tcr: 0.0038,  density: 4.50, heatCapacity: 0.52, emissivity: 0.35, maxTemp: 600,  tc: true,  color: '#2dd4bf' },
  tungsten:   { label: 'Tungstênio W',    resistivity: 0.056, tcr: 0.0045,  density: 19.3, heatCapacity: 0.13, emissivity: 0.40, maxTemp: 2000, tc: false, color: '#e2e8f0' },
  custom:     { label: 'Personalizado',   resistivity: null,  tcr: 0,       density: 8.00, heatCapacity: 0.46, emissivity: 0.65, maxTemp: 1000, tc: false, color: '#f472b6' },
};

// ─── AWG ─────────────────────────────────────────────────────────────────────
const AWG_TABLE = {
  18:{diameter:1.024}, 19:{diameter:0.912}, 20:{diameter:0.812}, 21:{diameter:0.723},
  22:{diameter:0.644}, 23:{diameter:0.573}, 24:{diameter:0.511}, 25:{diameter:0.455},
  26:{diameter:0.405}, 27:{diameter:0.361}, 28:{diameter:0.321}, 29:{diameter:0.286},
  30:{diameter:0.255}, 31:{diameter:0.227}, 32:{diameter:0.202}, 33:{diameter:0.180},
  34:{diameter:0.160}, 35:{diameter:0.143}, 36:{diameter:0.127}, 37:{diameter:0.113},
  38:{diameter:0.101},
};

const WIRE_PROFILES = {
  round1: { label: 'Round — Simples',       strands: 1 },
  round2: { label: 'Round — Paralelo 2 fios', strands: 2 },
  round3: { label: 'Round — Triplo 3 fios',  strands: 3 },
  round4: { label: 'Round — Quad 4 fios',    strands: 4 },
};

const DECK_CONFIGS = {
  single: { label: 'Single (1 coil)', count: 1 },
  dual:   { label: 'Dual (2 coils)',  count: 2 },
  triple: { label: 'Triple (3 coils)',count: 3 },
  quad:   { label: 'Quad (4 coils)', count: 4 },
};

const STEFAN_BOLTZMANN = 5.67e-8;

// ─── Helpers ──────────────────────────────────────────────────────────────────
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

function fmt(n, digits = 2) {
  if (!Number.isFinite(n)) return '—';
  return Number(n).toLocaleString('pt-BR', {
    minimumFractionDigits: digits, maximumFractionDigits: digits
  });
}

function eng(value, unit = '', digits = 2) {
  if (!Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  const prefixes = [
    { limit: 1e12, s: 'T' }, { limit: 1e9, s: 'G' }, { limit: 1e6, s: 'M' },
    { limit: 1e3,  s: 'k' }, { limit: 1,   s: '' },  { limit: 1e-3, s: 'm' },
    { limit: 1e-6, s: 'µ' }, { limit: 1e-9, s: 'n' },
  ];
  for (const p of prefixes) {
    if (abs >= p.limit)
      return `${(value / p.limit).toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits })} ${p.s}${unit}`;
  }
  return `${value.toExponential(2)} ${unit}`;
}

// ─── SIMULAÇÃO UNIFICADA ──────────────────────────────────────────────────────
function runSimulation({
  wireType, wireProfile, deckConfig, awg,
  innerDiamMm, targetResistance, tailLeadMm,
  customDiam, customRhoPerM,
  voltage, ambientTemp, airflow,
}) {
  const mat  = MATERIALS[wireType];
  const wp   = WIRE_PROFILES[wireProfile];
  const deck = DECK_CONFIGS[deckConfig];

  // ── Geometria do fio ──
  const wireDiamMm  = wireType === 'custom' ? (customDiam || 0.5) : (AWG_TABLE[awg]?.diameter ?? 0.5);
  const wireAreaMm2 = Math.PI * (wireDiamMm / 2) ** 2;

  // ── Resistividade → Ω/m por strand ──
  const rho = wireType === 'custom'
    ? (customRhoPerM || 1.0) * wireAreaMm2   // converte Ω/m → µΩ·m·mm²
    : mat.resistivity;                        // já em µΩ·m (= Ω·mm²/m)

  const rPerMeterStrand = rho / wireAreaMm2;         // Ω/m (1 strand)
  const rPerMeter       = rPerMeterStrand / wp.strands; // Ω/m (cabo completo)

  // ── Resistência alvo por coil ──
  const rPerCoilTarget = targetResistance * deck.count;

  // ── Comprimento ──
  const tailM        = tailLeadMm / 1000;
  const activeLength = rPerCoilTarget / rPerMeter;   // m
  const wireLength   = activeLength + tailM;          // m total por coil

  // ── Voltas ──
  const turnPerimMm  = Math.PI * (innerDiamMm + wireDiamMm);
  const wrapsExact   = (activeLength * 1000) / turnPerimMm;
  const wrapsFull    = Math.round(wrapsExact);
  const wrapsHalfUp  = Math.ceil(wrapsExact * 2) / 2;
  const wrapsHalfDown= Math.floor(wrapsExact * 2) / 2;

  // ── Resistência real (voltas inteiras) ──
  const rCoilFull = (wrapsFull * turnPerimMm / 1000) * rPerMeter;
  const rDeckFull = Math.max(rCoilFull / deck.count, 1e-6);

  // ── Elétrico ──
  const current   = voltage / rDeckFull;
  const power     = (voltage ** 2) / rDeckFull;
  const currentAt42 = 4.2 / rDeckFull;
  const powerAt42   = (4.2 ** 2) / rDeckFull;

  // ── Superfície da coil ──
  // Área lateral do toro: π × d_fio × (D_interno + d_fio) × wraps
  const coilSurfaceMm2 = Math.PI * wireDiamMm * (innerDiamMm + wireDiamMm) * wrapsFull;
  const coilSurfaceM2  = coilSurfaceMm2 / 1e6;

  // ── Massa térmica ──
  // Volume activo (só fio enrolado, sem tails)
  const wireLengthActiveM = wrapsFull * turnPerimMm / 1000;
  const wireVolumeMm3 = wireAreaMm2 * wireLengthActiveM * 1000;   // mm³
  const wireVolumeCm3 = wireVolumeMm3 / 1000;
  const massG         = mat.density * wireVolumeCm3;               // g
  const thermalMassJpK= massG * mat.heatCapacity;                  // J/K

  // ── Heat Flux ──
  const heatFluxWmm2 = coilSurfaceMm2 > 0 ? power / coilSurfaceMm2 : 0;
  const heatFluxWm2  = heatFluxWmm2 * 1e6;

  // ── Temperatura de equilíbrio (Newton-Raphson, convecção + radiação) ──
  const ambientK     = ambientTemp + 273.15;
  const hConv        = Math.max(0.5, airflow) * 10;  // W/(m²·K)
  let tempK          = ambientK + 500;
  for (let i = 0; i < 60; i++) {
    const qConv = hConv * coilSurfaceM2 * (tempK - ambientK);
    const qRad  = mat.emissivity * STEFAN_BOLTZMANN * coilSurfaceM2 * (tempK ** 4 - ambientK ** 4);
    const err   = qConv + qRad - power;
    const dq    = hConv * coilSurfaceM2 + 4 * mat.emissivity * STEFAN_BOLTZMANN * coilSurfaceM2 * tempK ** 3;
    const step  = err / dq;
    tempK -= step;
    if (Math.abs(step) < 0.001) break;
  }
  const equilibriumTemp = tempK - 273.15;
  const deltaT          = equilibriumTemp - ambientTemp;

  // ── Tempo de ramp-up (constante de tempo τ) ──
  const totalHeatTransfer = hConv * coilSurfaceM2 +
    4 * mat.emissivity * STEFAN_BOLTZMANN * coilSurfaceM2 * ambientK ** 3;
  const tau       = thermalMassJpK / Math.max(totalHeatTransfer, 1e-9); // s
  const rampMs    = tau * 1000;
  const ramp63pct = tau;   // s para 63% do ΔT
  const ramp90pct = tau * 2.303; // s para 90%

  // ── Segurança ──
  const overTemp   = equilibriumTemp > mat.maxTemp;
  const tempPct    = clamp((equilibriumTemp / mat.maxTemp) * 100, 0, 100);
  const heatLevel  = clamp(deltaT / 1200, 0, 1);

  return {
    // material
    mat,
    // geometria
    wireDiamMm, wireAreaMm2,
    turnPerimMm, wireLength,
    wrapsFull, wrapsExact, wrapsHalfUp, wrapsHalfDown,
    coilSurfaceMm2, coilSurfaceM2,
    // massa
    wireVolumeMm3, massG, thermalMassJpK,
    // elétrico
    rPerMeter, rPerCoilTarget, rCoilFull, rDeckFull,
    current, power, currentAt42, powerAt42,
    // térmico
    heatFluxWmm2, heatFluxWm2,
    equilibriumTemp, deltaT, tau, rampMs, ramp63pct, ramp90pct,
    // misc
    overTemp, tempPct, heatLevel,
  };
}

// ─── APP ──────────────────────────────────────────────────────────────────────
export default function App() {
  const [tab, setTab] = useState('builder');

  // inputs
  const [wireType,   setWireType]   = useState('kanthalA1');
  const [wireProfile,setWireProfile]= useState('round1');
  const [deckConfig, setDeckConfig] = useState('single');
  const [awg,        setAwg]        = useState(28);
  const [innerDiamMm,setInnerDiam]  = useState(3.0);
  const [targetR,    setTargetR]    = useState(0.5);
  const [tailLead,   setTailLead]   = useState(5);
  const [voltage,    setVoltage]    = useState(4.2);
  const [ambientTemp,setAmbient]    = useState(25);
  const [airflow,    setAirflow]    = useState(1);
  const [customDiam, setCustomDiam] = useState(0.5);
  const [customRho,  setCustomRho]  = useState(1.0);
  const [multiplier, setMultiplier] = useState(1);

  const isCustom = wireType === 'custom';

  const sim = useMemo(() => runSimulation({
    wireType, wireProfile, deckConfig, awg,
    innerDiamMm, targetResistance: targetR, tailLeadMm: tailLead,
    customDiam, customRhoPerM: customRho,
    voltage, ambientTemp, airflow,
  }), [wireType, wireProfile, deckConfig, awg, innerDiamMm, targetR,
       tailLead, customDiam, customRho, voltage, ambientTemp, airflow]);

  const report = `⚡ RELATÓRIO TÉCNICO — SIMULADOR TERMOELÉTRICO
═══════════════════════════════════════════════

🧪 MATERIAL
• Material:           ${MATERIALS[wireType].label}
• Resistividade:      ${isCustom ? '—' : MATERIALS[wireType].resistivity} µΩ·m
• TCR:                ${isCustom ? '—' : MATERIALS[wireType].tcr} /°C
• Densidade:          ${sim.mat.density} g/cm³
• Calor específico:   ${sim.mat.heatCapacity} J/(g·K)
• Emissividade:       ${sim.mat.emissivity}
• Temp. máx. do mat:  ${sim.mat.maxTemp} °C
• Modo TC:            ${sim.mat.tc ? '✅ Compatível' : '❌ VW only'}

📐 GEOMETRIA
• Perfil / deck:      ${WIRE_PROFILES[wireProfile].label} · ${DECK_CONFIGS[deckConfig].label}
• AWG / diâmetro:     ${awg} AWG — ⌀ ${fmt(sim.wireDiamMm, 3)} mm
• Diâmetro interno:   ${innerDiamMm} mm
• Terminais total:    ${tailLead} mm
• Resist. alvo deck:  ${targetR} Ω

🌀 BOBINA
• Resist./m cabo:     ${fmt(sim.rPerMeter, 4)} Ω/m
• Voltas (exato):     ${fmt(sim.wrapsExact, 2)}
• Voltas (inteiro):   ${sim.wrapsFull}
• Voltas (½ ↑):       ${sim.wrapsHalfUp}
• Voltas (½ ↓):       ${sim.wrapsHalfDown}
• Compr. fio/coil:    ${fmt(sim.wireLength * 1000, 1)} mm
• R por coil:         ${fmt(sim.rCoilFull, 4)} Ω
• R do deck:          ${fmt(sim.rDeckFull, 4)} Ω
• Área superficial:   ${fmt(sim.coilSurfaceMm2, 2)} mm²

⚖️ MASSA TÉRMICA
• Volume do fio:      ${fmt(sim.wireVolumeMm3, 2)} mm³
• Massa:              ${fmt(sim.massG * 1000, 2)} mg
• Capacidade térm.:   ${fmt(sim.thermalMassJpK, 4)} J/K

⚡ ELÉTRICO (@ ${voltage} V)
• Resistência deck:   ${fmt(sim.rDeckFull, 4)} Ω
• Corrente:           ${eng(sim.current, 'A')}
• Potência:           ${eng(sim.power, 'W')}
• Corrente @ 4,2V:    ${fmt(sim.currentAt42, 2)} A
• Potência @ 4,2V:    ${fmt(sim.powerAt42, 2)} W

🔥 TÉRMICO
• Tensão:             ${voltage} V · Ambiente: ${ambientTemp} °C · Fluxo ar: ${airflow}
• Heat Flux:          ${eng(sim.heatFluxWm2, 'W/m²')} (${eng(sim.heatFluxWmm2, 'W/mm²')})
• Temp. equilíbrio:   ${fmt(sim.equilibriumTemp, 1)} °C
• ΔT (acima ambient): ${fmt(sim.deltaT, 1)} °C
• τ (63% do ΔT):      ${fmt(sim.ramp63pct * 1000, 0)} ms
• 90% do ΔT em:       ${fmt(sim.ramp90pct * 1000, 0)} ms
• Temp. máx. mat.:    ${sim.mat.maxTemp} °C ${sim.overTemp ? '⚠️ EXCEDE LIMITE!' : '✅ OK'}

═══════════════════════════════════════════════
Gerado por: Lousa Cyberpunk de Resistência
`;

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,rgba(168,85,247,0.28),transparent_30%),linear-gradient(135deg,#04030a_0%,#0c0220_40%,#020204_100%)] text-white p-3 sm:p-6">
      <div className="mx-auto max-w-6xl space-y-4 sm:space-y-6">

        {/* Header */}
        <motion.header
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl sm:rounded-[2rem] border border-fuchsia-400/10 bg-white/10 backdrop-blur-2xl p-4 sm:p-8 shadow-[0_0_80px_rgba(168,85,247,0.18)]"
        >
          <div className="flex flex-col gap-4 sm:gap-8">
            <div className="flex justify-center">
              <CircuitLogo heat={sim.heatLevel} />
            </div>
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-fuchsia-400/20 bg-fuchsia-400/10 px-3 py-1 text-fuchsia-200 text-xs sm:text-sm">
                <Beaker size={14} /> simulador termoelétrico de elementos resistivos
              </div>
              <h1 className="mt-3 sm:mt-5 text-2xl sm:text-5xl font-black tracking-tight bg-gradient-to-r from-cyan-300 via-fuchsia-300 to-violet-400 text-transparent bg-clip-text">
                Lousa Cyberpunk de Resistência
              </h1>
              <div className="mt-4 sm:mt-6 grid grid-cols-2 sm:grid-cols-4 gap-2">
                <Stat label="⚡ R deck"      value={`${fmt(sim.rDeckFull, 4)} Ω`}           accent="text-cyan-300" />
                <Stat label="🔥 Potência"    value={eng(sim.power, 'W')}                     accent="text-orange-300" />
                <Stat label="📊 Heat Flux"   value={eng(sim.heatFluxWm2, 'W/m²')}           accent="text-amber-300" />
                <Stat label="🌡️ T equilíbrio" value={`${fmt(sim.equilibriumTemp, 1)} °C`}   accent={sim.overTemp ? 'text-red-400' : 'text-rose-300'} />
              </div>
            </div>
          </div>
        </motion.header>

        {/* Tabs + Precisão */}
        <div className="flex flex-wrap gap-3">
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-white/5 p-3">
            <span className="text-zinc-300 text-sm font-bold">🎯 Precisão:</span>
            {[0.001, 0.01, 0.1, 1, 10, 100].map((m) => (
              <button key={m} onClick={() => setMultiplier(m)}
                className={`px-3 py-2 rounded-xl text-sm font-bold transition-all border ${
                  multiplier === m
                    ? 'bg-fuchsia-500/30 border-fuchsia-400/40 text-fuchsia-100'
                    : 'bg-black/20 border-white/10 text-zinc-300 hover:bg-white/10'
                }`}>x{m}</button>
            ))}
          </div>
          <TabButton active={tab === 'builder'}  onClick={() => setTab('builder')}  icon={<RotateCcw size={16} />}>Coil Builder</TabButton>
          <TabButton active={tab === 'thermal'}  onClick={() => setTab('thermal')}  icon={<Flame size={16} />}>Simulação Térmica</TabButton>
          <TabButton active={tab === 'report'}   onClick={() => setTab('report')}   icon={<Beaker size={16} />}>Relatório</TabButton>
        </div>

        {/* ── ABA COIL BUILDER ──────────────────────────────────────────────── */}
        {tab === 'builder' && (
          <div className="space-y-4">
            <section className="grid gap-3 sm:gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">

              <FieldSelect
                title="🧪 Material"
                icon={<Cable size={16} />}
                value={wireType}
                onChange={(e) => setWireType(e.target.value)}
                options={Object.entries(MATERIALS).map(([k, v]) => ({ value: k, label: v.label }))}
                note={MATERIALS[wireType].tc
                  ? `✅ TC compatível · ρ ${MATERIALS[wireType].resistivity ?? '—'} µΩ·m · T máx ${MATERIALS[wireType].maxTemp}°C`
                  : `⚡ VW only · ρ ${MATERIALS[wireType].resistivity ?? '—'} µΩ·m · T máx ${MATERIALS[wireType].maxTemp}°C`}
                formula={`ε = ${MATERIALS[wireType].emissivity} · c = ${MATERIALS[wireType].heatCapacity} J/(g·K)`}
              />

              <FieldSelect
                title="🔀 Perfil do fio"
                icon={<Activity size={16} />}
                value={wireProfile}
                onChange={(e) => setWireProfile(e.target.value)}
                options={Object.entries(WIRE_PROFILES).map(([k, v]) => ({ value: k, label: v.label }))}
                note="Paralelo reduz resistência proporcionalmente ao nº de fios."
                formula={`R/m ÷ ${WIRE_PROFILES[wireProfile].strands} strand(s)`}
              />

              <FieldSelect
                title="🛠️ Configuração do deck"
                icon={<Gauge size={16} />}
                value={deckConfig}
                onChange={(e) => setDeckConfig(e.target.value)}
                options={Object.entries(DECK_CONFIGS).map(([k, v]) => ({ value: k, label: v.label }))}
                note="Coils em paralelo → R_deck = R_coil ÷ nº de coils."
                formula={`R_deck = R_coil ÷ ${DECK_CONFIGS[deckConfig].count}`}
              />

              {!isCustom ? (
                <FieldSelect
                  title="📐 AWG (bitola)"
                  icon={<Cable size={16} />}
                  value={awg}
                  onChange={(e) => setAwg(Number(e.target.value))}
                  options={Object.keys(AWG_TABLE).sort((a,b)=>b-a).map((g) => ({
                    value: g, label: `${g} AWG — ⌀ ${AWG_TABLE[g].diameter} mm`
                  }))}
                  note={`⌀ ${AWG_TABLE[awg]?.diameter ?? '—'} mm · Área ${fmt(sim.wireAreaMm2, 4)} mm²`}
                  formula="AWG → mm"
                />
              ) : (
                <FieldNumber
                  title="⌀ Diâmetro do fio (mm)"
                  value={customDiam} multiplier={multiplier} onChange={setCustomDiam}
                  step="0.01" min="0.01" icon={<Cable size={16} />}
                  note="Diâmetro do fio personalizado."
                  formula="⌀ em mm"
                />
              )}

              {isCustom && (
                <FieldNumber
                  title="🔢 Resistência/m (Ω/m)"
                  value={customRho} multiplier={multiplier} onChange={setCustomRho}
                  step="0.01" min="0.0001" icon={<Zap size={16} />}
                  note="Resistência do fio por metro (ver fabricante)."
                  formula="Ω/m"
                />
              )}

              <FieldNumber
                title="⭕ Diâmetro interno (mm)"
                value={innerDiamMm} multiplier={multiplier} onChange={setInnerDiam}
                step="0.5" min="0.5" icon={<RotateCcw size={16} />}
                note="Diâmetro do mandril / broca usado para enrolar."
                formula="⌀ interno"
              />

              <FieldNumber
                title="🎯 Resistência alvo deck (Ω)"
                value={targetR} multiplier={multiplier} onChange={setTargetR}
                step="0.01" min="0.01" icon={<Zap size={16} />}
                note="Resistência total desejada no deck."
                formula="R_alvo"
              />

              <FieldNumber
                title="📎 Tail lead total (mm)"
                value={tailLead} multiplier={multiplier} onChange={setTailLead}
                step="1" min="0" icon={<Cable size={16} />}
                note="Comprimento total das duas pontas (posts)."
                formula="2 × terminal"
              />

              <FieldNumber
                title="🔋 Tensão de operação (V)"
                value={voltage} multiplier={multiplier} onChange={setVoltage}
                step="0.1" min="0.1" icon={<Zap size={16} />}
                note="Tensão do mod regulado ou bateria."
                formula="P = V² / R"
              />

              <FieldNumber
                title="🌬️ Fluxo de ar (fator)"
                value={airflow} multiplier={multiplier} onChange={setAirflow}
                step="0.1" min="0.1" icon={<Wind size={16} />}
                note="1 = natural · 5 = muita ventilação."
                formula="h ≈ 10 × fluxo W/(m²·K)"
              />

              <FieldNumber
                title="🏠 Temperatura ambiente (°C)"
                value={ambientTemp} multiplier={multiplier} onChange={setAmbient}
                step="0.5" min="-20" icon={<Thermometer size={16} />}
                note="Temperatura do ambiente onde o dispositivo opera."
                formula="T_amb = base do ΔT"
              />
            </section>

            {/* Resultados */}
            <div className="rounded-xl sm:rounded-[2rem] border border-cyan-400/20 bg-white/5 backdrop-blur-2xl p-4 sm:p-6 shadow-[0_0_60px_rgba(34,211,238,0.1)]">
              <h2 className="text-lg sm:text-2xl font-black bg-gradient-to-r from-cyan-300 to-fuchsia-300 text-transparent bg-clip-text mb-4 sm:mb-6">
                🌀 Resultados da Bobina
              </h2>

              {sim.overTemp && (
                <div className="mb-4 rounded-2xl border border-red-500/50 bg-red-500/10 p-4 flex items-center gap-3">
                  <ShieldAlert size={20} className="text-red-400 shrink-0" />
                  <p className="text-red-300 text-sm font-bold">
                    ⚠️ Temperatura de equilíbrio ({fmt(sim.equilibriumTemp, 0)}°C) excede o limite do material ({sim.mat.maxTemp}°C)!
                  </p>
                </div>
              )}

              {/* Wraps */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                <ResultCard label="Voltas (exato)"  value={fmt(sim.wrapsExact, 2)} sub="calculado"   accent="text-cyan-300" />
                <ResultCard label="Arred. inteiro"  value={String(sim.wrapsFull)}  sub="full wraps"  accent="text-fuchsia-300" />
                <ResultCard label="Meia volta +"    value={String(sim.wrapsHalfUp)}sub="half wrap ↑" accent="text-violet-300" />
                <ResultCard label="Meia volta −"    value={String(sim.wrapsHalfDown)} sub="half wrap ↓" accent="text-indigo-300" />
              </div>

              {/* Elétrico */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                <ResultCard label="Compr. fio/coil" value={`${fmt(sim.wireLength * 1000, 1)} mm`} sub="total" accent="text-emerald-300" />
                <ResultCard label="R por coil"       value={`${fmt(sim.rCoilFull, 4)} Ω`}         sub="full wraps" accent="text-orange-300" />
                <ResultCard label="R do deck"         value={`${fmt(sim.rDeckFull, 4)} Ω`}         sub="todos coils" accent="text-rose-300" />
                <ResultCard label="Área superficial"  value={`${fmt(sim.coilSurfaceMm2, 1)} mm²`} sub="bobina" accent="text-amber-300" />
              </div>

              {/* Térmico */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                <ResultCard label="Massa do fio"      value={`${fmt(sim.massG * 1000, 2)} mg`}       sub="fio ativo" accent="text-teal-300" />
                <ResultCard label="Cap. térmica"      value={`${fmt(sim.thermalMassJpK, 4)} J/K`}   sub="thermal mass" accent="text-sky-300" />
                <ResultCard label="τ ramp (63%)"      value={`${fmt(sim.ramp63pct * 1000, 0)} ms`}  sub="constante de tempo" accent="text-lime-300" />
                <ResultCard label="90% ΔT em"         value={`${fmt(sim.ramp90pct * 1000, 0)} ms`}  sub="regime permanente" accent="text-yellow-300" />
              </div>

              {/* Mech stats */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-2xl border border-yellow-400/20 bg-yellow-400/5 p-4">
                  <p className="text-xs text-zinc-400 uppercase tracking-widest mb-1">⚡ @ {voltage} V (operação)</p>
                  <p className="text-2xl sm:text-3xl font-black text-yellow-300">{eng(sim.power, 'W')}</p>
                  <p className="text-xs text-zinc-400 mt-1">I = {eng(sim.current, 'A')}</p>
                </div>
                <div className="rounded-2xl border border-fuchsia-400/20 bg-fuchsia-400/5 p-4">
                  <p className="text-xs text-zinc-400 uppercase tracking-widest mb-1">🔥 @ 4,2V (mech mod)</p>
                  <p className="text-2xl sm:text-3xl font-black text-fuchsia-300">{fmt(sim.powerAt42, 2)} W</p>
                  <p className="text-xs text-zinc-400 mt-1">I = {fmt(sim.currentAt42, 2)} A</p>
                </div>
              </div>

              {/* Info bar */}
              <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-zinc-300 space-y-1">
                <p>🔩 <span className="text-cyan-200 font-bold">Fio:</span> {MATERIALS[wireType].label} · {WIRE_PROFILES[wireProfile].label} · ⌀ {fmt(sim.wireDiamMm, 3)} mm</p>
                <p>📐 <span className="text-cyan-200 font-bold">Resist./m cabo:</span> {fmt(sim.rPerMeter, 4)} Ω/m</p>
                <p>📊 <span className="text-cyan-200 font-bold">Heat Flux:</span> {eng(sim.heatFluxWm2, 'W/m²')} · {eng(sim.heatFluxWmm2, 'W/mm²')}</p>
                {MATERIALS[wireType].tc && <p className="text-emerald-300">✅ Modo TC compatível (Controle de Temperatura)</p>}
              </div>
            </div>
          </div>
        )}

        {/* ── ABA SIMULAÇÃO TÉRMICA ─────────────────────────────────────────── */}
        {tab === 'thermal' && (
          <div className="space-y-4">
            <section className="grid gap-4 sm:gap-6 grid-cols-1 lg:grid-cols-2">

              {/* Glow + medidor visual */}
              <div className="rounded-xl sm:rounded-[2rem] border border-orange-400/20 bg-white/5 backdrop-blur-2xl p-4 sm:p-6 shadow-[0_0_60px_rgba(249,115,22,0.12)]">
                <div className="flex items-center gap-2 text-orange-300 font-bold text-sm sm:text-lg mb-4">
                  <Flame size={16} /> Visualização Térmica
                </div>

                <div className="flex flex-col items-center gap-6">
                  <CoilGlow heat={sim.heatLevel} temp={sim.equilibriumTemp} />
                  <ThermalMeter temp={sim.equilibriumTemp} ambient={ambientTemp} maxTemp={sim.mat.maxTemp} />
                </div>
              </div>

              {/* Métricas térmicas detalhadas */}
              <div className="space-y-3">

                <div className="rounded-2xl border border-amber-400/20 bg-amber-400/5 p-4 sm:p-5">
                  <p className="text-xs text-zinc-400 uppercase tracking-widest mb-1">📊 Heat Flux</p>
                  <p className="text-2xl sm:text-4xl font-black text-amber-300">{eng(sim.heatFluxWm2, 'W/m²')}</p>
                  <p className="text-sm text-zinc-400 mt-1">{eng(sim.heatFluxWmm2, 'W/mm²')} · Potência / Área superficial</p>
                  <HeatFluxBar flux={sim.heatFluxWm2} />
                </div>

                <div className="rounded-2xl border border-rose-400/20 bg-rose-400/5 p-4">
                  <p className="text-xs text-zinc-400 uppercase tracking-widest mb-1">🌡️ Temperatura de Equilíbrio</p>
                  <p className={`text-3xl font-black ${sim.overTemp ? 'text-red-400' : 'text-rose-300'}`}>
                    {fmt(sim.equilibriumTemp, 1)} °C
                  </p>
                  <p className="text-xs text-zinc-400 mt-1">ΔT = {fmt(sim.deltaT, 1)} °C acima do ambiente · T máx mat: {sim.mat.maxTemp} °C</p>
                  {sim.overTemp && <p className="text-xs text-red-400 mt-1 font-bold">⚠️ EXCEDE LIMITE DO MATERIAL!</p>}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-lime-400/20 bg-lime-400/5 p-4">
                    <div className="flex items-center gap-1 text-xs text-zinc-400 uppercase tracking-widest mb-1">
                      <Timer size={12} /> τ (63% ΔT)
                    </div>
                    <p className="text-2xl font-black text-lime-300">{fmt(sim.ramp63pct * 1000, 0)} ms</p>
                    <p className="text-xs text-zinc-400 mt-1">constante de tempo</p>
                  </div>
                  <div className="rounded-2xl border border-sky-400/20 bg-sky-400/5 p-4">
                    <div className="flex items-center gap-1 text-xs text-zinc-400 uppercase tracking-widest mb-1">
                      <Timer size={12} /> 90% ΔT
                    </div>
                    <p className="text-2xl font-black text-sky-300">{fmt(sim.ramp90pct * 1000, 0)} ms</p>
                    <p className="text-xs text-zinc-400 mt-1">regime permanente</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-teal-400/20 bg-teal-400/5 p-4">
                    <div className="flex items-center gap-1 text-xs text-zinc-400 uppercase tracking-widest mb-1">
                      <Weight size={12} /> Massa térmica
                    </div>
                    <p className="text-xl font-black text-teal-300">{fmt(sim.thermalMassJpK, 4)} J/K</p>
                    <p className="text-xs text-zinc-400 mt-1">{fmt(sim.massG * 1000, 2)} mg · {fmt(sim.wireVolumeMm3, 2)} mm³</p>
                  </div>
                  <div className="rounded-2xl border border-violet-400/20 bg-violet-400/5 p-4">
                    <div className="flex items-center gap-1 text-xs text-zinc-400 uppercase tracking-widest mb-1">
                      <Activity size={12} /> Potência
                    </div>
                    <p className="text-xl font-black text-violet-300">{eng(sim.power, 'W')}</p>
                    <p className="text-xs text-zinc-400 mt-1">@ {voltage} V · I = {eng(sim.current, 'A')}</p>
                  </div>
                </div>

                {/* Barra de temperatura vs máximo do material */}
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <div className="flex justify-between text-xs text-zinc-400 mb-2">
                    <span>Temperatura vs. limite do material</span>
                    <span>{fmt(sim.tempPct, 1)} %</span>
                  </div>
                  <div className="h-3 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${sim.tempPct}%`,
                        background: sim.tempPct > 90
                          ? 'linear-gradient(90deg,#ef4444,#fca5a5)'
                          : sim.tempPct > 70
                          ? 'linear-gradient(90deg,#f97316,#fed7aa)'
                          : 'linear-gradient(90deg,#22d3ee,#a78bfa)'
                      }}
                    />
                  </div>
                  <div className="flex justify-between text-xs text-zinc-500 mt-1">
                    <span>{ambientTemp} °C</span>
                    <span>{sim.mat.maxTemp} °C</span>
                  </div>
                </div>

              </div>
            </section>
          </div>
        )}

        {/* ── ABA RELATÓRIO ──────────────────────────────────────────────────── */}
        {tab === 'report' && (
          <section className="grid gap-4">
            <div className="rounded-[2rem] border border-fuchsia-400/20 bg-white/10 backdrop-blur-2xl p-6 shadow-[0_0_60px_rgba(168,85,247,0.15)]">
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <h2 className="text-2xl font-black bg-gradient-to-r from-cyan-300 to-fuchsia-300 text-transparent bg-clip-text">
                  📄 Relatório Técnico
                </h2>
                <button
                  onClick={() => navigator.clipboard.writeText(report)}
                  className="rounded-2xl bg-fuchsia-500/20 border border-fuchsia-400/30 px-5 py-3 font-bold text-fuchsia-200 hover:bg-fuchsia-500/30 transition-all"
                >
                  📋 Copiar relatório
                </button>
              </div>
              <textarea
                readOnly value={report}
                className="mt-6 w-full min-h-[600px] rounded-2xl border border-white/10 bg-black/30 p-5 text-sm leading-relaxed text-zinc-200 outline-none resize-none"
              />
            </div>
          </section>
        )}

      </div>
    </div>
  );
}

// ─── Componentes ──────────────────────────────────────────────────────────────

function TabButton({ active, onClick, icon, children }) {
  return (
    <button onClick={onClick}
      className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition-all border ${
        active
          ? 'bg-fuchsia-400/20 border-fuchsia-300/40 text-fuchsia-100 shadow-[0_0_20px_rgba(217,70,239,0.18)]'
          : 'bg-white/5 border-white/10 text-zinc-200 hover:bg-white/10'
      }`}>
      {icon}{children}
    </button>
  );
}

function FieldCard({ title, icon, children, note, formula }) {
  return (
    <motion.div whileHover={{ y: -2 }}
      className="rounded-lg sm:rounded-[1.75rem] border border-white/10 bg-white/10 backdrop-blur-2xl p-3 sm:p-5 shadow-xl">
      <div className="mb-3 sm:mb-4 flex items-center gap-2 text-cyan-300 font-black text-sm sm:text-lg">{icon}{title}</div>
      {children}
      {formula && <p className="mt-2 sm:mt-4 text-fuchsia-300 text-xs sm:text-sm font-bold">{formula}</p>}
      {note    && <p className="mt-1 sm:mt-2 text-zinc-300 text-xs sm:text-sm leading-relaxed">{note}</p>}
    </motion.div>
  );
}

function FieldSelect({ title, icon, value, onChange, options, note, formula }) {
  return (
    <FieldCard title={title} icon={icon} note={note} formula={formula}>
      <select value={value} onChange={onChange}
        className="w-full rounded-lg sm:rounded-2xl border border-white/10 bg-black/30 px-2 sm:px-4 py-2 sm:py-3 text-xs sm:text-base text-white outline-none">
        {options.map((o) => (
          <option key={o.value} value={o.value} className="bg-slate-950">{o.label}</option>
        ))}
      </select>
    </FieldCard>
  );
}

function FieldNumber({ title, icon, multiplier = 1, value, onChange, step = '1', min = '0', note, formula }) {
  const round = (val) => {
    const s = String(step); const dec = s.includes('.') ? s.split('.')[1].length : 0;
    return Number(val.toFixed(Math.max(dec + 2, 6)));
  };
  return (
    <FieldCard title={title} icon={icon} note={note} formula={formula}>
      <div className="flex items-center gap-2 w-full">
        <button onClick={() => onChange(round(Math.max(Number(min), Number(value) - Number(step) * multiplier)))}
          className="w-10 h-10 rounded-xl bg-fuchsia-500/20 border border-fuchsia-400/30 text-fuchsia-200 font-black hover:bg-fuchsia-500/30 transition-all">−</button>
        <input type="number" value={value} min={min} step={Number(step) * multiplier}
          onChange={(e) => onChange(round(Number(e.target.value)))}
          className="flex-1 min-w-0 w-full rounded-xl border border-white/10 bg-black/30 px-2 sm:px-4 py-2 sm:py-3 text-center text-cyan-100 font-bold font-mono tabular-nums tracking-tight outline-none" />
        <button onClick={() => onChange(round(Number(value) + Number(step) * multiplier))}
          className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-400/30 text-cyan-100 font-black hover:bg-cyan-500/30 transition-all">+</button>
      </div>
    </FieldCard>
  );
}

function ResultCard({ label, value, sub, accent = 'text-white' }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/30 p-3 sm:p-4">
      <p className="text-xs text-zinc-400 uppercase tracking-widest">{label}</p>
      <p className={`mt-1 text-xl sm:text-2xl font-black ${accent}`}>{value}</p>
      <p className="text-xs text-zinc-500 mt-1">{sub}</p>
    </div>
  );
}

function Stat({ label, value, accent }) {
  return (
    <div className="rounded-lg sm:rounded-2xl border border-white/10 bg-black/20 p-2 sm:p-4">
      <p className="text-xs uppercase tracking-[0.1em] text-zinc-400">{label}</p>
      <p className={`mt-1 sm:mt-2 text-sm sm:text-2xl font-black ${accent}`}>{value}</p>
    </div>
  );
}

function CircuitLogo({ heat }) {
  return (
    <div
      className="relative w-80 h-64 sm:w-96 sm:h-80 rounded-2xl overflow-hidden shadow-[0_0_60px_rgba(168,85,247,0.35)] backdrop-blur-xl border border-white/10"
      style={{ background: 'linear-gradient(135deg,rgba(34,197,94,0.15)0%,rgba(59,130,246,0.1)50%,rgba(168,85,247,0.15)100%)' }}
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(34,197,94,0.1),transparent_60%)]" />
      <img src="/Logo_resistencia2026.png" alt="Lousa Cyberpunk Logo" className="w-full h-full object-contain p-4" />
      <div className="absolute inset-0 rounded-2xl transition-all duration-500 pointer-events-none"
        style={{ boxShadow: heat > 0.5 ? `inset 0 0 40px rgba(255,120,0,${heat * 0.3})` : 'none' }} />
    </div>
  );
}

function CoilGlow({ heat, temp }) {
  const glow   = Math.round(heat * 255);
  const stroke = heat < 0.15 ? '#64748b' : heat < 0.35 ? '#ef4444' : heat < 0.6 ? '#f97316' : heat < 0.85 ? '#facc15' : '#ffffff';
  const glowPx = 6 + glow / 14;
  return (
    <div className="relative h-40 w-56 sm:h-[220px] sm:w-[300px] rounded-xl sm:rounded-[2rem] border border-white/10 bg-black/40 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(168,85,247,0.12),transparent_60%)]" />
      <svg viewBox="0 0 300 220" className="absolute inset-0 h-full w-full">
        {/* coil helix lines */}
        {[0,1,2,3,4].map((i) => (
          <ellipse
            key={i}
            cx={60 + i * 40} cy={110}
            rx={18} ry={34}
            stroke={stroke} strokeWidth={10} fill="none"
            strokeLinecap="round"
            style={{ filter: `drop-shadow(0 0 ${glowPx}px ${stroke})`, opacity: 0.9 - i * 0.02 }}
          />
        ))}
        {/* leads */}
        <line x1={10} y1={110} x2={60} y2={110} stroke={stroke} strokeWidth={10} strokeLinecap="round"
          style={{ filter: `drop-shadow(0 0 ${glowPx}px ${stroke})` }} />
        <line x1={240} y1={110} x2={290} y2={110} stroke={stroke} strokeWidth={10} strokeLinecap="round"
          style={{ filter: `drop-shadow(0 0 ${glowPx}px ${stroke})` }} />
      </svg>
      <div className="absolute bottom-2 right-3 text-xs font-mono font-bold"
        style={{ color: stroke, textShadow: `0 0 8px ${stroke}` }}>
        {Math.round(temp)} °C
      </div>
    </div>
  );
}

function ThermalMeter({ temp, ambient, maxTemp }) {
  const normalized = clamp((temp - ambient) / (maxTemp - ambient), 0, 1);
  const pct = Math.max(4, normalized * 100);
  return (
    <div className="flex items-end gap-4">
      <div className="relative h-52 w-10 rounded-full border border-white/10 bg-black/40 p-1.5 overflow-hidden">
        <div className="absolute bottom-0 left-0 right-0 rounded-full transition-all duration-700"
          style={{
            height: `${pct}%`,
            background: 'linear-gradient(to top,#7c3aed,#ec4899,#f97316,#facc15,#ffffff)'
          }} />
      </div>
      <div>
        <p className="text-zinc-400 text-xs uppercase tracking-widest">equilíbrio</p>
        <p className="text-4xl sm:text-5xl font-black text-orange-300 mt-1">{Math.round(temp)}°C</p>
        <div className="mt-3 space-y-1 text-xs text-zinc-400">
          <p>🟣 frio → 🟥 quente</p>
          <p>🟧 muito quente</p>
          <p>🟨 incandescente</p>
          <p>⬜ plasma (white hot)</p>
        </div>
      </div>
    </div>
  );
}

function HeatFluxBar({ flux }) {
  // Categorias de heat flux para vaping (W/m²)
  const levels = [
    { limit: 5e4,  label: 'suave',        color: '#22d3ee' },
    { limit: 2e5,  label: 'moderado',     color: '#a78bfa' },
    { limit: 5e5,  label: 'intenso',      color: '#f97316' },
    { limit: 1e6,  label: 'muito intenso',color: '#ef4444' },
    { limit: Infinity, label: 'extremo',  color: '#ffffff' },
  ];
  const lvl = levels.find((l) => flux < l.limit) || levels[levels.length - 1];
  const pct = clamp((Math.log10(Math.max(flux, 1)) / 7) * 100, 2, 98);
  return (
    <div className="mt-3">
      <div className="h-2 rounded-full bg-white/10 overflow-hidden">
        <div className="h-full rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, background: `linear-gradient(90deg, #22d3ee, ${lvl.color})` }} />
      </div>
      <p className="text-xs text-zinc-400 mt-1">Nível: <span style={{ color: lvl.color }} className="font-bold">{lvl.label}</span></p>
    </div>
  );
}
