import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';
import { buttonClass, iconButtonClass, type ButtonSize, type ButtonTone } from '@ui/buttonStyles';

interface StyleProps {
  tone?: ButtonTone;
  size?: ButtonSize;
  icon?: ReactNode;
}

export type ButtonProps = StyleProps & ButtonHTMLAttributes<HTMLButtonElement>;

/** Botón grande de píldora. Siempre con texto accesible; el icono es opcional. */
export function Button({
  tone = 'nature',
  size = 'lg',
  icon,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button type={type} className={buttonClass(tone, size, className)} {...rest}>
      {icon}
      {children}
    </button>
  );
}

export type ButtonLinkProps = StyleProps & LinkProps;

/** Igual que Button pero navega (enlace semántico). */
export function ButtonLink({
  tone = 'nature',
  size = 'lg',
  icon,
  className,
  children,
  ...rest
}: ButtonLinkProps) {
  return (
    <Link className={buttonClass(tone, size, className)} {...rest}>
      {icon}
      {children}
    </Link>
  );
}

interface IconStyleProps {
  tone?: ButtonTone;
  /** Nombre accesible obligatorio: el botón no lleva texto visible. */
  label: string;
  children: ReactNode;
}

export type IconButtonProps = IconStyleProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'aria-label'>;

export function IconButton({
  tone = 'white',
  label,
  className,
  children,
  type = 'button',
  ...rest
}: IconButtonProps) {
  return (
    <button type={type} aria-label={label} className={iconButtonClass(tone, className)} {...rest}>
      {children}
    </button>
  );
}

export type IconButtonLinkProps = IconStyleProps & Omit<LinkProps, 'children' | 'aria-label'>;

export function IconButtonLink({
  tone = 'white',
  label,
  className,
  children,
  ...rest
}: IconButtonLinkProps) {
  return (
    <Link aria-label={label} className={iconButtonClass(tone, className)} {...rest}>
      {children}
    </Link>
  );
}
