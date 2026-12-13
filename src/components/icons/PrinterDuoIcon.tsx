"use client";

import { useId, type SVGProps } from "react";

export interface KubaiDuotonePrinterProps extends SVGProps<SVGSVGElement> {
  primaryColor?: string;
  secondaryColor?: string;
}

export function KubaiDuotonePrinter({
  primaryColor = "currentColor",
  secondaryColor = "currentColor",
  ...props
}: KubaiDuotonePrinterProps) {
  const uid = useId().replace(/:/g, "");
  const maskBodyId = `printer-body-${uid}`;
  const maskPaperId = `printer-paper-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="1em"
      height="1em"
      viewBox="0 0 16 16"
      {...props}
    >
      {/* Icon from Kubai Two-tone by Kubai087 - https://github.com/kubai087/kubai-icons/blob/master/LICENSE-ICONS */}
      <g fill="none">
        <defs>
          <mask
            id={maskBodyId}
            width="20"
            height="20"
            x="-2"
            y="-2"
            maskUnits="userSpaceOnUse"
          >
            <rect width="20" height="20" x="-2" y="-2" fill="#fff" />
            <path
              fill="#000"
              d="M2 8.75C2 7.614 2 6.672 2.586 6.086C3.172 5.5 4.114 5.5 5.25 5.5L10.75 5.5C11.886 5.5 12.828 5.5 13.414 6.086C14 6.672 14 7.614 14 8.75L14 8.75C14 9.886 14 10.828 13.414 11.414C12.828 12 11.886 12 10.75 12L5.25 12C4.114 12 3.172 12 2.586 11.414C2 10.828 2 9.886 2 8.75Z"
            />
          </mask>
          <mask
            id={maskPaperId}
            width="20"
            height="20"
            x="-2"
            y="-2"
            maskUnits="userSpaceOnUse"
          >
            <rect width="20" height="20" x="-2" y="-2" fill="#fff" />
            <path
              fill="#000"
              stroke="#000"
              strokeLinejoin="round"
              strokeWidth="1.846"
              d="M4.5 9.5L11.5 9.5L11.5 11.3C11.5 12.415 11.5 13.121 11.061 13.561C10.621 14 9.915 14 8.8 14L7.2 14C6.085 14 5.379 14 4.939 13.561C4.5 13.121 4.5 12.415 4.5 11.3Z"
            />
          </mask>
        </defs>
        <g mask={`url(#${maskPaperId})`} transform="translate(-.664 -.664)scale(1.083)">
          <g mask={`url(#${maskBodyId})`}>
            <path
              fill={secondaryColor}
              d="M4.5 3.25C4.5 3.057 4.5 2.586 4.793 2.293C5.086 2 5.557 2 5.75 2L10.25 2C10.443 2 10.914 2 11.207 2.293C11.5 2.586 11.5 3.057 11.5 3.25L11.5 3.25C11.5 3.443 11.5 3.914 11.207 4.207C10.914 4.5 10.443 4.5 10.25 4.5L5.75 4.5C5.557 4.5 5.086 4.5 4.793 4.207C4.5 3.914 4.5 3.443 4.5 3.25Z"
              opacity=".4"
            />
          </g>
        </g>
        <g mask={`url(#${maskPaperId})`} transform="translate(-.664 -.664)scale(1.083)">
          <path
            fill={secondaryColor}
            d="M2 8.75C2 7.614 2 6.672 2.586 6.086C3.172 5.5 4.114 5.5 5.25 5.5L10.75 5.5C11.886 5.5 12.828 5.5 13.414 6.086C14 6.672 14 7.614 14 8.75L14 8.75C14 9.886 14 10.828 13.414 11.414C12.828 12 11.886 12 10.75 12L5.25 12C4.114 12 3.172 12 2.586 11.414C2 10.828 2 9.886 2 8.75Z"
            opacity=".4"
          />
        </g>
        <path
          fill={primaryColor}
          d="M4.5 9.5L11.5 9.5L11.5 11.3C11.5 12.415 11.5 13.121 11.061 13.561C10.621 14 9.915 14 8.8 14L7.2 14C6.085 14 5.379 14 4.939 13.561C4.5 13.121 4.5 12.415 4.5 11.3Z"
          transform="translate(-.664 -.664)scale(1.083)"
        />
      </g>
    </svg>
  );
}
