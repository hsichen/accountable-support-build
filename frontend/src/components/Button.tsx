import type { ComponentProps } from "react";
import { Link } from "react-router";
import styles from "./Button.module.css";

type Variant = "primary" | "plain";

interface ButtonProps extends ComponentProps<"button"> {
  variant?: Variant;
}

export function Button({ variant = "plain", type = "button", ...props }: ButtonProps) {
  return <button type={type} className={`${styles.button} ${styles[variant]}`} {...props} />;
}

/** A link to another page that looks like a button. */
export function ButtonLink({
  variant = "plain",
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={`${styles.button} ${styles[variant]}`} {...props} />;
}
