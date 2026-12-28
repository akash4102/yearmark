export default function BrandMark({ size = 40 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Yearmark">
      <rect width="64" height="64" rx="18" fill="#E6B64A" />
      <circle
        cx="32"
        cy="32"
        r="19"
        fill="none"
        stroke="#17402F"
        strokeWidth="3.6"
        strokeDasharray="92 28"
        strokeLinecap="round"
        transform="rotate(-90 32 32)"
      />
      <path
        d="M23.5 23.5 32 34l8.5-10.5M32 34v11.5"
        fill="none"
        stroke="#17402F"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
