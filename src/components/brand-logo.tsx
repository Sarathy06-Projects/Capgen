import Image from "next/image";
import Link from "next/link";

export function BrandLogo({
  href = "/",
  size = "default",
  className = "",
}: {
  href?: string;
  size?: "default" | "small";
  className?: string;
}) {
  return (
    <Link
      href={href}
      aria-label={href === "/" ? "CapGen home" : "CapGen dashboard"}
      className={`inline-flex shrink-0 items-center rounded-md transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-600 ${className}`}
    >
      <Image
        src="/capgen-logo.png"
        alt="CapGen"
        width={1310}
        height={291}
        sizes={size === "small" ? "126px" : "144px"}
        className={size === "small" ? "h-7 w-[126px] object-contain" : "h-8 w-36 object-contain"}
      />
    </Link>
  );
}
