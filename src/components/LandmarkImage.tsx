import { useState } from "react";
import { Landmark } from "lucide-react";

interface LandmarkImageProps {
  src: string;
  alt: string;
  className?: string;
  aspectClassName?: string;
}

export function LandmarkImage({
  src,
  alt,
  className = "",
  aspectClassName = "aspect-[4/3]",
}: LandmarkImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${aspectClassName} w-full bg-gradient-to-br from-[#EFECE6] to-[#E2DCD2] flex flex-col items-center justify-center gap-2 px-6 text-center text-[#57534E] ${className}`}
        role="img"
        aria-label={alt}
      >
        <Landmark className="w-6 h-6 text-[#1E3A8A]/60" strokeWidth={1.5} />
        <span className="text-xs font-medium tracking-wide">{alt}</span>
      </div>
    );
  }

  return (
    <div className={`${aspectClassName} w-full overflow-hidden bg-[#EBE6DF] ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
      />
    </div>
  );
}
