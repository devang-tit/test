import { cva, type VariantProps } from 'class-variance-authority'
import { twMerge } from 'tailwind-merge'
import { clsx } from 'clsx'
const variants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: { default: 'primary', outline: 'outlineBtn', ghost: 'ghost', destructive: 'destructive' },
    },
    defaultVariants: { variant: 'default' },
  },
)
export function Button({
  className,
  variant,
  ...props
}: React.ComponentProps<'button'> & VariantProps<typeof variants>) {
  return <button className={twMerge(clsx(variants({ variant }), className))} {...props} />
}
