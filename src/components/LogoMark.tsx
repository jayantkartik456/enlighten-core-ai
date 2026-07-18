import { Link } from "@tanstack/react-router";
import logo from "@/assets/logo.png";

export function LogoMark({ size = 36, withText = true }: { size?: number; withText?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5 group">
      <img
        src={logo}
        alt="EduNova AI logo"
        width={size}
        height={size}
        className="rounded-xl drop-shadow-[0_0_18px_oklch(0.68_0.24_295/.5)] transition group-hover:scale-110"
      />
      {withText && (
        <span className="font-display text-lg font-bold tracking-tight">
          Edu<span className="text-gradient-nova">Nova</span>
          <span className="ml-1 rounded-md bg-nova/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-nova">AI</span>
        </span>
      )}
    </Link>
  );
}
