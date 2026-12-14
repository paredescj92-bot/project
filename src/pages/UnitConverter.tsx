import { useMemo, useState } from 'react';
import { Calculator, Save, Loader2, Check } from 'lucide-react';
import { supabase, logStudyActivity } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';

type Category = {
  key: string;
  label: string;
  units: { key: string; label: string; toBase: number }[];
};

const categories: Category[] = [
  {
    key: 'length',
    label: 'Length',
    units: [
      { key: 'mm', label: 'Millimeter (mm)', toBase: 0.001 },
      { key: 'cm', label: 'Centimeter (cm)', toBase: 0.01 },
      { key: 'm', label: 'Meter (m)', toBase: 1 },
      { key: 'km', label: 'Kilometer (km)', toBase: 1000 },
      { key: 'in', label: 'Inch (in)', toBase: 0.0254 },
      { key: 'ft', label: 'Foot (ft)', toBase: 0.3048 },
      { key: 'yd', label: 'Yard (yd)', toBase: 0.9144 },
      { key: 'mi', label: 'Mile (mi)', toBase: 1609.344 },
    ],
  },
  {
    key: 'mass',
    label: 'Mass',
    units: [
      { key: 'mg', label: 'Milligram (mg)', toBase: 1e-6 },
      { key: 'g', label: 'Gram (g)', toBase: 0.001 },
      { key: 'kg', label: 'Kilogram (kg)', toBase: 1 },
      { key: 't', label: 'Metric ton (t)', toBase: 1000 },
      { key: 'oz', label: 'Ounce (oz)', toBase: 0.028349523125 },
      { key: 'lb', label: 'Pound (lb)', toBase: 0.45359237 },
      { key: 'slug', label: 'Slug', toBase: 14.59390294 },
    ],
  },
  {
    key: 'force',
    label: 'Force',
    units: [
      { key: 'N', label: 'Newton (N)', toBase: 1 },
      { key: 'kN', label: 'Kilonewton (kN)', toBase: 1000 },
      { key: 'kgf', label: 'Kilogram-force (kgf)', toBase: 9.80665 },
      { key: 'lbf', label: 'Pound-force (lbf)', toBase: 4.4482216152605 },
      { key: 'dyn', label: 'Dyne (dyn)', toBase: 1e-5 },
    ],
  },
  {
    key: 'pressure',
    label: 'Pressure',
    units: [
      { key: 'Pa', label: 'Pascal (Pa)', toBase: 1 },
      { key: 'kPa', label: 'Kilopascal (kPa)', toBase: 1000 },
      { key: 'MPa', label: 'Megapascal (MPa)', toBase: 1e6 },
      { key: 'bar', label: 'Bar', toBase: 1e5 },
      { key: 'atm', label: 'Atmosphere (atm)', toBase: 101325 },
      { key: 'psi', label: 'PSI', toBase: 6894.757293168 },
      { key: 'mmHg', label: 'mmHg (Torr)', toBase: 133.322387415 },
    ],
  },
  {
    key: 'energy',
    label: 'Energy / Work',
    units: [
      { key: 'J', label: 'Joule (J)', toBase: 1 },
      { key: 'kJ', label: 'Kilojoule (kJ)', toBase: 1000 },
      { key: 'cal', label: 'Calorie (cal)', toBase: 4.184 },
      { key: 'kcal', label: 'Kilocalorie (kcal)', toBase: 4184 },
      { key: 'Wh', label: 'Watt-hour (Wh)', toBase: 3600 },
      { key: 'kWh', label: 'Kilowatt-hour (kWh)', toBase: 3.6e6 },
      { key: 'BTU', label: 'BTU', toBase: 1055.05585262 },
    ],
  },
  {
    key: 'power',
    label: 'Power',
    units: [
      { key: 'W', label: 'Watt (W)', toBase: 1 },
      { key: 'kW', label: 'Kilowatt (kW)', toBase: 1000 },
      { key: 'MW', label: 'Megawatt (MW)', toBase: 1e6 },
      { key: 'hp', label: 'Horsepower (hp)', toBase: 745.699871582 },
      { key: 'BTU/h', label: 'BTU/hour', toBase: 0.2930710702 },
    ],
  },
  {
    key: 'temperature',
    label: 'Temperature',
    units: [
      { key: 'C', label: 'Celsius (°C)', toBase: 1 },
      { key: 'F', label: 'Fahrenheit (°F)', toBase: 1 },
      { key: 'K', label: 'Kelvin (K)', toBase: 1 },
    ],
  },
  {
    key: 'angle',
    label: 'Angle',
    units: [
      { key: 'deg', label: 'Degree (°)', toBase: 1 },
      { key: 'rad', label: 'Radian (rad)', toBase: 57.29577951308232 },
      { key: 'grad', label: 'Gradian (gon)', toBase: 0.9 },
      { key: 'rev', label: 'Revolution (rev)', toBase: 360 },
    ],
  },
];

function convert(value: number, from: string, to: string, cat: Category): number {
  if (cat.key === 'temperature') {
    let celsius: number;
    if (from === 'C') celsius = value;
    else if (from === 'F') celsius = ((value - 32) * 5) / 9;
    else celsius = value - 273.15;
    if (to === 'C') return celsius;
    if (to === 'F') return (celsius * 9) / 5 + 32;
    return celsius + 273.15;
  }
  const fromUnit = cat.units.find((u) => u.key === from)!;
  const toUnit = cat.units.find((u) => u.key === to)!;
  return (value * fromUnit.toBase) / toUnit.toBase;
}

function formatResult(n: number): string {
  if (!Number.isFinite(n)) return '—';
  if (n === 0) return '0';
  if (Math.abs(n) >= 1e6 || Math.abs(n) < 1e-4) return n.toExponential(6);
  return parseFloat(n.toPrecision(8)).toString();
}

export default function UnitConverter() {
  const { userId } = useAuth();
  const [catKey, setCatKey] = useState('length');
  const [value, setValue] = useState('1');
  const [from, setFrom] = useState('m');
  const [to, setTo] = useState('ft');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const cat = categories.find((c) => c.key === catKey)!;
  const numValue = parseFloat(value);

  const result = useMemo(() => {
    if (value.trim() === '' || isNaN(numValue)) return null;
    return convert(numValue, from, to, cat);
  }, [value, numValue, from, to, cat]);

  function changeCategory(key: string) {
    const next = categories.find((c) => c.key === key)!;
    setCatKey(key);
    setFrom(next.units[0].key);
    setTo(next.units[1]?.key ?? next.units[0].key);
  }

  async function saveConversion() {
    if (result === null || !userId) return;
    setSaving(true);
    const fromLabel = cat.units.find((u) => u.key === from)?.label ?? from;
    const toLabel = cat.units.find((u) => u.key === to)?.label ?? to;
    await supabase.from('materials').insert({
      title: `${value} ${fromLabel} → ${formatResult(result)} ${toLabel}`,
      type: 'note',
      subject: cat.label,
      content: {
        category: cat.label,
        value,
        from: fromLabel,
        to: toLabel,
        result: formatResult(result),
      },
    });
    await logStudyActivity(userId, 'materials_created');
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div>
        <p className="section-label mb-2">Study tool</p>
        <h1 className="font-display text-3xl text-ivory sm:text-4xl">Unit Converter</h1>
        <p className="mt-2 text-muted">Engineering-grade conversions across every common unit family.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {categories.map((c) => (
          <button
            key={c.key}
            onClick={() => changeCategory(c.key)}
            className={`rounded-lg border px-4 py-2 text-sm transition-all duration-200 ${
              c.key === catKey
                ? 'border-emerald bg-emerald/10 text-emerald shadow-emerald-glow'
                : 'border-white/10 text-muted hover:border-gold-dim hover:text-ivory'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="glass-panel p-6 sm:p-8">
        <div className="grid items-end gap-5 md:grid-cols-[1fr_auto_1fr]">
          <div className="space-y-4">
            <div>
              <label htmlFor="conv-value" className="input-label">Value</label>
              <input
                id="conv-value"
                type="number"
                className="input-field font-mono text-lg"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="Enter value"
              />
            </div>
            <div>
              <label htmlFor="conv-from" className="input-label">From</label>
              <select
                id="conv-from"
                className="input-field"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              >
                {cat.units.map((u) => (
                  <option key={u.key} value={u.key} className="bg-charcoal">{u.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-center pb-1">
            <div className="rounded-full border border-gold-dim bg-obsidian/60 p-3 text-gold">
              <Calculator size={20} strokeWidth={1.5} />
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <span className="input-label">Result</span>
              <div className="input-field flex min-h-[46px] items-center font-mono text-lg text-emerald" aria-live="polite">
                {result === null ? '—' : formatResult(result)}
              </div>
            </div>
            <div>
              <label htmlFor="conv-to" className="input-label">To</label>
              <select
                id="conv-to"
                className="input-field"
                value={to}
                onChange={(e) => setTo(e.target.value)}
              >
                {cat.units.map((u) => (
                  <option key={u.key} value={u.key} className="bg-charcoal">{u.label}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="gold-rule my-7" />

        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="font-mono text-xs text-muted">
            {value || '0'} {cat.units.find((u) => u.key === from)?.label} ={' '}
            <span className="text-emerald">{result === null ? '—' : formatResult(result)} {cat.units.find((u) => u.key === to)?.label}</span>
          </p>
          <button onClick={saveConversion} disabled={saving || result === null} className="btn-secondary !py-2">
            {saving ? (
              <Loader2 size={15} className="animate-spin" />
            ) : saved ? (
              <><Check size={15} /> Saved</>
            ) : (
              <><Save size={15} /> Save to materials</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
