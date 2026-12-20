import { FC } from "react";

interface JastipIconProps {
  size?: number;
  className?: string;
}

export const JastipIcon: FC<JastipIconProps> = ({ size = 24, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Shopping tote body */}
    <path
      d="M5 8.5H19L17.9 19.2C17.8 20.2 16.95 21 15.95 21H8.05C7.05 21 6.2 20.2 6.1 19.2L5 8.5Z"
      fill="currentColor"
      fillOpacity="0.14"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    {/* Bag handle */}
    <path
      d="M8.8 8.5V6.6C8.8 4.83 10.23 3.4 12 3.4C13.77 3.4 15.2 4.83 15.2 6.6V8.5"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    {/* Quick-send courier arrow inside bag */}
    <path
      d="M9.5 14.5H14.5M14.5 14.5L12.3 12.3M14.5 14.5L12.3 16.7"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Speed motion lines */}
    <path
      d="M2.2 12.5H3.8M1.6 15.5H3.6"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
    />
  </svg>
);
