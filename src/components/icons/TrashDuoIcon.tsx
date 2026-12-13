import type { SVGProps } from "react";

export interface IcTwotoneDeleteProps extends SVGProps<SVGSVGElement> {
  primaryColor?: string;
  secondaryColor?: string;
}

export function IcTwotoneDelete({
  primaryColor = "var(--destructive)",
  secondaryColor = "var(--destructive)",
  ...props
}: IcTwotoneDeleteProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="1em"
      height="1em"
      viewBox="0 0 24 24"
      {...props}
    >
      {/* Icon from Google Material Icons by Material Design Authors - https://github.com/material-icons/material-icons/blob/master/LICENSE */}
      <path fill={secondaryColor} d="M8 9h8v10H8z" opacity=".3" />
      <path
        fill={primaryColor}
        d="m15.5 4l-1-1h-5l-1 1H5v2h14V4zM6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6zM8 9h8v10H8z"
      />
    </svg>
  );
}
