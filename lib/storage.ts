"use server";

import { getSupabaseStorageClient } from "./supabase";
import { requireAdmin } from "./auth/adminSession";
import { randomUUID } from "crypto";
import { enforceRateLimit } from "./security/rateLimit";
import {
  isVehicleImagePath,
  VEHICLE_IMAGE_BUCKET,
  VEHICLE_IMAGE_OBJECT_PREFIX,
  VEHICLE_IMAGE_URL_PREFIX,
} from "./vehicleImagePaths";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
type SupportedImageMimeType = (typeof ALLOWED_MIME_TYPES)[number];

export async function uploadImage(file: File): Promise<string> {
  await requireAdmin();
  await enforceRateLimit("image-upload", 20, 60 * 60);
  if (file.size > MAX_FILE_SIZE) {
    throw new Error("File size exceeds maximum limit of 5MB");
  }

  if (!isSupportedImageMimeType(file.type)) {
    throw new Error("Invalid file type. Only JPEG, PNG, WEBP, and GIF are allowed");
  }

  const detectedType = detectImageType(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
  if (!detectedType || detectedType !== file.type) {
    throw new Error("File content does not match the declared image type");
  }

  const fileExt = detectedType === "image/jpeg" ? "jpg" : detectedType.split("/")[1];
  const fileName = `${randomUUID()}.${fileExt}`;
  const filePath = `${VEHICLE_IMAGE_OBJECT_PREFIX}${fileName}`;

  const { error } = await getSupabaseStorageClient()
    .from(VEHICLE_IMAGE_BUCKET)
    .upload(filePath, file, { cacheControl: "3600", upsert: false });

  if (error) {
    throw new Error(`Failed to upload image: ${error.message}`);
  }

  return `${VEHICLE_IMAGE_URL_PREFIX}${fileName}`;
}

export async function deleteImage(filePath: string): Promise<void> {
  await requireAdmin();
  await enforceRateLimit("image-delete", 50, 60 * 60);
  if (!isVehicleImagePath(filePath, VEHICLE_IMAGE_OBJECT_PREFIX)) {
    throw new Error("Invalid image path");
  }
  const { error } = await getSupabaseStorageClient().from(VEHICLE_IMAGE_BUCKET).remove([filePath]);

  if (error) {
    throw new Error(`Failed to delete image: ${error.message}`);
  }
}

function isSupportedImageMimeType(value: string): value is SupportedImageMimeType {
  return ALLOWED_MIME_TYPES.some((mimeType) => mimeType === value);
}

function detectImageType(bytes: Uint8Array): SupportedImageMimeType | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.slice(0, 8).every((value, index) => value === [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a][index])) return "image/png";
  const ascii = String.fromCharCode(...bytes);
  if (ascii.startsWith("GIF87a") || ascii.startsWith("GIF89a")) return "image/gif";
  if (ascii.startsWith("RIFF") && ascii.slice(8, 12) === "WEBP") return "image/webp";
  return null;
}
