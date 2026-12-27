// Decorative abstract molecular network for the brand panel.
const NODES = [
  [60, 80, 5], [150, 40, 3.5], [230, 110, 6], [120, 170, 4], [300, 60, 3],
  [320, 190, 5], [210, 240, 3.5], [80, 280, 6], [380, 130, 4], [400, 260, 3],
  [270, 320, 5], [160, 350, 3.5], [360, 360, 4.5], [40, 380, 3],
];

const BONDS = [
  [0, 1], [1, 2], [0, 3], [2, 3], [2, 4], [2, 5], [3, 6], [5, 6], [3, 7], [4, 8],
  [5, 8], [5, 9], [6, 10], [9, 10], [7, 11], [10, 11], [10, 12], [9, 12], [7, 13], [11, 13],
];

export default function MolecularIllustration({ className }) {
  return (
    <svg viewBox="0 0 440 420" className={className} aria-hidden="true" fill="none">
      <defs>
        <radialGradient id="mol-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
        </radialGradient>
      </defs>
      {BONDS.map(([a, b]) => (
        <line
          key={`${a}-${b}`}
          x1={NODES[a][0]}
          y1={NODES[a][1]}
          x2={NODES[b][0]}
          y2={NODES[b][1]}
          stroke="#a5f3fc"
          strokeOpacity="0.28"
          strokeWidth="1.2"
        />
      ))}
      {NODES.map(([x, y, r], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r={r * 3.2} fill="url(#mol-glow)" opacity="0.18" />
          <circle cx={x} cy={y} r={r} fill={i % 3 === 0 ? '#67e8f9' : '#e0f2fe'} fillOpacity={i % 3 === 0 ? 0.95 : 0.7} />
        </g>
      ))}
    </svg>
  );
}
