/**
 * Inline weather glyphs keyed by the semantic icon names emitted by the API.
 * Drawing them locally avoids a third-party image dependency and lets the
 * icons inherit day/night variants.
 */
export function WeatherIcon({ icon = 'cloudy', isDay = true, className = 'h-12 w-12', title }) {
  const a11y = title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true };
  return (
    <svg viewBox="0 0 64 64" className={className} {...a11y}>
      {renderIcon(icon, isDay)}
    </svg>
  );
}

const RAYS = [0, 45, 90, 135, 180, 225, 270, 315];

function Sun({ cx = 32, cy = 32, r = 11, rays = true }) {
  return (
    <g>
      {rays &&
        RAYS.map((deg) => {
          const rad = (deg * Math.PI) / 180;
          const x1 = cx + Math.cos(rad) * (r + 5);
          const y1 = cy + Math.sin(rad) * (r + 5);
          const x2 = cx + Math.cos(rad) * (r + 11);
          const y2 = cy + Math.sin(rad) * (r + 11);
          return <line key={deg} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#fcd34d" strokeWidth="4" strokeLinecap="round" />;
        })}
      <circle cx={cx} cy={cy} r={r} fill="#fcd34d" />
      <circle cx={cx - r * 0.25} cy={cy - r * 0.25} r={r * 0.55} fill="#fde68a" opacity="0.7" />
    </g>
  );
}

function Moon() {
  return (
    <g>
      <path d="M40 12a20 20 0 1 0 14 28A17 17 0 0 1 40 12z" fill="#dbe3ff" />
      <circle cx="46" cy="14" r="1.6" fill="#fef3c7" />
      <circle cx="54" cy="20" r="1.1" fill="#fef3c7" />
    </g>
  );
}

function Cloud({ x = 0, y = 0, scale = 1, tone = 'light' }) {
  const fill = tone === 'light' ? '#e8eefc' : '#b6c2dc';
  return (
    <path
      transform={`translate(${x} ${y}) scale(${scale})`}
      d="M19 47a10 10 0 0 1-1.4-19.9 14 14 0 0 1 27.2-2.9A10.8 10.8 0 0 1 45.5 47H19z"
      fill={fill}
    />
  );
}

function Drops({ count = 3, color = '#7dd3fc', long = false }) {
  const xs = count === 3 ? [23, 32, 41] : [21, 29, 36, 44];
  const len = long ? 11 : 7;
  return (
    <g stroke={color} strokeWidth="4" strokeLinecap="round">
      {xs.map((x, i) => (
        <line key={x} x1={x} y1={51 + (i % 2)} x2={x - 3} y2={51 + (i % 2) + len} />
      ))}
    </g>
  );
}

function Flakes({ color = '#e0f2fe' }) {
  return (
    <g stroke={color} strokeWidth="3.4" strokeLinecap="round">
      {[22, 32, 42].map((x, i) => {
        const y = 53 + (i % 2) * 3;
        return (
          <g key={x}>
            <line x1={x - 4} y1={y} x2={x + 4} y2={y} />
            <line x1={x} y1={y - 4} x2={x} y2={y + 4} />
            <line x1={x - 3} y1={y - 3} x2={x + 3} y2={y + 3} />
            <line x1={x - 3} y1={y + 3} x2={x + 3} y2={y - 3} />
          </g>
        );
      })}
    </g>
  );
}

function renderIcon(icon, isDay) {
  switch (icon) {
    case 'clear':
      return isDay ? <Sun /> : <Moon />;
    case 'partly-cloudy':
      return (
        <g>
          {isDay ? <Sun cx={23} cy={23} r={9} /> : <g transform="translate(-8 -9) scale(0.86)"><Moon /></g>}
          <Cloud x={6} y={10} scale={0.86} />
        </g>
      );
    case 'cloudy':
      return (
        <g>
          <Cloud x={-6} y={-8} scale={0.7} tone="dark" />
          <Cloud x={2} y={4} scale={0.86} />
        </g>
      );
    case 'fog':
      return (
        <g>
          <Cloud x={4} y={-6} scale={0.82} />
          <g stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round">
            <line x1="14" y1="47" x2="46" y2="47" />
            <line x1="20" y1="55" x2="52" y2="55" />
          </g>
        </g>
      );
    case 'drizzle':
      return (
        <g>
          <Cloud x={2} y={-4} scale={0.86} />
          <g fill="#7dd3fc">
            <circle cx="25" cy="51" r="2.4" />
            <circle cx="33" cy="55" r="2.4" />
            <circle cx="41" cy="51" r="2.4" />
          </g>
        </g>
      );
    case 'rain':
      return (
        <g>
          <Cloud x={2} y={-4} scale={0.86} />
          <Drops count={3} />
        </g>
      );
    case 'heavy-rain':
      return (
        <g>
          <Cloud x={2} y={-6} scale={0.86} />
          <Drops count={4} long />
        </g>
      );
    case 'sleet':
      return (
        <g>
          <Cloud x={2} y={-4} scale={0.86} />
          <Drops count={3} color="#bae6fd" />
          <circle cx="46" cy="58" r="3" fill="#f1f5f9" />
        </g>
      );
    case 'snow':
      return (
        <g>
          <Cloud x={2} y={-4} scale={0.86} />
          <Flakes />
        </g>
      );
    case 'thunder':
      return (
        <g>
          <Cloud x={2} y={-6} scale={0.86} tone="dark" />
          <path d="M34 38l-9 13h7l-3 11 12-15h-7l4-9z" fill="#fbbf24" stroke="#fbbf24" strokeWidth="2" strokeLinejoin="round" />
        </g>
      );
    default:
      return <Cloud x={2} y={2} />;
  }
}
