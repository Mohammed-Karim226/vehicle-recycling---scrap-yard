import { getSupabaseStorageClient } from "@/lib/supabase";
import {
  isVehicleImageFilename,
  VEHICLE_IMAGE_BUCKET,
  VEHICLE_IMAGE_OBJECT_PREFIX,
} from "@/lib/vehicleImagePaths";

const SIGNED_URL_TTL_SECONDS = 5 * 60;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ filename: string }> },
): Promise<Response> {
  const { filename } = await params;
  if (!isVehicleImageFilename(filename)) return new Response(null, { status: 404 });

  const { data, error } = await getSupabaseStorageClient()
    .from(VEHICLE_IMAGE_BUCKET)
    .createSignedUrl(`${VEHICLE_IMAGE_OBJECT_PREFIX}${filename}`, SIGNED_URL_TTL_SECONDS);

  if (error) {
    if (error.status === 404 || error.statusCode === "404" || error.statusCode === "NoSuchKey") {
      return new Response(null, { status: 404 });
    }
    console.error("[vehicle-images] Failed to sign image URL", error.message);
    return new Response(null, { status: 502 });
  }

  return new Response(null, {
    status: 307,
    headers: { Location: data.signedUrl, "Cache-Control": "private, no-store" },
  });
}
