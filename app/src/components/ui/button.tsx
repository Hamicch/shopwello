"use client"

import { Button as ButtonPrimitive } from "@base-ui/react/button"

import { cn } from "@/lib/utils"
import { buttonVariants, type ButtonVariantsProps } from "./button-variants"

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & ButtonVariantsProps) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

// `buttonVariants` is re-exported here for backward compatibility with
// existing client-component imports. Server Components MUST import it
// from `./button-variants` directly, because this file's `"use client"`
// directive makes every export from it client-only at runtime.
export { Button, buttonVariants }
