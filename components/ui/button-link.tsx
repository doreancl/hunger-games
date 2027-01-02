import Link, { type LinkProps } from 'next/link';
import type { ReactNode } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type ButtonLinkProps = LinkProps & {
  children: ReactNode;
  className?: string;
  variant?: 'default' | 'outline' | 'secondary' | 'ghost' | 'destructive' | 'link';
  size?: 'default' | 'md' | 'xs' | 'sm' | 'lg' | 'icon' | 'icon-xs' | 'icon-sm' | 'icon-lg';
};

export function ButtonLink({
  children,
  className,
  variant = 'default',
  size = 'md',
  ...props
}: ButtonLinkProps) {
  return (
    <Link
      data-slot="button-link"
      data-button-size={size}
      data-button-variant={variant}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    >
      {children}
    </Link>
  );
}
