import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";

export const buttonVariants = cva(
  "inline-flex h-9 items-center justify-center gap-2 rounded px-3 text-base font-semibold whitespace-nowrap disabled:cursor-not-allowed",
  {
    variants: {
      variant: {
        primary: "bg-ink text-paper hover:bg-grey-20 disabled:bg-grey-50",
        secondary:
          "border border-ink bg-paper text-ink hover:bg-grey-95 disabled:border-grey-85 disabled:text-grey-50",
        ghost: "text-ink hover:underline disabled:text-grey-50 disabled:no-underline",
      },
    },
    defaultVariants: { variant: "primary" },
  },
);

type Props = React.ComponentProps<"button"> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, type = "button", ...props }: Props) {
  return <button type={type} className={cn(buttonVariants({ variant }), className)} {...props} />;
}
