import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) { return twMerge(clsx(inputs)); }

export const buttonVariants = cva("inline-flex items-center justify-center rounded-full text-sm font-medium transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-50 active:translate-y-px", { variants: { variant: { default: "bg-emerald-400 text-emerald-950 hover:-translate-y-0.5 hover:shadow-[0_12px_45px_rgba(52,211,153,.25)]", outline: "border border-white/10 bg-white/[.04] text-white hover:border-white/20 hover:bg-white/[.08]", ghost: "text-white/45 hover:bg-white/[.05] hover:text-white" }, size: { default: "h-10 px-5", sm: "h-9 px-4 text-xs", icon: "h-10 w-10" } }, defaultVariants: { variant: "default", size: "default" } });

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> { asChild?: boolean }
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild, ...props }, ref) => { const Comp = asChild ? Slot : "button"; return <Comp ref={ref} className={cn(buttonVariants({ variant, size, className }))} {...props} />; });
Button.displayName = "Button";

export const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(({ className, ...props }, ref) => <div ref={ref} className={cn("rounded-2xl border border-white/[.07] bg-white/[.025]", className)} {...props} />);
Card.displayName = "Card";
