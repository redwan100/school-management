import type { SVGProps } from "react";

export interface WithiconsEditDuoProps extends SVGProps<SVGSVGElement> {
  primaryColor?: string;
  secondaryColor?: string;
}

export function WithiconsEditDuo({
  primaryColor = "var(--primary)",
  secondaryColor = "currentColor",
  ...props
}: WithiconsEditDuoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="1em"
      height="1em"
      viewBox="0 0 24 24"
      {...props}
    >
      {/* Icon from with icons by Evergrow - https://github.com/withevergrow/withicons/blob/main/LICENSE */}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.75">
        <path
          fill={primaryColor}
          fillOpacity=".22"
          fillRule="evenodd"
          d="m9 15l1.06-4.6l7.07-7.07a2.5 2.5 0 0 1 3.54 3.54l-7.07 7.07Z"
          stroke="none"
        />
        <path
          fill={secondaryColor}
          fillOpacity=".14"
          fillRule="evenodd"
          d="M12.64 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.64l-3.99 3.99l-.45.34l-.51.2l-4.6 1.06h-.9l-.96-.54l-.54-.96v-.9l1.06-4.6l.2-.51l.34-.45Z"
          className="wm-a"
          stroke="none"
        />
        <path
          d="m9 15l1.06-4.6l7.07-7.07a2.5 2.5 0 0 1 3.54 3.54l-7.07 7.07Z"
          stroke={primaryColor}
        />
        <path d="m10.06 10.4l3.54 3.54" stroke={primaryColor} />
        <path
          d="M10.5 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5.5"
          className="wm-a"
          stroke={secondaryColor}
        />
      </g>
    </svg>
  );
}
