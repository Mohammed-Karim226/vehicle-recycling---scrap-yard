"use client"

import { useState, type ComponentProps } from "react"
import { format, isValid, parseISO } from "date-fns"
import { enGB } from "date-fns/locale"
import { CalendarIcon } from "lucide-react"

import { Calendar } from "@/components/ui/calendar"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

type DatePickerInputProps = Pick<
  ComponentProps<typeof InputGroupInput>,
  "id" | "name" | "ref" | "onBlur" | "disabled" | "aria-invalid" | "aria-describedby"
> & {
  value: string
  onValueChange: (value: string) => void
}

const dateFormat = "yyyy-MM-dd"

export function DatePickerInput({ value, onValueChange, disabled, ...props }: DatePickerInputProps) {
  const [open, setOpen] = useState(false)
  const date = parseISO(value)
  const selected = isValid(date) && format(date, dateFormat) === value ? date : undefined

  return (
    <Popover modal open={open} onOpenChange={setOpen}>
      <InputGroup className="h-10 rounded-lg border-white/10 bg-slate-900 focus-within:border-red-400 focus-within:ring-3 focus-within:ring-red-400/50">
        <InputGroupInput
          {...props}
          value={value}
          disabled={disabled}
          placeholder="YYYY-MM-DD"
          className="text-sm text-white placeholder:text-slate-500"
          onChange={(event) => onValueChange(event.target.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault()
              setOpen(true)
            }
          }}
        />
        <InputGroupAddon align="inline-end">
          <PopoverTrigger asChild>
            <InputGroupButton
              size="icon-sm"
              aria-label="Choose date"
              disabled={disabled}
              className="cursor-pointer text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              <CalendarIcon />
            </InputGroupButton>
          </PopoverTrigger>
        </InputGroupAddon>
      </InputGroup>
      <PopoverContent
        aria-label="Choose date"
        align="end"
        collisionPadding={8}
        className="max-h-(--radix-popover-content-available-height) w-auto overflow-y-auto border-white/10 bg-slate-950 p-0 text-slate-100"
      >
        <Calendar
          mode="single"
          required
          locale={enGB}
          selected={selected}
          defaultMonth={selected}
          className="[&_button:hover]:bg-slate-800 [&_button[data-selected-single=true]]:bg-red-600 [&_button[data-selected-single=true]]:text-white"
          onSelect={(day) => {
            onValueChange(format(day, dateFormat))
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
