"use client";

import { useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import { Plus, RefreshCw } from "lucide-react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { DatePickerInput } from "@/components/ui/datepicker";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { uploadImage } from "@/lib/storage";
import { vehicleYardCreateSchema } from "@/lib/validation/schemas";
import type { VehicleYard } from "@/types/types";
import VehiclePhoto from "../VehiclePhoto";
import { INITIAL_VEHICLE_FORM, type VehicleFormData } from "./useAdminData";

const detailFields = [
  { name: "make", label: "Make", placeholder: "e.g. BMW", error: "Enter a make of 1–100 characters." },
  { name: "model", label: "Model", placeholder: "e.g. 5 Series", error: "Enter a model of 1–100 characters." },
  { name: "year", label: "Year", placeholder: "e.g. 2008", type: "number", error: "Enter a whole year from 1900 through next year." },
  { name: "color", label: "Color", placeholder: "e.g. Carbon Black", error: "Enter a color of 1–100 characters." },
  { name: "trim", label: "Trim or Engine Designation", placeholder: "e.g. 530d M-Sport (E60)", error: "Enter a trim of 1–100 characters." },
] as const satisfies ReadonlyArray<{
  name: keyof VehicleFormData;
  label: string;
  placeholder?: string;
  type?: "number";
  error: string;
}>;

export const yardStatuses = ["In Yard", "Dismantled", "Scrapped"] as const;

const controlClass = "h-10 w-full min-w-0 rounded-lg border border-white/10 bg-slate-900 px-2.5 text-sm text-white scheme-dark placeholder:text-slate-500 focus-visible:border-red-400 focus-visible:ring-red-400/50";
const labelClass = "text-xs font-medium text-slate-300";

type YardVehicleFormProps = { busy: boolean } & (
  | { vehicle?: undefined; onSave: (values: VehicleFormData) => Promise<boolean> }
  | {
      vehicle: VehicleYard;
      onSave: (changes: Partial<VehicleFormData>) => Promise<boolean>;
      onCancel: () => void;
      onSavingChange: (saving: boolean) => void;
    }
);

export default function YardVehicleForm(props: YardVehicleFormProps) {
  const { vehicle, busy } = props;
  const id = useId();
  const [initialValues] = useState<VehicleFormData>(() =>
    vehicle
      ? {
          make: vehicle.make,
          model: vehicle.model,
          year: vehicle.year,
          color: vehicle.color,
          trim: vehicle.trim,
          arrivedDate: vehicle.arrivedDate.slice(0, 10),
          status: vehicle.status,
          image: vehicle.image,
        }
      : INITIAL_VEHICLE_FORM
  );
  const { register, control, handleSubmit, reset, setValue, formState } = useForm<VehicleFormData>({
    defaultValues: initialValues,
  });
  const image = useWatch({ control, name: "image" });
  const [photo, setPhoto] = useState<{ file: File; preview: string } | null>(null);
  const [saveError, setSaveError] = useState("");
  const [added, setAdded] = useState(false);
  const savingRef = useRef(false);

  useEffect(() => {
    if (photo) return () => URL.revokeObjectURL(photo.preview);
  }, [photo]);

  const selectPhoto = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    setPhoto({ file, preview: URL.createObjectURL(file) });
    setSaveError("");
    event.currentTarget.value = "";
  };

  const save = async (values: VehicleFormData) => {
    if (busy || savingRef.current) return;
    savingRef.current = true;
    if (props.vehicle) props.onSavingChange(true);
    setSaveError("");
    setAdded(false);

    try {
      if (photo) {
        try {
          const uploadedImage = await uploadImage(photo.file);
          values = { ...values, image: uploadedImage };
          setValue("image", uploadedImage);
          setPhoto(null);
        } catch (error) {
          setSaveError(error instanceof Error ? error.message : "The photo could not be uploaded. Try again.");
          return;
        }
      }

      if (props.vehicle) {
        const changedFields = (Object.keys(values) as (keyof VehicleFormData)[])
          .filter((name) => values[name] !== initialValues[name]);
        if (changedFields.length === 0) {
          props.onCancel();
          return;
        }

        const changes: Partial<VehicleFormData> = Object.fromEntries(
          changedFields.map((name) => [name, values[name]])
        );
        if (!(await props.onSave(changes))) {
          setSaveError("Couldn’t save the changes. Try again.");
        }
      } else if (await props.onSave(values)) {
        reset();
        setAdded(true);
      }
    } finally {
      if (props.vehicle) props.onSavingChange(false);
      savingRef.current = false;
    }
  };

  const saving = formState.isSubmitting;

  return (
    // React Hook Form reads its refs when a submit event occurs.
    // eslint-disable-next-line react-hooks/refs
    <form onSubmit={handleSubmit(save)} noValidate>
      <fieldset disabled={saving} className="grid min-w-0 gap-4">
        <div className="grid grid-cols-2 gap-3">
          {detailFields.map((field) => {
            const { name, label, error } = field;
            const fieldId = `${id}-${name}`;
            const fieldError = formState.errors[name];
            return (
              <Field key={name} className={name === "trim" ? "col-span-2" : "min-w-0"}>
                <FieldLabel htmlFor={fieldId} className={labelClass}>{label}</FieldLabel>
                <Input
                  id={fieldId}
                  type={"type" in field ? field.type : "text"}
                  placeholder={"placeholder" in field ? field.placeholder : undefined}
                  className={controlClass}
                  aria-invalid={Boolean(fieldError)}
                  aria-describedby={fieldError ? `${fieldId}-error` : undefined}
                  {...register(name, {
                    valueAsNumber: name === "year",
                    validate: (value) =>
                      (vehicle && value === initialValues[name]) ||
                      vehicleYardCreateSchema.shape[name].safeParse(value).success ||
                      error,
                  })}
                />
                <FieldError id={`${fieldId}-error`} errors={[fieldError]} />
              </Field>
            );
          })}
        </div>

        <Controller
          name="arrivedDate"
          control={control}
          rules={{
            validate: (value) =>
              (vehicle && value === initialValues.arrivedDate) ||
              vehicleYardCreateSchema.shape.arrivedDate.safeParse(value).success ||
              "Enter a valid arrival date in YYYY-MM-DD format.",
          }}
          render={({ field: { onChange, ...field }, fieldState: { error } }) => (
            <Field>
              <FieldLabel htmlFor={`${id}-arrivedDate`} className={labelClass}>Arrival Date</FieldLabel>
              <DatePickerInput
                {...field}
                id={`${id}-arrivedDate`}
                onValueChange={onChange}
                disabled={saving}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? `${id}-arrivedDate-error` : undefined}
              />
              <FieldError id={`${id}-arrivedDate-error`} errors={[error]} />
            </Field>
          )}
        />

        {vehicle && (
          <Controller
            name="status"
            control={control}
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor={`${id}-status`} className={labelClass}>Status</FieldLabel>
                <Select value={field.value} onValueChange={field.onChange} disabled={saving}>
                  <SelectTrigger
                    id={`${id}-status`}
                    ref={field.ref}
                    onBlur={field.onBlur}
                    className={`${controlClass} data-[size=default]:h-10`}
                  >
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent position="popper" align="start" sideOffset={4} className="border-white/10 bg-slate-950 text-slate-100">
                    {yardStatuses.map((status) => (
                      <SelectItem key={status} value={status} className="focus:bg-slate-800 focus:text-white">
                        {status}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}
          />
        )}

        <div className="grid min-w-0 gap-3 rounded-lg border border-white/10 bg-slate-900/50 p-3">
          <Field className="min-w-0">
            <FieldLabel htmlFor={`${id}-photo`} className={labelClass}>Upload Photo</FieldLabel>
            <Input
              id={`${id}-photo`}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={selectPhoto}
              className="text-xs text-slate-300 file:mr-2 file:cursor-pointer file:text-xs file:text-white"
            />
          </Field>
          <Field className="min-w-0">
            <FieldLabel htmlFor={`${id}-image`} className={labelClass}>Image URL</FieldLabel>
            <Input
              id={`${id}-image`}
              placeholder="https://"
              className={controlClass}
              aria-invalid={Boolean(formState.errors.image)}
              aria-describedby={formState.errors.image ? `${id}-image-error` : undefined}
              {...register("image", {
                onChange: () => setPhoto(null),
                validate: (value) =>
                  Boolean(photo) ||
                  (vehicle && value === initialValues.image) ||
                  vehicleYardCreateSchema.shape.image.safeParse(value).success ||
                  "Enter a valid image URL.",
              })}
            />
            <FieldError id={`${id}-image-error`} errors={[formState.errors.image]} />
          </Field>
          {(photo || image) && (
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <div className="relative h-10 w-14 overflow-hidden rounded border border-white/10">
                <VehiclePhoto src={photo?.preview ?? image} alt="Vehicle photo preview" sizes="56px" className="object-cover" />
              </div>
              {photo && <span className="min-w-0 flex-1 wrap-anywhere text-xs text-slate-300">{photo.file.name}</span>}
              <Button
                type="button"
                variant="ghost"
                className="ml-auto text-slate-300 hover:bg-white/10 hover:text-white"
                onClick={() => {
                  setPhoto(null);
                  setValue("image", "", { shouldValidate: true });
                  setSaveError("");
                }}
              >
                Remove photo
              </Button>
            </div>
          )}
        </div>

        {saveError && <p role="alert" className="text-sm text-rose-400">{saveError}</p>}
        {added && <p role="status" className="text-sm text-emerald-400">Vehicle added.</p>}

        <div className="flex flex-wrap justify-end gap-2">
          {props.vehicle && (
            <Button type="button" variant="ghost" onClick={props.onCancel} className="h-11 text-slate-300 hover:bg-white/10 hover:text-white">
              Cancel
            </Button>
          )}
          <Button
            type="submit"
            disabled={busy || saving}
            className={`h-11 bg-gradient-to-r from-red-600 to-pink-600 px-4 font-semibold text-white hover:opacity-90 ${vehicle ? "" : "w-full"}`}
          >
            {saving ? <RefreshCw className="animate-spin" /> : !vehicle && <Plus />}
            {saving ? "Saving…" : vehicle ? "Save Changes" : "Add Donor Vehicle"}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
