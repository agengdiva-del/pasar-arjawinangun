import { FC } from "react";

interface JastipIconProps {
  size?: number;
  className?: string;
}

/**
 * Custom Jastip emblem: shopping bag with expressive courier speed arrow & motion trails.
 */
export const JastipIcon: FC<JastipIconProps> = ({ size = 24, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Motion lines */}
    <path
      d="M2.5 14H6.5M1.5 19H5.5M3.5 24H6.5"
      stroke="#e91e63"
      strokeWidth="2"
      strokeLinecap="round"
    />
    {/* Bag handle */}
    <path
      d="M12.5 11.5V8.8C12.5 6.4 14.4 4.5 16.8 4.5H19.2C21.6 4.5 23.5 6.4 23.5 8.8V11.5"
      stroke="#c2185b"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    {/* Shopping bag body */}
    <path
      d="M9 11.5H27L25.6 25.5C25.4 27 24.1 28 22.6 28H13.4C11.9 28 10.6 27 10.4 25.5L9 11.5Z"
      fill="#e91e63"
    />
    {/* Top fold highlight */}
    <path
      d="M9.4 14.2H26.6"
      stroke="#f8bbd0"
      strokeWidth="1.2"
      strokeLinecap="round"
      opacity="0.65"
    />
    {/* Golden express arrow */}
    <path
      d="M13.5 20.5H21.2M21.2 20.5L18.2 17.5M21.2 20.5L18.2 23.5"
      stroke="#ffd839"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
