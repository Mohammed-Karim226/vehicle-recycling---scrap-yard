import { CarFront } from "lucide-react";
import Image, { type ImageProps } from "next/image";

type VehiclePhotoProps = Pick<ImageProps, "alt" | "sizes" | "className"> & { src: string };

export default function VehiclePhoto({ src, alt, sizes, className }: VehiclePhotoProps) {
  if (!src) {
    return (
      <div role="img" aria-label={`No photo available for ${alt}`} className="absolute inset-0 grid place-items-center bg-slate-900 text-slate-500">
        <CarFront aria-hidden="true" className="h-1/3 max-h-12 w-auto" />
      </div>
    );
  }

  return <Image src={src} alt={alt} referrerPolicy="no-referrer" fill sizes={sizes} unoptimized className={className} />;
}
