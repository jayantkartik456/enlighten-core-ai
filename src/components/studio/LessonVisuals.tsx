import type { StudioLesson } from "@/lib/studio-lessons";

/**
 * Structured SVG diagrams for lessons. Parts reveal progressively with the
 * teaching step (like the reference black-hole board: core → horizon →
 * disk → labels), so the tutor "draws" the diagram while narrating.
 */

function PercentagesVisual({ step }: { step: number }) {
  const shaded = step >= 2 ? 3 : 0;
  return (
    <svg
      viewBox="0 0 640 360"
      className="h-full w-full"
      role="img"
      aria-label="Shopping scene with a 30 percent sale"
    >
      <rect width="640" height="360" fill="#FFF7ED" />
      <rect
        x="60"
        y="90"
        width="520"
        height="220"
        rx="14"
        fill="#FFFFFF"
        stroke="#FDBA74"
        strokeWidth="4"
      />
      <rect x="60" y="90" width="520" height="56" rx="14" fill="#F97316" />
      <text x="320" y="127" textAnchor="middle" fontSize="30" fontWeight="700" fill="#FFFFFF">
        SALE — 30% OFF
      </text>
      {/* door + mannequins */}
      <rect x="120" y="180" width="90" height="130" fill="#FED7AA" rx="8" />
      <circle cx="330" cy="190" r="16" fill="#F59E0B" />
      <rect x="312" y="208" width="36" height="70" rx="10" fill="#0EA5E9" />
      <circle cx="410" cy="190" r="16" fill="#F59E0B" />
      <rect x="392" y="208" width="36" height="70" rx="10" fill="#22C55E" />
      {/* price tag */}
      <g>
        <rect
          x="430"
          y="160"
          width="120"
          height="54"
          rx="10"
          fill="#FEF3C7"
          stroke="#F59E0B"
          strokeWidth="3"
        />
        <text
          x="490"
          y="185"
          textAnchor="middle"
          fontSize="19"
          fill="#92400E"
          textDecoration={step >= 1 ? "line-through" : "none"}
        >
          ₹2,000
        </text>
        {step >= 1 && (
          <text x="490" y="208" textAnchor="middle" fontSize="20" fontWeight="700" fill="#059669">
            ₹1,400
          </text>
        )}
      </g>
      {/* fraction bar: 3 of 10 shaded = 30% */}
      <g>
        <text x="60" y="335" fontSize="17" fill="#475569">
          Discount = 3 of every 10 parts = 30%
        </text>
        {Array.from({ length: 10 }, (_, i) => (
          <rect
            key={i}
            x={345 + i * 26}
            y={312}
            width="23"
            height="22"
            rx="4"
            fill={i < shaded ? "#F97316" : "#E2E8F0"}
            stroke="#CBD5E1"
          />
        ))}
      </g>
      {step >= 3 && (
        <text x="320" y="70" textAnchor="middle" fontSize="22" fontWeight="700" fill="#0F172A">
          30% of ₹2,000 = ₹600 off
        </text>
      )}
    </svg>
  );
}

function BlackHoleVisual({ step }: { step: number }) {
  const s = Math.min(3, Math.max(0, step));
  return (
    <svg viewBox="0 0 640 360" className="h-full w-full" role="img" aria-label="Black hole diagram">
      <rect width="640" height="360" fill="#0B1026" />
      {Array.from({ length: 40 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 97) % 640}
          cy={(i * 61) % 360}
          r={i % 3 === 0 ? 2 : 1.2}
          fill="#E2E8F0"
          opacity="0.7"
        />
      ))}
      {/* accretion disk (step >=2) */}
      {s >= 2 && (
        <g>
          <ellipse
            cx="320"
            cy="185"
            rx="215"
            ry="58"
            fill="none"
            stroke="#F59E0B"
            strokeWidth="16"
            opacity="0.85"
          />
          <ellipse
            cx="320"
            cy="185"
            rx="215"
            ry="58"
            fill="none"
            stroke="#FDE68A"
            strokeWidth="6"
            opacity="0.9"
          />
          <ellipse
            cx="320"
            cy="185"
            rx="265"
            ry="78"
            fill="none"
            stroke="#F97316"
            strokeWidth="3"
            opacity="0.5"
          />
        </g>
      )}
      {/* event horizon (step >=1) */}
      {s >= 1 && (
        <>
          <circle
            cx="320"
            cy="185"
            r="118"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="3"
            strokeDasharray="8 7"
          />
          {/* gravity arrows inward */}
          {[0, 60, 120, 180, 240, 300].map((a) => {
            const rad = (a * Math.PI) / 180;
            const x1 = 320 + 165 * Math.cos(rad);
            const y1 = 185 + 90 * Math.sin(rad);
            const x2 = 320 + 135 * Math.cos(rad);
            const y2 = 185 + 72 * Math.sin(rad);
            return (
              <line
                key={a}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="#38BDF8"
                strokeWidth="3"
                markerEnd="url(#arrow)"
              />
            );
          })}
        </>
      )}
      {/* core / singularity */}
      <circle cx="320" cy="185" r="52" fill="#000000" stroke="#F8FAFC" strokeWidth="2" />
      {s >= 3 && <circle cx="320" cy="185" r="5" fill="#FFFFFF" />}
      <defs>
        <marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L7,3 L0,6 Z" fill="#38BDF8" />
        </marker>
      </defs>
      {/* labels (step >=3) */}
      {s >= 3 && (
        <g fontSize="17" fill="#F8FAFC" fontWeight="600">
          <text x="452" y="78">
            Event Horizon
          </text>
          <line x1="448" y1="86" x2="408" y2="118" stroke="#F8FAFC" strokeWidth="2" />
          <text x="452" y="268">
            Accretion Disk
          </text>
          <line x1="448" y1="260" x2="418" y2="222" stroke="#F8FAFC" strokeWidth="2" />
          <text x="88" y="290">
            Singularity
          </text>
          <line x1="150" y1="282" x2="282" y2="208" stroke="#F8FAFC" strokeWidth="2" />
          <text x="60" y="70">
            Gravity pulls everything in
          </text>
        </g>
      )}
      {s === 0 && (
        <text x="320" y="330" textAnchor="middle" fontSize="18" fill="#E2E8F0">
          Immense mass in a tiny space…
        </text>
      )}
    </svg>
  );
}

function CellVisual({ step }: { step: number }) {
  const s = Math.min(3, Math.max(0, step));
  return (
    <svg viewBox="0 0 640 360" className="h-full w-full" role="img" aria-label="Diagram of a cell">
      <rect width="640" height="360" fill="#ECFDF5" />
      {/* cell membrane */}
      <ellipse
        cx="320"
        cy="180"
        rx="250"
        ry="145"
        fill="#FEF9C3"
        stroke="#059669"
        strokeWidth="8"
      />
      <ellipse
        cx="320"
        cy="180"
        rx="228"
        ry="126"
        fill="#F0FDF4"
        stroke="#A7F3D0"
        strokeWidth="2"
      />
      {/* cytoplasm dots */}
      {Array.from({ length: 18 }, (_, i) => (
        <circle
          key={i}
          cx={150 + ((i * 53) % 340)}
          cy={95 + ((i * 37) % 170)}
          r="4"
          fill="#BBF7D0"
        />
      ))}
      {/* mitochondria (step>=1) */}
      {s >= 1 && (
        <g>
          <ellipse
            cx="190"
            cy="255"
            rx="52"
            ry="26"
            fill="#F97316"
            transform="rotate(-18 190 255)"
          />
          <path
            d="M160 255 q15 -12 30 0 q15 12 30 0"
            stroke="#7C2D12"
            strokeWidth="3"
            fill="none"
          />
          <ellipse
            cx="455"
            cy="120"
            rx="46"
            ry="23"
            fill="#F97316"
            transform="rotate(22 455 120)"
          />
        </g>
      )}
      {/* nucleus (step>=2) */}
      {s >= 2 && (
        <g>
          <circle cx="320" cy="170" r="58" fill="#7C3AED" />
          <circle cx="320" cy="170" r="30" fill="#A78BFA" />
          <circle cx="320" cy="170" r="12" fill="#EDE9FE" />
        </g>
      )}
      {/* labels (step>=3) */}
      {s >= 3 && (
        <g fontSize="17" fontWeight="600" fill="#064E3B">
          <text x="70" y="70">
            Cell membrane
          </text>
          <line x1="140" y1="76" x2="205" y2="105" stroke="#064E3B" strokeWidth="2" />
          <text x="470" y="285">
            Mitochondria (powerhouse)
          </text>
          <line x1="495" y1="278" x2="462" y2="258" stroke="#064E3B" strokeWidth="2" />
          <text x="395" y="120">
            Nucleus (control room)
          </text>
          <line x1="392" y1="126" x2="368" y2="148" stroke="#064E3B" strokeWidth="2" />
        </g>
      )}
      {s === 0 && (
        <text x="320" y="335" textAnchor="middle" fontSize="17" fill="#475569">
          A tiny factory — walls, workers and a control room
        </text>
      )}
    </svg>
  );
}

function GenericVisual({ lesson, step }: { lesson: StudioLesson; step: number }) {
  const topics = lesson.scenes[1]?.bullets ?? [];
  return (
    <svg
      viewBox="0 0 640 360"
      className="h-full w-full"
      role="img"
      aria-label={`${lesson.title} diagram`}
    >
      <rect width="640" height="360" fill="#EFF6FF" />
      <circle cx="320" cy="180" r="86" fill="#FFFFFF" stroke="#3B82F6" strokeWidth="4" />
      <text x="320" y="172" textAnchor="middle" fontSize="52">
        {lesson.emoji}
      </text>
      <text x="320" y="212" textAnchor="middle" fontSize="17" fontWeight="700" fill="#1E3A8A">
        {lesson.title.length > 34 ? `${lesson.title.slice(0, 34)}…` : lesson.title}
      </text>
      {topics.slice(0, 4).map((t, i) => {
        const angle = (i * Math.PI * 2) / 4 - Math.PI / 2;
        const x = 320 + 205 * Math.cos(angle);
        const y = 180 + 118 * Math.sin(angle);
        const active = step >= 1 && i <= Math.min(3, step + 1);
        return (
          <g key={i} opacity={active ? 1 : 0.45}>
            <circle cx={x} cy={y} r="44" fill="#FFFFFF" stroke="#60A5FA" strokeWidth="3" />
            <text
              x={x}
              y={y + 5}
              textAnchor="middle"
              fontSize="12.5"
              fontWeight="600"
              fill="#1E40AF"
            >
              {t.length > 22 ? `${t.slice(0, 22)}…` : t}
            </text>
            <line
              x1={320 + 86 * Math.cos(angle)}
              y1={180 + 86 * Math.sin(angle)}
              x2={x - 44 * Math.cos(angle)}
              y2={y - 44 * Math.sin(angle)}
              stroke="#93C5FD"
              strokeWidth="3"
            />
          </g>
        );
      })}
    </svg>
  );
}

export function LessonVisual({ lesson, step }: { lesson: StudioLesson; step: number }) {
  switch (lesson.visual) {
    case "percentages":
      return <PercentagesVisual step={step} />;
    case "blackhole":
      return <BlackHoleVisual step={step} />;
    case "cell":
      return <CellVisual step={step} />;
    default:
      return <GenericVisual lesson={lesson} step={step} />;
  }
}
