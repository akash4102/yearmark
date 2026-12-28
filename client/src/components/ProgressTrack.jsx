export default function ProgressTrack({
  pct = 0,
  expectedPct = null,
  color = 'var(--brand)',
  size = 'md',
  showMarker = true,
  label,
}) {
  const actual = Math.max(0, Math.min(100, Number(pct) || 0));
  const expected =
    expectedPct === null || expectedPct === undefined
      ? null
      : Math.max(0, Math.min(100, Number(expectedPct) || 0));

  return (
    <div
      className={`progress-track progress-${size}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(actual)}
      aria-label={label}
    >
      <div className="progress-fill" style={{ width: `${actual}%`, background: color }} />
      {showMarker && expected !== null && (
        <span
          className="progress-marker"
          style={{ left: `${expected}%` }}
          title={`Expected pace: ${Math.round(expected)}%`}
        />
      )}
    </div>
  );
}
