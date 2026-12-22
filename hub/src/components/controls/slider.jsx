export function Slider({label, value, min, max, step=1, unit='', onChange}) {
  return <div className="flex min-w-0 flex-1 items-center gap-2">
    <input type="range" aria-label={label} min={min} max={max} step={step} value={value}
      aria-valuetext={value+unit} className="h-12 min-w-0 flex-1 cursor-pointer accent-primary"
      onChange={e=>onChange(e.target.valueAsNumber)}/>
    <output className="min-w-16 text-right font-mono text-sm">{value}{unit}</output>
  </div>
}
