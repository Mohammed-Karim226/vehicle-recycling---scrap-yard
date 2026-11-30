export const VEHICLE_IMAGE_BUCKET = "vehicle-images";
export const VEHICLE_IMAGE_OBJECT_PREFIX = "public/";
export const VEHICLE_IMAGE_URL_PREFIX = "/api/vehicle-images/";

export function isVehicleImageFilename(filename: string): boolean {
  return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\.(?:jpg|png|webp|gif)$/.test(filename);
}

export function isVehicleImagePath(path: string, prefix: string): boolean {
  return path.startsWith(prefix) && isVehicleImageFilename(path.slice(prefix.length));
}
